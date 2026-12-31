package com.example

import android.app.Application
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.getUnclippedBoundsInRoot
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
import com.example.model.NavTab
import com.example.model.Trimester
import com.example.ui.AcademicApp
import com.example.ui.AcademicViewModel
import com.example.ui.theme.GestionDocenteTheme
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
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

    @Test fun hidesCertificatesAndKeepsReportsAndAttendanceForNinthGrade() {
        val viewModel = setContent(tutor = false, course = "CUR-005", name = "9.º EGB")
        val dossier = compose.onNodeWithTag("student_dossier")
        dossier.performScrollToNode(hasText("Reporte individual de notas"))
        compose.onNodeWithText("Certificados del estudiante").assertDoesNotExist()
        compose.onNodeWithText("Detalle notas").assertDoesNotExist()
        compose.onNodeWithText("Reporte individual de notas").performClick()
        compose.runOnIdle {
            assertEquals(AppScreen.REPORTE_NOTAS, viewModel.uiState.value.currentScreen)
            assertEquals("matricula-seleccionada", viewModel.uiState.value.detailStudentId)
            assertEquals("CUR-005/A", viewModel.uiState.value.studentDocumentCourseId)
            viewModel.navigateBack()
        }
        dossier.performScrollToNode(hasText("Ir al módulo de asistencia"))
        compose.onNodeWithText("Ir al módulo de asistencia").performClick()
        compose.onNodeWithTag("attendance_calendar").assertIsDisplayed()
        assertEquals("CUR-005/A", viewModel.uiState.value.attendanceCourseId)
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

    @Test fun keepsNotebookSaveNextToAnnualAndAboveTheContent() {
        val viewModel = setContent(tutor = true, course = "CUR-005", name = "9.º EGB")
        compose.runOnIdle { viewModel.openScreen(AppScreen.CALIFICACIONES) }
        val annual = compose.onNodeWithText("Anual").assertIsDisplayed().getUnclippedBoundsInRoot()
        val save = compose.onNodeWithTag("save_grades_button").assertIsDisplayed().getUnclippedBoundsInRoot()
        val partial = compose.onNodeWithText("Parcial 1", substring = false).assertIsDisplayed().getUnclippedBoundsInRoot()
        assertTrue(save.left > annual.left)
        assertTrue(save.bottom < partial.bottom)
    }

    @Test fun tutorHasOnlyTheFourDocumentDestinations() = checkDocumentMenus(tutor = true)

    @Test fun subjectTeacherHasOnlyTheFourDocumentDestinations() = checkDocumentMenus(tutor = false)

    private fun checkDocumentMenus(tutor: Boolean) {
        val viewModel = setContent(tutor = tutor)
        compose.runOnIdle { viewModel.selectNavTab(NavTab.INICIO) }
        val destinations = listOf(
            "Boletines PDF" to "doc_boletines_pdf",
            "Certificados" to "doc_certificados",
            "Reporte de notas" to "doc_reporte_notas",
            "Historial documental" to "doc_historial",
        )
        val home = compose.onNodeWithTag("home_sections")
        destinations.forEach { (title, tag) ->
            home.performScrollToNode(hasText(title))
            compose.onNodeWithTag(tag).assertIsDisplayed()
        }
        compose.onNodeWithText("Detalle de notas").assertDoesNotExist()
        compose.onNodeWithText("Informes de aprendizaje").assertDoesNotExist()
        compose.onNodeWithTag("doc_historial").performClick()
        compose.runOnIdle { assertEquals(AppScreen.HISTORIAL_DOCUMENTAL, viewModel.uiState.value.currentScreen) }
        compose.runOnIdle { viewModel.selectNavTab(NavTab.MAS) }
        val more = compose.onNodeWithTag("more_sections")
        destinations.forEach { (title, _) ->
            more.performScrollToNode(hasText(title))
            compose.onNodeWithText(title).assertIsDisplayed()
        }
        compose.onNodeWithText("Detalle de notas").assertDoesNotExist()
        compose.onNodeWithText("Informes de aprendizaje").assertDoesNotExist()
    }

    @Test fun futureDayShowsItsCachedClassAndRosterWithoutAllowingMarks() {
        val viewModel = setContent(tutor = true, withFutureClass = true)
        val future = todayInEcuador().plusDays(12)
        compose.runOnIdle {
            viewModel.openDayAbsence(date = future.toString())
            viewModel.showClassAttendance()
        }
        compose.onNodeWithText("Fecha futura. El registro todavía no está habilitado.").assertIsDisplayed()
        compose.onNodeWithTag("attendance_roster").performScrollToNode(hasText("Estudiante de prueba"))
        compose.onNodeWithText("Estudiante de prueba").assertIsDisplayed()
        compose.onNodeWithText("La marca inicial es Presente", substring = true).assertDoesNotExist()
        compose.onNodeWithTag("save_attendance_button").assertIsNotEnabled()
        compose.runOnIdle {
            assertEquals(future, viewModel.uiState.value.attendanceDate)
            assertEquals("prueba-futura", viewModel.uiState.value.activeAttendanceSlot?.blockId)
            assertTrue(viewModel.uiState.value.attendanceDraft.isEmpty())
        }
    }

    private fun setContent(tutor: Boolean, course: String = "CUR-007", name: String = "8.º EGB",
        withFutureClass: Boolean = false): AcademicViewModel {
        val start = todayInEcuador().plusDays(10)
        val planned = if (withFutureClass) """[
            {"fecha":"${start.plusDays(2)}","bloque_id":"prueba-futura","inicio":495,"fin":540,
              "ordinal":2,"trimestre_id":"t1","asignacion_id":"asignacion-tutor","propia":true,"habilitada":true}
        ]""" else "[]"
        val data = AcademicData(JSONObject("""{
          "identity":{"owner":"costa-ui-pruebas","name":"Tutor QA","email":"tutor@example.test"},"updated":1,
          "period":{"id_periodo":"costa-ui-pruebas","anio_inicio":2027,"anio_fin":2028,"estado":"planificado",
            "modelo_evaluacion":"costa_2027","fecha_inicio":"$start","fecha_fin":"${start.plusYears(1)}"},
          "assignments":[{"id_asignacion":"asignacion-tutor","curso_id":"$course","paralelo_id":"A",
            "asignatura_id":"ASIG-001","curso":{"nombre":"$name","nivel":"EGB"},
            "paralelo":{"nombre":"A"},"materia":{"nombre":"Matemática"}}],
          "classes":$planned,
          "rosters":{"asignacion-tutor":[{"id":"matricula-seleccionada","nombre":"Estudiante de prueba","editable":true,"vigencias":[{"desde":"$start"}]}]},
          "terms":[{"id_trimestre":"t1","numero":1,"nombre":"Primer trimestre"}],
          "attendanceTutors":${if (tutor) """[{"curso_id":"$course","paralelo_id":"A","curso_nombre":"$name","paralelo_nombre":"A"}]""" else "[]"}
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
