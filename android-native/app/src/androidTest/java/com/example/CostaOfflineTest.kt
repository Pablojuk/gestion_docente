package com.example

import android.provider.Settings
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.example.data.COSTA_GRADES_RPC
import com.example.data.RECEIVED
import com.example.data.local.CipherAcademicStore
import com.example.data.local.DeviceVault
import com.example.data.local.OutboxRow
import com.example.data.local.StorageScope
import com.example.data.remote.notebookWasSaved
import com.example.data.resumeOutboxDelivery
import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class CostaOfflineTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val scope get() = StorageScope.open(context.noBackupFilesDir, "https://a4-instrumentation.example.test", null)
    private val owner = "a4-profesor"
    private val id = "costa-borrador-sin-conexion"

    @Test fun recordsBothPartialsWithAirplaneMode() = runBlocking<Unit> {
        assumeTrue(InstrumentationRegistry.getArguments().getString("a4Phase") == "offline")
        assertEquals(1, Settings.Global.getInt(context.contentResolver, "airplane_mode_on"))
        val vault = DeviceVault(context, scope)
        val payload = """{"rpc":"guardar_cuaderno_costa_2027","payload":{"p_revision":3,"p_periodo":"costa-qa",
            "p_trimestre":"t3","p_curso":"CUR-001","p_paralelo":"A","p_asignatura":"ASIG-001",
            "p_insumos":[{"id":"a","titulo":"Tarea","tipo":"aporte","parcial":1},
              {"id":"b","titulo":"Taller","tipo":"aporte","parcial":2}],
            "p_notas":{"m":{"a":650,"b":925}},"p_mejoras":{"m":{"a":800}},"p_proyecto_individual":{"m":845}}}"""
        CipherAcademicStore.open(context, scope, vault).use {
            it.database.academic().enqueue(OutboxRow(id, owner, vault.seal(owner, id, payload), 1L))
            assertTrue(it.database.academic().operations("a4-otra-cuenta").isEmpty())
        }
    }

    @Test fun reconnectsAndRetainsConflictWithoutDuplicatingAcknowledgedWrite() = runBlocking<Unit> {
        assumeTrue(InstrumentationRegistry.getArguments().getString("a4Phase") == "online")
        assertEquals(0, Settings.Global.getInt(context.contentResolver, "airplane_mode_on"))
        val vault = DeviceVault(context, scope)
        val server = JSONObject("""{"revision":4,"actualizado_por":"a4-profesor",
            "insumos":[{"id":"a","titulo":"Tarea","tipo":"aporte"},{"id":"b","titulo":"Taller","tipo":"aporte"}],
            "parciales_formativos":{"a":1,"b":2},"notas":{"m":{"a":650,"b":925}},
            "mejoras":{"m":{"a":800}},"proyecto_individual":{"m":845}}""")
        var submitAttempts = 0
        CipherAcademicStore.open(context, scope, vault).use {
            val dao = it.database.academic()
            val operation = dao.operations(owner).single()
            val body = JSONObject(vault.open(owner, id, operation.encrypted)).getJSONObject("payload")
            assertEquals("t3", body.getString("p_trimestre"))
            val conflictingWebEdit = JSONObject(server.toString()).put("notas", JSONObject("""{"m":{"a":651,"b":925}}"""))
            assertFalse(notebookWasSaved(owner, body, conflictingWebEdit, COSTA_GRADES_RPC))
            resumeOutboxDelivery(operation.status, { "conflict" }, { status -> dao.status(owner, id, status) },
                { error("No se descarga tras un conflicto") }, { error("El borrador en conflicto debe conservarse") })
            assertEquals("conflict", dao.operations(owner).single().status)
            assertEquals(body.toString(), JSONObject(vault.open(owner, id, dao.operations(owner).single().encrypted))
                .getJSONObject("payload").toString())

            // En el escenario independiente, el servidor guardó el mismo contenido antes de perder la respuesta.
            dao.status(owner, id, "pending")
            try {
                resumeOutboxDelivery("pending", {
                    assertTrue(notebookWasSaved(owner, body, server, COSTA_GRADES_RPC))
                    RECEIVED
                }, { status -> dao.status(owner, id, status) }, { throw IOException("Corte durante la descarga") },
                    { error("El borrador confirmado se mantiene hasta descargar la revisión") })
                fail("Se esperaba el corte de red simulado")
            } catch (_: IOException) {
                assertEquals(RECEIVED, dao.operations(owner).single().status)
            }
        }
        CipherAcademicStore.open(context, scope, vault).use {
            val dao = it.database.academic()
            resumeOutboxDelivery(dao.operations(owner).single().status, { submitAttempts++; RECEIVED },
                { status -> dao.status(owner, id, status) }, {}, { dao.remove(owner, id) })
            assertEquals(0, submitAttempts)
            assertTrue(dao.operations(owner).isEmpty())
        }
    }
}
