package com.example

import android.graphics.Bitmap
import androidx.activity.ComponentActivity
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.example.data.AcademicData
import com.example.data.AcademicRepository
import com.example.data.DocumentSignature
import com.example.data.DocumentSignatures
import com.example.data.DocumentSigner
import com.example.data.DocumentType
import com.example.data.LocalAcademicData
import com.example.data.todayInEcuador
import com.example.model.AppScreen
import com.example.model.AttendanceViewTab
import com.example.model.NavTab
import com.example.model.ScheduleViewMode
import com.example.model.Student
import com.example.model.SyncMode
import com.example.ui.AcademicApp
import com.example.ui.AcademicViewModel
import com.example.ui.components.AcademicTopBar
import com.example.ui.screens.DocumentosScreen
import com.example.ui.screens.TeacherLoginScreen
import com.example.ui.theme.GestionDocenteTheme
import com.example.ui.theme.academicColors
import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class InstitutionalVisualTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    @Test fun capturesSyntheticRoutesAtTheRequestedDisplaySize() {
        val arguments = InstrumentationRegistry.getArguments()
        val display = arguments.getString("display", "phone")
        val revised = arguments.getString("revision") == "after"
        val today = todayInEcuador()
        val day = today.minusDays(1)
        val start = today.minusDays(45)
        val end = today.plusDays(200)
        val data = AcademicData(JSONObject("""
            {
              "identity":{"owner":"diseno-sintetico","teacher":"docente-sintetico","name":"Docente de prueba","email":"docente@example.test"},
              "institution":{"nombre":"Unidad Educativa Emiliano Hinostroza","codigo_amie":"AMIE de prueba","jornada":"Matutina"},"updated":1,
              "period":{"id_periodo":"PER-2027-2028","anio_inicio":2027,"anio_fin":2028,"estado":"activo",
                "modelo_evaluacion":"costa_2027","fecha_inicio":"$start","fecha_fin":"$end"},
              "terms":[{"id_trimestre":"t1","numero":1,"nombre":"Primer trimestre","fecha_inicio":"$start","fecha_fin":"${today.plusDays(20)}"},
                       {"id_trimestre":"t2","numero":2,"nombre":"Segundo trimestre","fecha_inicio":"${today.plusDays(21)}","fecha_fin":"${today.plusDays(110)}"},
                       {"id_trimestre":"t3","numero":3,"nombre":"Tercer trimestre","fecha_inicio":"${today.plusDays(111)}","fecha_fin":"$end"}],
              "assignments":[{"id_asignacion":"asignacion-visual","curso_id":"CUR-007","paralelo_id":"A","asignatura_id":"ASIG-001",
                "curso":{"nombre":"8.º EGB","nivel":"EGB"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Matemática"}}],
              "classes":[{"fecha":"$day","bloque_id":"clase-visual","inicio":435,"fin":480,"ordinal":1,"trimestre_id":"t1",
                "asignacion_id":"asignacion-visual","propia":true,"habilitada":true,"sesion_id":"sesion-visual","jornada_nombre":"Matutina"},
                {"fecha":"$today","bloque_id":"clase-hoy","inicio":540,"fin":585,"ordinal":2,"trimestre_id":"t1",
                "asignacion_id":"asignacion-visual","propia":true,"habilitada":true,"sesion_id":"sesion-hoy","jornada_nombre":"Matutina"}],
              "rosters":{"asignacion-visual":[
                {"id":"alumna-1","nombre":"Ángela Estudiante Uno","editable":true,"vigencias":[{"desde":"$start"}]},
                {"id":"alumno-2","nombre":"Bruno Estudiante Dos","editable":true,"vigencias":[{"desde":"$start"}]},
                {"id":"alumna-3","nombre":"Celia Estudiante Tres","editable":true,"vigencias":[{"desde":"$start"}]}]},
              "attendance":{"asignacion-visual":[{"id":"sesion-visual","fecha":"$day","hora":1,"trimestre_id":"t1",
                "marcas_asistencia":[{"matricula_id":"alumna-1","estado":"P"},{"matricula_id":"alumno-2","estado":"AT"},
                  {"matricula_id":"alumna-3","estado":"FJ"}]
              }]},
              "sheets":{"asignacion-visual":[{"trimestre_id":"t1","revision":1,
                "insumos":[{"id":"ap1","titulo":"Lectura guiada","tipo":"aporte"},{"id":"ap2","titulo":"Actividad en clase","tipo":"aporte"},
                   {"id":"ev1","titulo":"Evaluación","tipo":"evaluacion"}],
                "parciales_formativos":{"ap1":1,"ap2":1},"notas":{"alumna-1":{"ap1":9.25,"ap2":8.5},"alumno-2":{"ap1":6.4,"ap2":7.7}}
              }]},
              "attendanceTutors":[{"curso_id":"CUR-007","paralelo_id":"A","curso_nombre":"8.º EGB","paralelo_nombre":"A"}],
              "history":[{"id":"historial-visual","creado_en":"${today}T12:00:00","tipo":"boletin",
                "documento":"Boletín trimestral · 8.º EGB A","accion":"generado"}]
            }
        """.trimIndent()))
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val vm = AcademicViewModel(data, AcademicRepository(compose.activity.application), {}, {})
        val login = mutableStateOf(true)
        val document = mutableStateOf<AppScreen?>(null)
        compose.runOnUiThread { compose.activity.enableEdgeToEdge() }
        compose.setContent {
            GestionDocenteTheme {
                if (revised) {
                    val palette = MaterialTheme.colorScheme
                    val semantic = MaterialTheme.academicColors
                    listOf(
                        palette.onPrimary to palette.primary,
                        palette.onSecondary to palette.secondary,
                        palette.onSecondaryContainer to palette.secondaryContainer,
                        semantic.textTertiary to palette.background,
                        semantic.successText to semantic.successBg,
                        semantic.pendingText to semantic.pendingBg,
                        semantic.conflictText to semantic.conflictBg,
                        semantic.upcomingText to semantic.upcomingBg,
                    ).forEach { (text, background) ->
                        val a = text.luminance()
                        val b = background.luminance()
                        assertTrue("Contraste insuficiente", (maxOf(a, b) + 0.05f) / (minOf(a, b) + 0.05f) >= 4.5f)
                    }
                }
                CompositionLocalProvider(LocalAcademicData provides data) {
                    val sampleDocument = document.value
                    when {
                        login.value -> TeacherLoginScreen(false, null, { _, _ -> }, onRecover = {}, onBrowserSignIn = {})
                        sampleDocument != null -> SyntheticDocumentForm(data, sampleDocument)
                        else -> AcademicApp(vm, null)
                    }
                }
            }
        }
        fun capture(name: String) {
            compose.waitForIdle()
            val output = File(context.filesDir, "visual/$display/$name.png")
            output.parentFile?.mkdirs()
            output.outputStream().use { stream ->
                assertTrue(compose.onRoot().captureToImage().asAndroidBitmap().compress(Bitmap.CompressFormat.PNG, 100, stream))
            }
        }
        compose.onNodeWithTag("teacher_login_button").assertIsDisplayed()
        capture("01-acceso")
        compose.runOnIdle { login.value = false }
        compose.onNodeWithTag("module_horario_card").assertIsDisplayed()
        if (revised) compose.onNodeWithContentDescription("Abrir perfil docente de Docente de prueba").assertIsDisplayed()
        capture("02-inicio")

        compose.runOnIdle { vm.selectNavTab(NavTab.HORARIO); vm.setScheduleViewMode(ScheduleViewMode.DAY) }
        capture("03-horario-dia")
        compose.runOnIdle { vm.setScheduleViewMode(ScheduleViewMode.WEEK) }
        capture("04-horario-semana")

        val slot = checkNotNull(data.slot("clase-visual/$day"))
        compose.runOnIdle { vm.openAttendanceForSlot(slot) }
        compose.onNodeWithTag("save_attendance_button").assertIsDisplayed()
        capture("05-asistencia-clase")
        compose.runOnIdle { vm.selectAttendanceViewTab(AttendanceViewTab.MONTHLY) }
        capture("06-asistencia-mensual")
        compose.runOnIdle { vm.selectAttendanceViewTab(AttendanceViewTab.TRIMESTER) }
        capture("07-asistencia-trimestral")

        compose.runOnIdle { vm.selectNavTab(NavTab.CALIFICACIONES) }
        compose.onNodeWithTag("save_grades_button").assertIsDisplayed()
        if (revised) {
            compose.onNodeWithTag("academic_navigate_up").assertIsDisplayed()
            val courseRow = compose.onNodeWithTag("grade_course_row").assertIsDisplayed().getUnclippedBoundsInRoot()
            val subjectRow = compose.onNodeWithTag("grade_subject_row").assertIsDisplayed().getUnclippedBoundsInRoot()
            assertTrue(courseRow.bottom <= subjectRow.top)
            assertEquals(courseRow.right - courseRow.left, subjectRow.right - subjectRow.left)
        }
        capture("08-calificaciones")
        compose.runOnIdle { vm.openScreen(AppScreen.ESTUDIANTES) }
        capture("09-estudiantes")
        compose.runOnIdle { vm.selectStudentDossier("alumna-1") }
        capture("10-expediente")
        if (display == "phone") {
            val screens = listOf(
                AppScreen.BOLETINES_PDF to "11-boletines",
                AppScreen.CERTIFICADOS to "12-certificados",
                AppScreen.REPORTE_NOTAS to "13-reporte",
                AppScreen.HISTORIAL_DOCUMENTAL to "14-historial",
                AppScreen.INFORMES_APRENDIZAJE to "15-aprendizaje",
                AppScreen.CONSULTA_BOLETIN_LOCAL to "16-consulta-local",
                AppScreen.DETALLE_NOTAS to "17-detalle-notas",
                AppScreen.PERFIL_DOCENTE to "18-perfil",
                AppScreen.CENTRO_SINCRONIZACION to "19-sincronizacion",
                AppScreen.CONFIGURACION_PERSONAL to "20-configuracion",
                AppScreen.MIS_CURSOS to "21-cursos",
                AppScreen.MIS_ASIGNATURAS to "22-asignaturas",
                AppScreen.ACERCA_DE to "23-acerca-de",
                AppScreen.MAS to "24-mas",
            )
            screens.forEach { (screen, filename) ->
                compose.runOnIdle {
                    vm.consumeSnackbar()
                    document.value = screen.takeIf { it in syntheticDocumentScreens }
                    if (document.value == null) vm.openScreen(screen)
                }
                if (screen in syntheticDocumentScreens) {
                    compose.onNodeWithTag("document_form").assertIsDisplayed()
                }
                capture(filename)
            }
        }
    }
}

