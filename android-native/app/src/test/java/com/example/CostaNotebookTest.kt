package com.example

import com.example.data.AcademicData
import com.example.data.COSTA_BEHAVIOR_RPC
import com.example.data.COSTA_GRADES_RPC
import com.example.data.CostaActivity
import com.example.data.NotebookContract
import com.example.data.acceptsGradeRpc
import com.example.data.costaNotebook
import com.example.data.jsonScore
import com.example.data.remote.notebookWasSaved
import com.example.data.rows
import com.example.model.Trimester
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class CostaNotebookTest {
    @Test fun matchesTheApprovedWebCalculator() {
        val vectors = javaClass.getResourceAsStream("/costa-parity.json")!!.bufferedReader().use { JSONArray(it.readText()) }
        for (i in 0 until vectors.length()) {
            val vector = vectors.getJSONObject(i)
            val fixture = data().raw.apply {
                getJSONObject("period").put("porcentaje_proyecto", vector.opt("peso"))
                val project = vector.opt("proyecto") as? Int
                if (project != null) put("projects", JSONObject("""{"mat":{"t1":{"estudiantes":{"m":{"nota":$project}}}}}"""))
                if (vector.getString("perfil") == "elemental") getJSONArray("assignments").getJSONObject(0).put("curso_id", "CUR-000")
            }
            val book = AcademicData(fixture).costaNotebook("mat", Trimester.T1)!!
            val body = JSONObject(book.initial.toString()).put("p_insumos", vector.getJSONArray("columnas"))
                .put("p_notas", JSONObject().put("m", vector.getJSONObject("notas")))
                .put("p_mejoras", JSONObject().put("m", vector.getJSONObject("mejoras")))
            val result = book.result(body, "m")
            val fields = listOf(result.partial1, result.partial2, result.formative, result.formativeWeighted, result.summativeWeighted, result.term)
            assertEquals("Vector web $i", vector.getJSONArray("result").toString(), JSONArray(fields).toString())
        }
    }

    @Test fun usesSeparateTargetsPerTermAndOneSharedTargetForCivicsAndBehavior() {
        val data = data()
        assertEquals(listOf("t1", "t2", "t3"), Trimester.entries.map {
            val book = data.costaNotebook("mat", it)!!
            assertEquals(COSTA_GRADES_RPC, book.rpc)
            book.initial.getString("p_trimestre")
        })
        assertEquals(3, Trimester.entries.map { data.costaNotebook("mat", it)!!.target }.toSet().size)
        val civic = data.costaNotebook("civ", Trimester.T1)!!
        val behavior = data.costaNotebook("con", Trimester.T1)!!
        assertEquals(civic.target, behavior.target)
        assertEquals(COSTA_BEHAVIOR_RPC, behavior.rpc)
        val skill = "trabajo_equipo"
        val partial1 = civic.withGrade(civic.initial, "m", skill, 1, 300)
        val partial2 = behavior.withGrade(partial1, "m", skill, 2, 400)
        assertEquals(300, civic.grade(partial2, "m", skill, 1))
        assertEquals(400, behavior.grade(partial2, "m", skill, 2))
        assertThrows(IllegalStateException::class.java) {
            civic.withGrade(partial2, "otra-matricula", skill, 1, 400)
        }
    }

    @Test fun behaviorRequiresBothCompletePartialsAndKeepsTheHalfPoint() {
        val fixture = data().raw
        fixture.put("sheets", JSONObject("""{"con":[{
          "trimestre_id":"t1","revision":2,
          "insumos":[{"id":"equipo","titulo":"Equipo","tipo":"aporte"},{"id":"empatia","titulo":"Empatía","tipo":"aporte"},
            {"id":"relaciones","titulo":"Relaciones","tipo":"aporte"},{"id":"emocion","titulo":"Emoción","tipo":"aporte"}],
          "observaciones_parciales":{"1":{"m":{"equipo":400,"empatia":400,"relaciones":400,"emocion":400}},
            "2":{"m":{"equipo":400,"empatia":300,"relaciones":300,"emocion":300}}}
        }]}"""))
        val book = AcademicData(fixture).costaNotebook("con", Trimester.T1)!!
        val skills = book.activities(book.initial)
        assertEquals(14.5, book.confirmedBehavior("m", skills))
        assertNull(book.confirmedBehavior("m", skills + CostaActivity("otra", "Otra")))
        val draft = book.withGrade(book.initial, "m", "empatia", 2, null)
        assertNull(book.behavior(draft, "m", skills, 2))
        assertEquals(14.5, book.confirmedBehavior("m", skills))
    }

    @Test fun olderPeriodsAndCostaNeverExchangeWriteContracts() {
        val legacy = data("vigente")
        assertNull(legacy.costaNotebook("mat", Trimester.T1))
        assertTrue(legacy.period!!.acceptsGradeRpc(NotebookContract.PROJECT, "guardar_cuaderno_con_proyecto"))
        assertFalse(legacy.period!!.acceptsGradeRpc(NotebookContract.PROJECT, COSTA_GRADES_RPC))
        assertFalse(data().period!!.acceptsGradeRpc(NotebookContract.PROJECT, "guardar_cuaderno_con_proyecto"))
        assertFalse(data(status = "cerrado").costaNotebook("mat", Trimester.T1)!!.editable)
    }

    @Test fun receiptConfirmsTheExactPartialAndNeverAcknowledgesAnInterveningEdit() {
        val book = data().costaNotebook("mat", Trimester.T1)!!
        val pending = book.withGrade(book.initial, "m", "aporte-1", 1, 875)
        val row = JSONObject("""{"revision":1,"actualizado_por":"docente","parciales_formativos":{"aporte-1":1}}""")
            .put("insumos", JSONArray(pending.rows("p_insumos").map { JSONObject(it.toString()).apply { remove("parcial") } }))
            .put("notas", pending.getJSONObject("p_notas")).put("mejoras", JSONObject()).put("proyecto_individual", JSONObject())
        assertTrue(notebookWasSaved("docente", pending, row, book.rpc))
        assertFalse(notebookWasSaved("otra-cuenta", pending, row, book.rpc))
        assertFalse(notebookWasSaved("docente", pending, JSONObject(row.toString()).put("revision", 2), book.rpc))
        row.getJSONObject("parciales_formativos").put("aporte-1", 2)
        assertFalse(notebookWasSaved("docente", pending, row, book.rpc))
    }

    @Test fun validatesScoreAndDoesNotOverwriteAnImprovementSilently() {
        assertEquals(925, jsonScore("9,25"))
        assertEquals(100, jsonScore("1"))
        assertEquals(1000, jsonScore("10.00"))
        assertNull(jsonScore("9,999"))
        assertNull(jsonScore("10.01"))
        val book = data().costaNotebook("mat", Trimester.T1)!!
        val base = book.withGrade(book.initial, "m", "aporte-1", 1, 650)
        val draft = book.withGrade(base, "m", "aporte-1", 1, 810, improvement = true)
        val item = book.activities(draft).first()
        assertTrue(book.recorded(draft, item.id))
        assertFalse(book.canChangeType(draft, item))
        assertFalse(book.canSetGrade(draft, "m", item, 800))
        assertTrue(book.canSetGrade(draft, "m", item, 660))
    }

    private fun data(model: String = "costa_2027", status: String = "activo") = AcademicData(JSONObject("""
      {
        "identity":{"owner":"docente","name":"Prueba","email":"prueba@example.test"},
        "updated":1,
        "period":{"id_periodo":"p","anio_inicio":2027,"anio_fin":2028,"modelo_evaluacion":"$model","estado":"$status"},
        "assignments":[
          {"id_asignacion":"mat","curso_id":"CUR-001","paralelo_id":"A","asignatura_id":"ASIG-001","curso":{"nombre":"5.º","nivel":"EGB"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Matemáticas"}},
          {"id_asignacion":"civ","curso_id":"CUR-001","paralelo_id":"A","asignatura_id":"ASIG-00A","civica_acceso":true,"curso":{"nombre":"5.º","nivel":"EGB"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Cívica"}},
          {"id_asignacion":"con","curso_id":"CUR-001","paralelo_id":"A","asignatura_id":"ASIG-00C","civica_acceso":true,"solo_cuaderno":true,"curso":{"nombre":"5.º","nivel":"EGB"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Comportamiento"}}
        ],
        "terms":[{"id_trimestre":"t1","numero":1},{"id_trimestre":"t2","numero":2},{"id_trimestre":"t3","numero":3}],
        "rosters":{"mat":[{"id":"m","nombre":"Prueba","editable":true}],"civ":[{"id":"m","nombre":"Prueba","editable":true}],
          "con":[{"id":"m","nombre":"Prueba","editable":true}]}
      }
    """))
}
