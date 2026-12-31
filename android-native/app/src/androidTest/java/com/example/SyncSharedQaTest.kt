package com.example

import android.net.Uri
import android.provider.Settings
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextReplacement
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.example.data.AcademicData
import com.example.data.CIVICS_SUBJECT
import com.example.data.CostaActivity
import com.example.data.CostaNotebook
import com.example.data.DocenteApplication
import com.example.data.INDIVIDUAL_PROJECT_ID
import com.example.data.LocalAcademicData
import com.example.data.costaNotebook
import com.example.data.remote.SupabaseApi
import com.example.model.AppScreen
import com.example.model.PrototypeAttendanceStatus
import com.example.model.Trimester
import com.example.ui.AcademicApp
import com.example.ui.AcademicViewModel
import com.example.ui.theme.GestionDocenteTheme
import java.io.File
import java.time.LocalDate
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class SyncSharedQaTest {
    @get:Rule val compose = createComposeRule()
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val repository = (context.applicationContext as DocenteApplication).academic
    private val config by lazy { JSONObject(File(context.filesDir, "sync-audit.json").readText()) }
    private val owner = "5a11c027-1231-4a11-8000-000000000001"
    private val costa = "PER-2027-2028"
    private val historic = "PER-2026-2027"

    @Test fun beginInstitutionalOAuth() = runBlocking<Unit> {
        assertEquals("https://fkogpzvwmvgaidgbwgwq.supabase.co", BuildConfig.SUPABASE_URL)
        File(context.filesDir, "sync-entry.txt").writeText(repository.auth.beginOAuth().toString())
    }

    @Test fun authenticateAndDownload() = runBlocking<Unit> {
        val callbackFile = File(context.filesDir, "sync-callback.txt")
        val callback = Uri.parse(callbackFile.readText())
        check(callbackFile.delete())
        val access = checkNotNull(repository.completeOAuth(callback))
        assertEquals(owner, access.identity.accountId)
        assertTrue(access.scoped)
        val data = repository.refresh(access)
        assertEquals(costa, data.periodId)
        assertEquals(28, data.studentsForCourse("CUR-004/sync-audit-a").size)
        assertEquals(4, data.studentsForCourse("CUR-005/sync-audit-a").size)
        assertFalse(data.gradeAssignments.any { it.id == "sync-audit-ctrl" })
        assertNotNull(data.termId(Trimester.T3))
        val history = config.optJSONObject("historical")
        if (history != null) {
            val previous = repository.refresh(access, historic, LocalDate.parse(history.getString("day")))
            assertNotNull(previous.slot(history.getString("slot") + "/" + history.getString("day")))
        }
        println("QA_OAUTH_SNAPSHOT courses=${data.courses.size} roster=28+4")
    }

    @Test fun enqueueOfflineViaApprovedClient() {
        assertEquals(1, Settings.Global.getInt(context.contentResolver, "airplane_mode_on"))
        val data = runBlocking { checkNotNull(repository.cached(owner, costa)) }
        val vm = AcademicViewModel(data, repository, {}, {})
        compose.runOnUiThread {
            vm.openScreen(AppScreen.CALIFICACIONES)
            vm.selectGradeAssignment("sync-audit-mat8")
        }
        compose.setContent {
            GestionDocenteTheme {
                CompositionLocalProvider(LocalAcademicData provides data) { AcademicApp(vm, null) }
            }
        }
        compose.onNodeWithText("Añadir actividad", substring = false).assertIsDisplayed().performClick()
        compose.onNodeWithTag("costa_activity_title").performClick()
        compose.onNodeWithTag("costa_activity_title").performTextReplacement("Android UI sin conexión")
        compose.onNodeWithText("Aplicar", substring = false).performClick()
        val uiDraft = compose.runOnIdle { checkNotNull(vm.costaGradeDraft.value) }
        val math1 = checkNotNull(data.costaNotebook("sync-audit-mat8", Trimester.T1))
        val body = gradePack(math1, uiDraft.arguments, "p1")
        compose.runOnIdle { vm.updateCostaGrade(math1, body) }
        compose.onNodeWithTag("save_grades_button").performClick()
        compose.waitUntil(12000) { vm.uiState.value.pendingOfflineQueueCount == 1 }
        assertEquals("PENDING_CHANGES", vm.uiState.value.syncMode.name)

        runBlocking {
            val packs = listOf("sync-audit-mat8" to Trimester.T2, "sync-audit-mat8" to Trimester.T3,
                "sync-audit-mat9" to Trimester.T2, "sync-audit-len8" to Trimester.T3)
            packs.forEachIndexed { index, (assignment, term) ->
                val next = checkNotNull(data.costaNotebook(assignment, term))
                repository.enqueue(owner,"calificaciones",next.target,next.rpc,gradePack(next,next.initial,"extra${index+1}"))
            }
            val civic = checkNotNull(data.costaNotebook("sync-audit-civ8", Trimester.T3))
            val source = civic.activities(civic.initial)
            val activities = if (source.isNotEmpty()) source else listOf(CostaActivity("audit-hab","Habilidad sintética"))
            var behavior = civic.replaceActivities(civic.initial, activities)
            civic.students.forEach { student ->
                (1..2).forEach { partial ->
                    activities.take(4).forEach { item ->
                        behavior = civic.withGrade(behavior,student.id,item.id,partial,if(partial==1) 300 else 400)
                    }
                }
            }
            repository.enqueue(owner,"comportamiento",civic.target,civic.rpc,behavior)
            config.optJSONObject("historical")?.let { h ->
                val previous=checkNotNull(repository.cached(owner,historic))
                val slot=checkNotNull(previous.slot(h.getString("slot")+"/"+h.getString("day")))
                val students=previous.studentsForSlot(slot).filter { it.enrolled }.sortedBy { it.fullName }
                assertEquals(4,students.size)
                val marks=listOf(PrototypeAttendanceStatus.PRESENT,PrototypeAttendanceStatus.UNJUSTIFIED_ABSENT,
                    PrototypeAttendanceStatus.JUSTIFIED_ABSENT,PrototypeAttendanceStatus.LATE)
                repository.queueAttendance(previous,slot,students.mapIndexed { index, student -> student.id to marks[index] }.toMap(),emptyMap())
            }
            val entries=repository.updates(owner).first()
            assertEquals(if(config.has("historical"))7 else 6,entries.size)
            assertTrue(entries.all { it.first=="pending" })
            val caseCopy=JSONArray(entries.map { it.second })
            File(context.filesDir,"sync-queued.json").writeText(caseCopy.toString())
            println("QA_ENCOLADAS count=${entries.size} ui=guardado_local")
        }
    }

    @Test fun verifyAfterColdRestartOffline() = runBlocking<Unit> {
        assertEquals(1,Settings.Global.getInt(context.contentResolver,"airplane_mode_on"))
        val cached=checkNotNull(repository.cached(owner,costa))
        val entries=repository.updates(owner).first()
        val expected=JSONArray(File(context.filesDir,"sync-queued.json").readText())
        assertEquals(expected.length(),entries.size)
        assertEquals(28,cached.studentsForCourse("CUR-004/sync-audit-a").size)
        assertTrue(entries.all { it.first=="pending" })
        assertTrue(repository.updates("5a11c027-1231-4a11-8000-000000000002").first().isEmpty())
        println("QA_REINICIO_OFFLINE cache=restaurada operaciones=${entries.size} otro_usuario=0")
    }

    @Test fun observeAutomaticDelivery() = runBlocking<Unit> {
        val started=System.currentTimeMillis()
        val entries=withTimeout(165000) {
            while(true){
                val ops=repository.updates(owner).first()
                if(ops.none { it.first in setOf("pending","confirming") }) return@withTimeout ops
                delay(750)
            }
            error("Inalcanzable")
        }
        val labels=entries.map { it.first }
        println("QA_AUTO time_wait_ms=${System.currentTimeMillis()-started} queue=${entries.size} states=$labels")
        File(context.filesDir,"sync-result.json").writeText(JSONArray(entries.map { (status, payload) ->
            JSONObject().put("status",status).put("operation",payload)
        }).toString())
        val data=checkNotNull(repository.cached(owner,costa))
        val book=checkNotNull(data.costaNotebook("sync-audit-mat8",Trimester.T1))
        assertTrue(book.activities(book.initial).any { it.title=="Android UI sin conexión" })
        val result=book.result(book.initial,"sync-audit-m01")
        assertNotNull(result.term)
        println("QA_CACHE_CONFIRMADA parcial1=${result.partial1} parcial2=${result.partial2} trimestre=${result.term}")
        assertEquals(listOf("conflict"),labels)
    }

    @Test fun observeIncomingWithoutRestart() {
        val data = runBlocking { checkNotNull(repository.cached(owner, costa)) }
        val assignment = "sync-audit-mat9"
        val student = "sync-audit-m29"
        val activity = "aporte-1"
        val expected = 675
        val vm = AcademicViewModel(data, repository, {}, {})
        fun incoming(): Any? {
            val book = checkNotNull(vm.academicData.value.costaNotebook(assignment, Trimester.T1))
            return book.grade(book.initial, student, activity, 1)
        }
        compose.runOnUiThread {
            vm.openScreen(AppScreen.CALIFICACIONES)
            vm.selectGradeAssignment(assignment)
            vm.selectGradeTrimester(Trimester.T1)
        }
        compose.setContent {
            GestionDocenteTheme {
                val snapshot by vm.academicData.collectAsStateWithLifecycle()
                CompositionLocalProvider(LocalAcademicData provides snapshot) { AcademicApp(vm, null) }
            }
        }
        compose.onNodeWithText("Parcial 1", substring = false).assertIsDisplayed()
        val baseline = incoming()
        assertNull(baseline)
        val serverRevision = runBlocking {
            val api = SupabaseApi(BuildConfig.SUPABASE_URL, config.getString("key"))
            val credential = config.getJSONObject("doc")
            val auth = api.auth("token?grant_type=password", body = credential) as JSONObject
            val webToken = auth.getString("access_token")
            val book = checkNotNull(data.costaNotebook(assignment, Trimester.T1))
            val body = book.withGrade(book.initial, student, activity, 1, expected)
            val revision = api.rpc(book.rpc, body, webToken) as Number
            assertEquals(body.getInt("p_revision")+1,revision.toInt())
            revision.toInt()
        }
        val started = System.currentTimeMillis()
        var seen: Long? = null
        for (index in 1..9) {
            Thread.sleep(5000)
            compose.runOnIdle {
                vm.selectGradeTrimester(Trimester.T2)
                vm.selectGradeTrimester(Trimester.T1)
            }
            if (incoming()==expected) {
                seen=System.currentTimeMillis()-started
                break
            }
        }
        val elapsed=System.currentTimeMillis()-started
        var manual:Long?=null
        if (seen==null) {
            val refreshBegin=System.currentTimeMillis()
            compose.runOnIdle { vm.retrySync() }
            compose.waitUntil(25000) { incoming()==expected }
            manual=System.currentTimeMillis()-refreshBegin
        }
        assertEquals(expected,incoming())
        val result=JSONObject().put("server_revision",serverRevision).put("esperado",expected)
            .put("observacion_ms",elapsed).put("actualizacion_automatica_ms",seen?:JSONObject.NULL)
            .put("actualizacion_manual_ms",manual?:JSONObject.NULL)
        File(context.filesDir,"sync-inbound.json").writeText(result.toString())
    }

    private fun gradePack(book:CostaNotebook,source:JSONObject,slot:String):JSONObject {
        val previous=book.activities(source)
        val added=(1..6).map { i->CostaActivity("sync-$slot-$i","Android $slot actividad $i","aporte",if(i<=3)1 else 2) }
        val evaluation=CostaActivity("sync-$slot-exam","Evaluación Android $slot","evaluacion")
        val existingEvaluation=previous.filter { it.type=="evaluacion" }
        var body=book.replaceActivities(source,previous+added+if(existingEvaluation.isEmpty())listOf(evaluation) else emptyList())
        book.students.filter { it.editable }.forEachIndexed { index,student ->
            val score=if(index==0)650 else 760+index%12*10
            added.forEach { item->body=book.withGrade(body,student.id,item.id,item.partial!!,score) }
            previous.filter { it.type=="aporte" && book.grade(body,student.id,it.id,1)==null }.forEach { item ->
                body=book.withGrade(body,student.id,item.id,item.partial?:1,score)
            }
            if(index==0) body=book.withGrade(body,student.id,added.first().id,1,890,improvement=true)
            (existingEvaluation.ifEmpty { listOf(evaluation) }).forEach { item->body=book.withGrade(body,student.id,item.id,1,930) }
            body=book.withGrade(body,student.id,INDIVIDUAL_PROJECT_ID,1,870)
        }
        return body
    }
}
