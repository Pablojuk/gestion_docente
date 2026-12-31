package com.example

import com.example.auth.TeacherAccess
import com.example.auth.TeacherIdentity
import com.example.data.AcademicData
import com.example.data.AcademicPeriod
import com.example.data.remote.AcademicRemote
import com.example.data.remote.AcademicSnapshotApi
import com.example.data.remote.jsonObject
import com.example.data.remote.selectSnapshotPeriod
import com.example.data.rows
import com.example.data.selectablePeriods
import com.example.model.Trimester
import java.time.LocalDate
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class AcademicSnapshotTest {
    @Test fun limitsTheQaSelectorAndKeepsHistoricalPeriodsQueryable() {
        val periods = SnapshotFixture().periods
        val historical = periods.first()
        val costa = periods.last()
        assertEquals(historical, selectSnapshotPeriod(periods, null, null))
        assertEquals(costa, selectSnapshotPeriod(periods, null, "PER-2027-2028"))
        assertEquals(historical, selectSnapshotPeriod(periods, "PER-2026-2027", "PER-2027-2028"))
        assertNull(selectSnapshotPeriod(listOf(historical), null, "PER-2027-2028"))
        assertEquals(listOf("PER-2027-2028"), periods.map(AcademicPeriod::from)
            .selectablePeriods("PER-2027-2028").map(AcademicPeriod::id))
        assertEquals("planificado", costa.getString("estado"))
    }

    @Test fun focusedRefreshUsesOnlyTheVisibleNotebookAndKeepsTheOfflineDeadline() = runBlocking<Unit> {
        val api = SnapshotFixture()
        val remote = AcademicRemote(api, "PER-2027-2028")
        val original = AcademicData(remote.snapshot(api.access))
        val first = api.sheetReads.get()
        assertNull(remote.changedNotebook(api.access, original, "asignacion-0", Trimester.T1))
        assertEquals(first + 1, api.sheetReads.get())

        api.mathRevision = 2
        val updated = AcademicData(checkNotNull(remote.changedNotebook(api.access, original, "asignacion-0", Trimester.T1)))
        assertEquals(first + 3, api.sheetReads.get())
        assertEquals(2, updated.sheet("asignacion-0", Trimester.T1)?.getInt("revision"))
        assertEquals(1, updated.sheet("asignacion-1", Trimester.T1)?.getInt("revision"))
        assertEquals(1, original.sheet("asignacion-0", Trimester.T1)?.getInt("revision"))
        assertEquals(original.updatedAt, updated.updatedAt)
    }

    @Test fun batchesReadsAndReassemblesTheCorrectAuthorizedContexts() = runBlocking<Unit> {
        val api = SnapshotFixture(latency = 2)
        val snapshot = AcademicRemote(api, "PER-2027-2028").snapshot(api.access)
        assertEquals(2, snapshot.rows("periods").size)
        assertEquals("PER-2027-2028", snapshot.getJSONObject("period").getString("id_periodo"))
        assertEquals(1, api.sheetReads.get())
        assertEquals(1, api.attendanceReads.get())
        assertTrue(api.maximumInFlight.get() in 2..6)
        api.subjects.forEachIndexed { i, subject ->
            assertEquals(subject, snapshot.getJSONObject("sheets").rows("asignacion-$i").single().getString("asignatura_id"))
            assertEquals(subject, snapshot.getJSONObject("attendance").rows("asignacion-$i").single().getString("asignatura_id"))
            assertEquals(subject, snapshot.getJSONObject("rosters").rows("asignacion-$i").single().getString("id"))
        }
    }
}

internal class SnapshotFixture(private val latency: Long = 0) : AcademicSnapshotApi {
    val access = TeacherAccess(TeacherIdentity("qa", "docente-qa", "prueba@example.test", "Docente QA"), "fixture", true)
    val periods = listOf(
        jsonObject("id_periodo" to "PER-2026-2027", "anio_inicio" to 2026, "anio_fin" to 2027,
            "fecha_inicio" to "2026-05-04", "fecha_fin" to "2027-02-28", "estado" to "activo", "modelo_evaluacion" to "vigente"),
        jsonObject("id_periodo" to "PER-2027-2028", "anio_inicio" to 2027, "anio_fin" to 2028,
            "fecha_inicio" to "2027-05-03", "fecha_fin" to "2028-02-15", "estado" to "planificado", "modelo_evaluacion" to "costa_2027"),
    )
    val subjects = listOf("ASIG-001", "ASIG-002", "ASIG-003", "ASIG-004", "ASIG-006", "ASIG-MATS", "ASIG-PSI", "ASIG-CYT")
    var mathRevision = 1
    val reads = AtomicInteger()
    val sheetReads = AtomicInteger()
    val attendanceReads = AtomicInteger()
    private val inFlight = AtomicInteger()
    val maximumInFlight = AtomicInteger()

    private suspend fun <T> response(body: () -> T): T {
        reads.incrementAndGet()
        maximumInFlight.accumulateAndGet(inFlight.incrementAndGet(), ::maxOf)
        try {
            delay(latency)
            return body()
        } finally {
            inFlight.decrementAndGet()
        }
    }

    override suspend fun read(table: String, token: String, parameters: Map<String, String>): List<JSONObject> = response {
        when (table) {
            "periodos_lectivos" -> periods
            "institucion" -> listOf(jsonObject("nombre" to "Institución QA"))
            "asignaciones_docente" -> subjects.mapIndexed { i, subject ->
                context(subject).put("id_asignacion", "asignacion-$i")
                    .put("curso", jsonObject("nombre" to "8.º EGB", "nivel" to "EGB"))
                    .put("paralelo", jsonObject("nombre" to "A")).put("materia", jsonObject("nombre" to subject))
            }
            "trimestres" -> (1..3).map { jsonObject("id_trimestre" to "t$it", "numero" to it) }
            "cuadernos_por_insumos", "sesiones_asistencia" -> {
                (if (table == "cuadernos_por_insumos") sheetReads else attendanceReads).incrementAndGet()
                subjects.filter { subject ->
                    parameters["asignatura_id"] == "eq.$subject" ||
                        parameters["or"].orEmpty().contains("asignatura_id.eq.\"$subject\"")
                }.map { subject -> context(subject).put("trimestre_id", "t1").put("fecha", LocalDate.parse("2027-05-03").toString())
                    .put("revision", if (subject == subjects.first()) mathRevision else 1) }
            }
            else -> emptyList()
        }
    }

    override suspend fun rpcRows(name: String, body: JSONObject, token: String): List<JSONObject> = response {
        if (name == "listar_nomina_asistencia") listOf(jsonObject("id" to body.getString("p_asignatura"), "nombre" to "Estudiante sintético")) else emptyList()
    }

    override suspend fun rpc(name: String, body: JSONObject, token: String): Any? = response { JSONObject() }

    private fun context(subject: String) = jsonObject("curso_id" to "CUR-007", "paralelo_id" to "A", "asignatura_id" to subject)
}
