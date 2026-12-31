package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.auth.AccessDenied
import com.example.data.AcademicData
import com.example.data.DocumentSelection
import com.example.data.DocumentSignature
import com.example.data.DocumentSignatures
import com.example.data.DocumentSigner
import com.example.data.DocumentType
import com.example.model.Student
import com.example.ui.screens.DocumentosScreen
import com.example.ui.theme.GestionDocenteTheme
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class DocumentSignerScreenTest {
    @get:Rule val compose = createComposeRule()

    @Test fun tutoringCertificateUsesTheChosenActiveSignersAndStudent() {
        val data = AcademicData(JSONObject("""
            {
              "identity":{"owner":"prueba","name":"Docente sintético","email":"docente@example.test"},"updated":1,
              "period":{"id_periodo":"costa-prueba","anio_inicio":2027,"anio_fin":2028,"estado":"planificado",
                "modelo_evaluacion":"costa_2027","fecha_inicio":"2027-05-03","fecha_fin":"2028-02-15"},
              "terms":[{"id_trimestre":"t1","numero":1,"nombre":"Primer trimestre"}],
              "attendanceTutors":[{"curso_id":"CUR-001","paralelo_id":"A","curso_nombre":"5.º EGB","paralelo_nombre":"A"}]
            }
        """.trimIndent()))
        val roster = listOf(Student("m1", "Estudiante Uno"), Student("m2", "Estudiante Dos"))
        val names = DocumentSignatures(
            mapOf(DocumentSignature.TUTOR to "Lcda. Tutora Inicial", DocumentSignature.RECTOR to "Econ. Rector Inicial"),
            listOf(
                DocumentSigner("doc1", JSONObject("""{"titulo":"Mgs.","nombres":"Ana","apellidos":"Firma Tutora"}""")),
                DocumentSigner("doc2", JSONObject("""{"titulo":"Ing.","nombres":"Eva","apellidos":"Firma Rectora"}""")),
            ),
        )
        var sent: DocumentSelection? = null
        compose.setContent {
            GestionDocenteTheme {
                DocumentosScreen(data, listOf(DocumentType.CERTIFICATE), null, "m1",
                    loadRoster = { _, _, _ -> roster },
                    loadSignatures = { _, _, _ -> names },
                    loadSnapshot = { selected -> sent = selected; throw AccessDenied("Vista comprobada") },
                    loadParents = { emptyList() },
                    operateLink = { _, _, _ -> error("Esta prueba solo prepara la vista previa") })
            }
        }
        val form = compose.onNodeWithTag("document_form")
        form.performScrollToNode(hasText("Estudiante Uno"))
        compose.onNodeWithText("Estudiante Uno").performClick()
        compose.onNodeWithText("Estudiante Dos").performClick()
        form.performScrollToNode(hasText("Lcda. Tutora Inicial"))
        compose.onNodeWithText("Lcda. Tutora Inicial").assertIsDisplayed().performClick()
        compose.onNodeWithText("Mgs. Ana Firma Tutora").performClick()
        form.performScrollToNode(hasText("Econ. Rector Inicial"))
        compose.onNodeWithText("Econ. Rector Inicial").assertIsDisplayed().performClick()
        compose.onNodeWithText("Ing. Eva Firma Rectora").performClick()
        form.performScrollToNode(hasText("Ver documento"))
        compose.onNodeWithTag("document_preview").performClick()
        compose.runOnIdle {
            assertEquals("m2", sent?.student)
            assertEquals(mapOf(DocumentSignature.TUTOR to "doc1", DocumentSignature.RECTOR to "doc2"), sent?.signers)
        }
    }
}
