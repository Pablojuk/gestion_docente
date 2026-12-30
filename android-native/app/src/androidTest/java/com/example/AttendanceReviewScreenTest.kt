package com.example

import android.app.Application
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.data.AcademicData
import com.example.data.AcademicRepository
import com.example.data.LocalAcademicData
import com.example.data.costaNotebook
import com.example.data.todayInEcuador
import com.example.model.AppScreen
import com.example.model.Trimester
import com.example.ui.AcademicApp
import com.example.ui.AcademicViewModel
import com.example.ui.theme.GestionDocenteTheme
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AttendanceReviewScreenTest {
    @get:Rule val compose = createComposeRule()

    @Test fun opensAttendanceFromTheDossierEvenBeforeThePeriodStarts() {
        val viewModel = setContent(tutor = true)
        compose.onNodeWithTag("student_dossier").performScrollToNode(hasText("Ir al módulo de asistencia"))
        compose.onNodeWithText("Ir al módulo de asistencia").performClick()
        compose.onNodeWithTag("attendance_calendar").assertIsDisplayed()
        compose.onNodeWithTag("attendance_date_go").performClick()
        compose.onNodeWithText("El período 2027 – 2028 empieza", substring = true).assertIsDisplayed()
        compose.onNodeWithText("Ausencia por jornada").performClick()
        compose.onNodeWithTag("attendance_calendar").assertIsDisplayed()
        assertEquals(todayInEcuador(), viewModel.uiState.value.attendanceDate)
        assertEquals(AppScreen.ASISTENCIA, viewModel.uiState.value.currentScreen)
    }

    @Test fun opensCertificatesWithTheTutorStudentSelected() {
        val viewModel = setContent(tutor = true)
        compose.onNodeWithTag("student_dossier").performScrollToNode(hasText("Certificados del estudiante"))
        compose.onNodeWithText("Certificados del estudiante").performClick()
        compose.runOnIdle {
            assertEquals(AppScreen.CERTIFICADOS, viewModel.uiState.value.currentScreen)
            assertEquals("matricula-seleccionada", viewModel.uiState.value.detailStudentId)
            assertEquals("asignacion-tutor", viewModel.uiState.value.detailAssignmentId)
        }
    }

    @Test fun keepsAnUnsavedGradeWhenChangingTermAndShowsTheNoticeInTheNotebook() {
        val viewModel = setContent(tutor = true)
        compose.runOnIdle {
            viewModel.openScreen(AppScreen.CALIFICACIONES)
            val notebook = checkNotNull(viewModel.academicData.value.costaNotebook("asignacion-tutor", Trimester.T1))
            val draft = notebook.withGrade(notebook.initial, "matricula-seleccionada", "aporte-1", 1, 875)
            viewModel.updateCostaGrade(notebook, draft)
        }
        compose.onNodeWithText("T2", substring = false).performClick()
        compose.onNodeWithTag("grade_notice").assertIsDisplayed()
        compose.runOnIdle {
            assertEquals(null, viewModel.uiState.value.snackbarMessage)
            assertEquals(Trimester.T1, viewModel.uiState.value.selectedGradeTrimester)
        }
    }

    private fun setContent(tutor: Boolean): AcademicViewModel {
        val start = todayInEcuador().plusDays(10)
        val data = AcademicData(JSONObject("""{
          "identity":{"owner":"costa-ui-pruebas","name":"Tutor QA","email":"tutor@example.test"},"updated":1,
          "period":{"id_periodo":"costa-ui-pruebas","anio_inicio":2027,"anio_fin":2028,"estado":"planificado",
            "modelo_evaluacion":"costa_2027","fecha_inicio":"$start","fecha_fin":"${start.plusYears(1)}"},
          "assignments":[{"id_asignacion":"asignacion-tutor","curso_id":"CUR-007","paralelo_id":"A",
            "asignatura_id":"ASIG-001","curso":{"nombre":"8.º EGB","nivel":"EGB"},
            "paralelo":{"nombre":"A"},"materia":{"nombre":"Matemática"}}],
          "rosters":{"asignacion-tutor":[{"id":"matricula-seleccionada","nombre":"Estudiante de prueba","editable":true}]},
          "terms":[{"id_trimestre":"t1","numero":1,"nombre":"Primer trimestre"}],
          "attendanceTutors":${if (tutor) """[{"curso_id":"CUR-007","paralelo_id":"A","curso_nombre":"8.º EGB","paralelo_nombre":"A"}]""" else "[]"}
        }"""))
        val repository = AcademicRepository(ApplicationProvider.getApplicationContext<Application>())
        val viewModel = AcademicViewModel(data, repository, {}, {})
        viewModel.openScreen(AppScreen.ESTUDIANTES)
        viewModel.selectStudentDossier("matricula-seleccionada")
        compose.setContent {
            GestionDocenteTheme {
                CompositionLocalProvider(LocalAcademicData provides data) { AcademicApp(viewModel, null) }
            }
        }
        return viewModel
    }
}
