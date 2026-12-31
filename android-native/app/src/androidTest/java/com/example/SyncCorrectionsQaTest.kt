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
class SyncCorrectionsQaTest {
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
        repository.schedule(owner)
        println("QA_OAUTH_SNAPSHOT courses=${data.courses.size} roster=28+4")
    }

    @Test fun liveIncomingWhileBothViewsStayOpen() {
        val data = runBlocking { checkNotNull(repository.cached(owner, costa)) }
        val assignment = "sync-audit-mat9"
        val student = "sync-audit-m29"
        val activity = "aporte-1"
        val term = Trimester.T1
        val vm = AcademicViewModel(data, repository, {}, {})
        fun note(): Any? {
            val book = checkNotNull(vm.academicData.value.costaNotebook(assignment, term))
            return book.grade(book.initial, student, activity, 1)
        }
        compose.runOnUiThread {
            vm.openScreen(AppScreen.CALIFICACIONES)
            vm.selectGradeAssignment(assignment)
            vm.selectGradeTrimester(term)
        }
        compose.setContent {
            GestionDocenteTheme {
                val snapshot by vm.academicData.collectAsStateWithLifecycle()
                CompositionLocalProvider(LocalAcademicData provides snapshot) { AcademicApp(vm, null) }
            }
        }
        compose.onNodeWithText("Parcial 1", substring = false).assertIsDisplayed()
        val expected = if (note() == 670) 680 else 670
        val revision = runBlocking {
            val api = SupabaseApi(BuildConfig.SUPABASE_URL, config.getString("key"))
            val result = api.auth("token?grant_type=password", body = config.getJSONObject("doc")) as JSONObject
            val token = result.getString("access_token")
            val book = checkNotNull(data.costaNotebook(assignment, term))
            val body = book.withGrade(book.initial, student, activity, 1, expected)
            (api.rpc(book.rpc, body, token) as Number).toInt()
        }
        val started = System.currentTimeMillis()
        compose.waitUntil(45_000) { note() == expected }
        File(context.filesDir, "sync-inbound.json").writeText(JSONObject().put("revision", revision)
            .put("grade", expected).put("automaticMs", System.currentTimeMillis() - started).toString())
    }

    @Test fun saveAfterRevokingNativeSession() = runBlocking<Unit> {
        val data = checkNotNull(repository.cached(owner, costa))
        val book = checkNotNull(data.costaNotebook("sync-audit-mat9", Trimester.T2))
        val score = if (book.grade(book.initial, "sync-audit-m29", "aporte-1", 1) == 765) 755 else 765
        val body = book.withGrade(book.initial, "sync-audit-m29", "aporte-1", 1, score)
        val access = checkNotNull(repository.auth.access(owner, recheck = true))
        val api = SupabaseApi(BuildConfig.SUPABASE_URL, config.getString("key"))
        api.rpc("revocar_sesion_android", JSONObject(), access.token)
        repository.enqueue(owner, "calificaciones", book.target, book.rpc, body)
        repository.schedule(owner)
        withTimeout(45_000) {
            while (repository.auth.reauthenticationOwner() != owner || repository.auth.savedOwner() != null) delay(250)
        }
        assertNull(repository.auth.savedOwner())
        val scope = com.example.data.local.StorageScope.open(context.noBackupFilesDir, BuildConfig.SUPABASE_URL, BuildConfig.LEGACY_SUPABASE_URL.ifBlank { null })
        val key = java.security.MessageDigest.getInstance("SHA-256").digest(owner.toByteArray()).joinToString("") { "%02x".format(it) }
        val local = com.example.data.local.CipherAcademicStore.open(context, scope, com.example.data.local.DeviceVault(context, scope))
        val rows = local.database.academic().operations(key)
        assertEquals(1, rows.size)
        assertEquals("pending", rows.single().status)
        assertTrue(repository.updates("5a11c027-1231-4a11-8000-000000000002").first().isEmpty())
        File(context.filesDir, "sync-recovery.json").writeText(JSONObject().put("score", score).put("status", "pending").toString())
    }

    @Test fun checkRecoveryAfterOAuthWithoutManualSync() = runBlocking<Unit> {
        val expected = JSONObject(File(context.filesDir, "sync-recovery.json").readText()).getInt("score")
        assertNull(repository.auth.reauthenticationOwner())
        val started = System.currentTimeMillis()
        withTimeout(65_000) {
            while (repository.updates(owner).first().isNotEmpty()) delay(500)
        }
        val updated = checkNotNull(repository.cached(owner, costa))
        val book = checkNotNull(updated.costaNotebook("sync-audit-mat9", Trimester.T2))
        assertEquals(expected, book.grade(book.initial, "sync-audit-m29", "aporte-1", 1))
        File(context.filesDir, "sync-recovered.json").writeText(JSONObject().put("grade", expected)
            .put("elapsedMs", System.currentTimeMillis() - started).toString())
    }
}
