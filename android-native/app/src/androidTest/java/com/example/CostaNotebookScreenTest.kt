package com.example

import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.data.AcademicData
import com.example.data.GradeWrite
import com.example.model.Trimester
import com.example.ui.screens.CostaNotebookScreen
import com.example.ui.theme.GestionDocenteTheme
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class CostaNotebookScreenTest {
    @get:Rule val compose = createComposeRule()

    @Test fun createsGradesAndQueuesActivitiesFromBothPartials() {
        val data = AcademicData(JSONObject("""
          {
            "identity":{"owner":"person","name":"Docente de prueba","email":"docente@example.test"},"updated":1,
            "period":{"id_periodo":"costa","anio_inicio":2027,"anio_fin":2028,"modelo_evaluacion":"costa_2027","estado":"activo"},
            "assignments":[{
              "id_asignacion":"materia","curso_id":"CUR-000","paralelo_id":"A","asignatura_id":"ASIG-001",
              "curso":{"nombre":"2.º EGB","nivel":"EGB"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Matemáticas"}
            }],
            "terms":[{"id_trimestre":"t3","numero":3}],
            "rosters":{"materia":[{"id":"estudiante","nombre":"Estudiante de prueba","editable":true}]}
          }
        """))
        val draft = mutableStateOf<GradeWrite?>(null)
        val queued = mutableStateOf(emptyMap<String, JSONObject>())
        compose.setContent {
            GestionDocenteTheme {
                CostaNotebookScreen(data, "materia", Trimester.T3, draft.value, queued.value,
                    onChange = { notebook, body -> draft.value = GradeWrite(notebook.target, notebook.rpc, body) },
                    onSave = {
                        val write = checkNotNull(draft.value)
                        queued.value = mapOf(write.target to write.arguments)
                        draft.value = null
                    })
            }
        }
        compose.onNodeWithText("Aporte 1").assertIsDisplayed()
        compose.onNodeWithTag("costa_cell_estudiante_aporte-1").performScrollTo().assertIsDisplayed().performClick()
        compose.onNodeWithTag("costa_note_field").performTextInput("8,75")
        compose.onNodeWithText("Aplicar").performClick()
        val frozenName = compose.onNodeWithTag("costa_student_estudiante").assertIsDisplayed()
        val start = frozenName.getUnclippedBoundsInRoot().left
        compose.onNodeWithTag("costa_grades_estudiante").performTouchInput { swipeLeft() }
        assertEquals(start, frozenName.assertIsDisplayed().getUnclippedBoundsInRoot().left)
        compose.onNodeWithText("Parcial 2", substring = false).performClick()
        compose.onNodeWithText("Añadir actividad").performClick()
        compose.onNodeWithTag("costa_activity_title").performTextInput("Ejercicio de cálculo")
        compose.onNodeWithText("Aplicar").performClick()
        compose.onNodeWithText("Pendiente", substring = false).performScrollTo().assertIsDisplayed().performClick()
        compose.onNodeWithTag("costa_note_field").performTextInput("9,25")
        compose.onNodeWithText("Aplicar").performClick()
        compose.onNodeWithTag("save_grades_button").performClick()
        compose.onNodeWithText("Guardado en el dispositivo. Consulta el estado en Sincronización.").assertIsDisplayed()
        compose.runOnIdle {
            val body = queued.value.values.single()
            val items = body.getJSONArray("p_insumos")
            val second = items.getJSONObject(1)
            val grades = body.getJSONObject("p_notas").getJSONObject("estudiante")
            assertEquals("t3", body.getString("p_trimestre"))
            assertEquals(875, grades.getInt("aporte-1"))
            assertEquals(2, second.getInt("parcial"))
            assertEquals("Ejercicio de cálculo", second.getString("titulo"))
            assertEquals(925, grades.getInt(second.getString("id")))
        }
    }
}
