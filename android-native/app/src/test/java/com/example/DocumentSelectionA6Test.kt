package com.example

import com.example.data.AcademicData
import com.example.data.DocumentRoute
import com.example.data.DocumentType
import com.example.data.documentCuts
import com.example.data.documentSubjects
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class DocumentSelectionA6Test {
    @Test fun costaAndHistoricalCoursesExposeOnlyApplicableCuts() {
        val costa = data("costa_2027")
        val middle = costa.attendanceGroups.first { it.course == "CUR-001" }
        val prep = costa.attendanceGroups.first { it.course == "CUR-PREP" }
        assertEquals(6, costa.documentCuts(DocumentType.SUBJECT, middle).count { it.partial != 0 })
        assertEquals(6, costa.documentCuts(DocumentType.LEARNING, middle).count { it.partial != 0 })
        assertTrue(costa.documentCuts(DocumentType.LEARNING, middle).any { it.term == null })
        assertFalse(costa.documentCuts(DocumentType.LEARNING, prep).any { it.partial != 0 })
        assertTrue(costa.documentCuts(DocumentType.CERTIFICATE, prep).any { it.term == null })
        assertFalse(costa.documentCuts(DocumentType.CERTIFICATE, middle).any { it.term == null })
        assertEquals(4, data("vigente").documentCuts(DocumentType.SUBJECT, middle).size)
    }

    @Test fun subjectReportsAndDevelopmentUseAuthorizedAssignmentsByProfile() {
        val data = data("costa_2027")
        val middle = data.attendanceGroups.first { it.course == "CUR-001" }
        val prep = data.attendanceGroups.first { it.course == "CUR-PREP" }
        assertTrue(prep.tutor)
        assertEquals(listOf("mat"), data.documentSubjects(middle, DocumentType.SUBJECT).map { it.id })
        assertEquals(listOf("des"), data.documentSubjects(prep, DocumentType.DEVELOPMENT).map { it.id })
        assertTrue(data.documentSubjects(prep, DocumentType.SUBJECT).isEmpty())
    }

    @Test fun routesTokensToTheApprovedFragmentAndRejectsMalformedTokens() {
        val root = "https://gestion-docente-qa.pinkredwood32.chatgpt.site/costa-2027/"
        val value = "a".repeat(64)
        assertEquals(root + "#certificado-publico=" + value, DocumentRoute.CERTIFICATE.uri(root, value))
        assertEquals(root + "#reporte=" + value, DocumentRoute.SUBJECT_QA.uri(root, value))
        assertEquals(root + "#informe=" + value, DocumentRoute.LEARNING_AUTHENTICATED.uri(root, value))
        assertThrows(IllegalArgumentException::class.java) { DocumentRoute.SUBJECT_QA.uri(root, "x#otro=token") }
    }

    private fun data(model: String) = AcademicData(JSONObject("""
        {
          "identity":{"owner":"teacher","name":"Docente de prueba","email":"teacher@example.test"},"updated":1,
          "period":{"id_periodo":"p","anio_inicio":2027,"anio_fin":2028,"modelo_evaluacion":"$model","estado":"activo"},
          "terms":[{"id_trimestre":"t1","numero":1,"nombre":"Trimestre 1"},{"id_trimestre":"t2","numero":2,"nombre":"Trimestre 2"},
            {"id_trimestre":"t3","numero":3,"nombre":"Trimestre 3"}],
          "assignments":[
            {"id_asignacion":"mat","curso_id":"CUR-001","paralelo_id":"A","asignatura_id":"ASIG-001",
              "curso":{"nombre":"5.º","nivel":"EGB"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Matemática"}},
            {"id_asignacion":"des","curso_id":"CUR-PREP","paralelo_id":"A","asignatura_id":"ASIG-CIA",
              "curso":{"nombre":"Preparatoria","nivel":"EGB"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Desarrollo"}}
          ],
          "attendanceTutors":[{"curso_id":"CUR-PREP","paralelo_id":"A","curso_nombre":"Preparatoria","paralelo_nombre":"A"}]
        }
    """))
}
