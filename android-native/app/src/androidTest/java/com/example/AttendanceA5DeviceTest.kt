package com.example

import android.provider.Settings
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.example.data.AcademicData
import java.time.LocalDate
import com.example.data.DayAbsenceDetails
import com.example.data.DayAbsenceEvent
import com.example.data.DayAbsencePreview
import com.example.data.DayAttendanceMark
import com.example.data.DayAttendanceSession
import com.example.data.RECEIVED
import com.example.data.local.CipherAcademicStore
import com.example.data.local.DeviceVault
import com.example.data.local.OutboxRow
import com.example.data.local.StorageScope
import com.example.data.remote.attendanceWasSaved
import com.example.data.resumeOutboxDelivery
import com.example.model.Student
import com.example.ui.screens.AusenciaJornadaScreen
import com.example.ui.theme.GestionDocenteTheme
import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class DayAbsenceScreenTest {
    @get:Rule val compose = createComposeRule()

    @Test fun confirmsReplacementAndRestoresPreviousMarkFromHistory() {
        val data = AcademicData(JSONObject("""{
          "identity":{"owner":"teacher","name":"Tutor QA","email":"tutor@example.test"},"updated":1,
          "period":{"id_periodo":"p","anio_inicio":2026,"anio_fin":2027,"modelo_evaluacion":"vigente","estado":"activo",
            "fecha_inicio":"2026-05-01","fecha_fin":"2027-02-28"},
          "terms":[{"id_trimestre":"t1","numero":1,"fecha_inicio":"2026-05-01","fecha_fin":"2026-08-01"}],
          "attendanceTutors":[{"curso_id":"CUR-001","paralelo_id":"A","curso_nombre":"5.º EGB","paralelo_nombre":"A"}]
        }"""))
        val present = DayAttendanceMark("P", "Marca original")
        var previous = present
        var event: DayAbsenceEvent? = null
        var applications = 0
        var reversions = 0
        compose.setContent {
            GestionDocenteTheme {
                AusenciaJornadaScreen(data, "CUR-001/A", LocalDate.parse("2026-05-04"), loadRoster = { _, _ ->
                    listOf(Student("m1", "Estudiante de prueba"))
                }, loadDetails = {
                    DayAbsenceDetails(DayAbsencePreview(it, "revision-$applications", "Tutoría",
                        listOf(DayAttendanceSession("s1", 1, "Matemática", previous))), listOfNotNull(event))
                }, confirm = { preview, mark, replace ->
                    val args = preview.confirmation(mark, replace)
                    assertEquals("revision-0", args.getString("p_revision"))
                    assertTrue(args.getBoolean("p_confirmar"))
                    previous = mark
                    applications++
                    event = DayAbsenceEvent("event", "Tutoría", "2026-05-04T18:00:00Z", false, 1)
                    1
                }, reverse = { _, item ->
                    assertEquals("event", item.id)
                    previous = present
                    reversions++
                    event = item.copy(reverted = true)
                    1
                })
            }
        }
        val form = compose.onNodeWithTag("absence_form")
        form.performScrollToNode(hasText("Ver sesiones afectadas"))
        compose.onNodeWithText("Ver sesiones afectadas").performClick()
        form.performScrollToNode(hasText("Confirmar ausencia"))
        compose.onNodeWithText("Confirmar ausencia").assertIsNotEnabled()
        form.performScrollToNode(hasTestTag("absence_replace"))
        compose.onNodeWithTag("absence_replace").performClick()
        form.performScrollToNode(hasText("Confirmar ausencia"))
        compose.onNodeWithText("Confirmar ausencia").performClick()
        form.performScrollToNode(hasText("Revertir", substring = false))
        compose.onNodeWithText("Revertir", substring = false).performClick()
        compose.onNodeWithText("Confirmar reversión").performClick()
        form.performScrollToNode(hasText("Revertido"))
        compose.onNodeWithText("Revertido").assertExists()
        compose.runOnIdle {
            assertEquals(1, applications)
            assertEquals(1, reversions)
            assertEquals(present, previous)
        }
    }
}

@RunWith(AndroidJUnit4::class)
class ClassAttendanceOfflineTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val storage get() = StorageScope.open(context.noBackupFilesDir, "https://a5-instrumentation.example.test", null)
    private val owner = "docente-a5"
    private val id = "clase-pendiente-a5"

    @Test fun persistClassMarksOffline() = runBlocking<Unit> {
        assumeTrue(InstrumentationRegistry.getArguments().getString("attendancePhase") == "offline")
        assertEquals(1, Settings.Global.getInt(context.contentResolver, "airplane_mode_on"))
        val vault = DeviceVault(context, storage)
        val draft = """{"p_id":"sesion-real","p_accion":"marcar","p_bloque":"bloque","p_fecha":"2026-05-04","p_revision":3,
          "p_marcas":{"m1":{"estado":"FI","observacion":"Prueba"},"m2":{"estado":"FJ","observacion":"Aviso"},"m3":{"estado":"AT","observacion":""}}}"""
        CipherAcademicStore.open(context, storage, vault).use {
            it.database.academic().enqueue(OutboxRow(id, owner, vault.seal(owner, id, draft), 1L))
            assertTrue(it.database.academic().operations("otro-docente").isEmpty())
        }
    }

    @Test fun resumeClassMarksWithoutResendingAfterReceipt() = runBlocking<Unit> {
        assumeTrue(InstrumentationRegistry.getArguments().getString("attendancePhase") == "online")
        assertEquals(0, Settings.Global.getInt(context.contentResolver, "airplane_mode_on"))
        val vault = DeviceVault(context, storage)
        val committed = JSONObject("""{"id":"sesion-real","fecha":"2026-05-04","revision":4,"actualizado_por":"docente-a5",
          "marcas_asistencia":[{"matricula_id":"m1","estado":"FI","observacion":"Prueba"},
            {"matricula_id":"m2","estado":"FJ","observacion":"Aviso"},{"matricula_id":"m3","estado":"AT","observacion":""}]}""")
        CipherAcademicStore.open(context, storage, vault).use {
            val dao = it.database.academic()
            val row = dao.operations(owner).single()
            val body = JSONObject(vault.open(owner, id, row.encrypted))
            assertTrue(attendanceWasSaved(owner, body, committed))
            assertFalse(attendanceWasSaved(owner, body, JSONObject(committed.toString()).put("revision", 5)))
            try {
                resumeOutboxDelivery(row.status, { RECEIVED }, { status -> dao.status(owner, id, status) },
                    { throw IOException("Pérdida de red durante la descarga") }, { error("El recibo debe persistir") })
                fail("Se esperaba el corte simulado.")
            } catch (_: IOException) {
                assertEquals(RECEIVED, dao.operations(owner).single().status)
            }
        }
        CipherAcademicStore.open(context, storage, vault).use {
            val dao = it.database.academic()
            resumeOutboxDelivery(dao.operations(owner).single().status, { error("La sesión no debe reenviarse") },
                { status -> dao.status(owner, id, status) }, {}, { dao.remove(owner, id) })
            assertTrue(dao.operations(owner).isEmpty())
        }
    }
}
