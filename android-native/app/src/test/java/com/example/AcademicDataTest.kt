package com.example

import com.example.data.AcademicData
import com.example.data.NotebookContract
import com.example.data.todayInEcuador
import com.example.data.prepareGradeWrite
import com.example.data.gradeValues
import com.example.data.NotebookKeys
import com.example.model.GradeCalculator
import com.example.model.MatrixCellStatus
import com.example.model.Trimester
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class AcademicDataTest {
    @Test fun `empty teaching scope contains no sample students`() {
        val data = AcademicData(JSONObject("""{"identity":{"owner":"u","email":"test@example.test","name":"Docente de prueba"},"updated":1}"""))
        assertTrue(data.assignments.isEmpty())
        assertTrue(data.courses.isEmpty())
        assertNull(data.currentPendingSlot)
        assertEquals(4, data.weeks.size)
    }

    @Test fun `uses actual notebook types`() {
        assertEquals(NotebookContract.PROJECT, NotebookContract.from("CUR-007", "ASIG-006"))
        assertEquals(NotebookContract.NUMERIC, NotebookContract.from("CUR-007", "ASIG-MATS"))
        assertEquals(NotebookContract.DEVELOPMENT, NotebookContract.from("CUR-INI2", "ASIG-CIA"))
        assertEquals(NotebookContract.READING, NotebookContract.from("CUR-004", "ASIG-00B"))
    }

    @Test fun `grade write keeps authoritative revision and untouched project data`() {
        val snapshot = fixture()
        val id = GradeCalculator.cellKey("mat-1", "aporte")
        val current = snapshot.gradeValues()[NotebookKeys.notebookKey("a1", Trimester.T1)].orEmpty()
        assertTrue(current.containsKey(id))
        assertEquals(0.0, current[id])
        assertFalse(current.containsKey(GradeCalculator.cellKey("mat-1", "sin-nota")))
        val change = checkNotNull(snapshot.prepareGradeWrite("a1", Trimester.T1, current + (id to 7.35)))
        assertEquals("guardar_cuaderno_con_proyecto", change.rpc)
        assertEquals(6, change.arguments.getInt("p_revision"))
        assertEquals(735, change.arguments.getJSONObject("p_notas").getJSONObject("mat-1").getInt("aporte"))
        assertEquals(900, change.arguments.getJSONObject("p_proyecto_individual").getInt("mat-1"))
        assertEquals(925, change.arguments.getJSONObject("p_mejoras").getJSONObject("mat-1").getInt("aporte"))
    }

    @Test fun `grade write rejects protected project field and mismatched roster`() {
        val snapshot = fixture()
        for (key in listOf(GradeCalculator.cellKey("mat-1", "proy"), GradeCalculator.cellKey("ajeno", "aporte"))) {
            assertThrows(IllegalArgumentException::class.java) {
                snapshot.prepareGradeWrite("a1", Trimester.T1, mapOf(key to 8.0))
            }
        }
    }

    @Test fun `starts numeric notebooks with the web template and a zero revision`() {
        val raw = fixture().raw
        raw.remove("sheets")
        val snapshot = AcademicData(raw)
        val key = GradeCalculator.cellKey("mat-1", "aporte-1")
        val change = checkNotNull(snapshot.prepareGradeWrite("a1", Trimester.T1, mapOf(key to 8.5)))
        assertEquals(0, change.arguments.getInt("p_revision"))
        assertEquals(3, change.arguments.getJSONArray("p_insumos").length())
        assertEquals(850, change.arguments.getJSONObject("p_notas").getJSONObject("mat-1").getInt("aporte-1"))
    }

    @Test fun `individual project updates its own payload field`() {
        val snapshot = fixture()
        val key = GradeCalculator.cellKey("mat-1", "@proyecto-individual")
        val change = checkNotNull(snapshot.prepareGradeWrite("a1", Trimester.T1, mapOf(key to 8.25)))
        assertEquals(825, change.arguments.getJSONObject("p_proyecto_individual").getInt("mat-1"))
        assertFalse(change.arguments.getJSONObject("p_notas").getJSONObject("mat-1").has("@proyecto-individual"))
    }

    @Test fun `attendance counts default present only during confirmed enrollment and after session date`() {
        val raw = fixture().raw
        val today = todayInEcuador()
        raw.put("rosters", JSONObject("""{"a1":[
          {"id":"vigente","nombre":"Uno","editable":true,"vigencias":[{"desde":"${today.minusDays(1)}","hasta":null}]},
          {"id":"no-verificada","nombre":"Dos","editable":true,"vigencias":[{"desde":null,"hasta":"${today.plusDays(1)}"}]},
          {"id":"fuera","nombre":"Tres","editable":false,"vigencias":[{"desde":"${today.minusDays(1)}","hasta":"$today"}]}
        ]}"""))
        raw.put("attendance", JSONObject("""{"a1":[
          {"fecha":"$today","hora":1,"trimestre_id":"t1","marcas_asistencia":[{"matricula_id":"fuera","estado":"FI"}]},
          {"fecha":"${today.plusDays(1)}","hora":1,"trimestre_id":"t1","marcas_asistencia":[]}
        ]}"""))
        val matrix = AcademicData(raw).matrix("a1", Trimester.T1)
        assertEquals(listOf(MatrixCellStatus.PRESENT, MatrixCellStatus.UNREGISTERED), matrix.rows["vigente"])
        assertEquals(listOf(MatrixCellStatus.UNVERIFIED, MatrixCellStatus.OUT_OF_ENROLLMENT), matrix.rows["no-verificada"])
        assertEquals(listOf(MatrixCellStatus.OUT_OF_ENROLLMENT, MatrixCellStatus.OUT_OF_ENROLLMENT), matrix.rows["fuera"])
    }

    private fun fixture(): AcademicData {
        val date = todayInEcuador()
        return AcademicData(JSONObject("""{
            "identity":{"owner":"u","email":"test@example.test","name":"Docente de prueba"},"updated":1,
            "period":{"id_periodo":"p1","anio_inicio":2026,"anio_fin":2027},
            "assignments":[{"id_asignacion":"a1","curso_id":"CUR-007","paralelo_id":"A","asignatura_id":"ASIG-006",
                "curso":{"nombre":"Primero","nivel":"Bachillerato"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Matemática"}}],
            "terms":[{"id_trimestre":"t1","numero":1}],
            "rosters":{"a1":[{"id":"mat-1","nombre":"Estudiante de prueba","editable":true,"vigencias":[{"desde":"$date","hasta":null}]}]},
            "sheets":{"a1":[{"trimestre_id":"t1","revision":6,"insumos":[
                {"id":"aporte","titulo":"Aporte","tipo":"aporte"},{"id":"proy","titulo":"Proyecto","tipo":"proyecto"}],
                "notas":{"mat-1":{"aporte":0}},"mejoras":{"mat-1":{"aporte":925}},"proyecto_individual":{"mat-1":900}}]}
        }"""))
    }
}