private val syntheticDocumentScreens = mapOf(
    AppScreen.BOLETINES_PDF to ("Boletines PDF" to listOf(DocumentType.GRADES, DocumentType.ATTENDANCE, DocumentType.DEVELOPMENT, DocumentType.LEARNING)),
    AppScreen.CERTIFICADOS to ("Certificados" to listOf(DocumentType.CERTIFICATE, DocumentType.CERTIFICATE_LEARNING)),
    AppScreen.REPORTE_NOTAS to ("Reporte de notas" to listOf(DocumentType.SUBJECT)),
    AppScreen.INFORMES_APRENDIZAJE to ("Informes de aprendizaje" to listOf(DocumentType.LEARNING)),
)

@Composable
private fun SyntheticDocumentForm(data: AcademicData, screen: AppScreen) {
    val (title, types) = syntheticDocumentScreens.getValue(screen)
    val signatures = DocumentSignatures(
        mapOf(
            DocumentSignature.TEACHER to "Lcda. Docente de prueba",
            DocumentSignature.TUTOR to "Mgs. Tutoría de prueba",
            DocumentSignature.COORDINATOR to "Lic. Coordinación de prueba",
            DocumentSignature.RECTOR to "Ing. Rectorado de prueba",
        ),
        listOf(
            DocumentSigner("firma-1", JSONObject("""{"titulo":"Mgs.","nombres":"Tutoría","apellidos":"de prueba"}""")),
            DocumentSigner("firma-2", JSONObject("""{"titulo":"Ing.","nombres":"Rectorado","apellidos":"de prueba"}""")),
        ),
    )
    Scaffold(topBar = {
        AcademicTopBar(title, data.period?.label.orEmpty(), SyncMode.SYNCED, 0, {}, {})
    }) { insets ->
        androidx.compose.foundation.layout.Box(Modifier.fillMaxSize().padding(insets)) {
            DocumentosScreen(data, types, "asignacion-visual", "alumna-1",
                loadRoster = { _, _, _ ->
                    listOf(Student("alumna-1", "Ángela Estudiante Uno"), Student("alumno-2", "Bruno Estudiante Dos"))
                },
                loadSnapshot = { error("Fixture visual del formulario") },
                loadSignatures = { _, _, _ -> signatures },
                loadParents = { emptyList() },
                operateLink = { _, _, _ -> error("Fixture visual del formulario") },
            )
        }
    }
}
