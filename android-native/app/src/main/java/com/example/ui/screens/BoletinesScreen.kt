package com.example.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.runtime.rememberCoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.ui.components.PrimaryActionButton
import com.example.data.TeacherPdf
import com.example.data.LocalAcademicData
import com.example.data.NotebookKeys
import com.example.model.GeneratedDocumentRecord
import com.example.model.GradeCalculator
import com.example.model.GradeColumn
import com.example.model.ReportPeriod
import com.example.model.ReportType
import com.example.model.Trimester
import com.example.ui.components.InstitutionalChipRow
import com.example.ui.theme.academicColors
import java.io.File

@Composable
fun BoletinesScreen(
    schoolYear: String,
    selectedCourseId: String,
    selectedStudentId: String?,
    selectedReportType: ReportType,
    selectedReportPeriod: ReportPeriod,
    gradeColumnsByKey: Map<String, List<GradeColumn>>,
    savedNumericGrades: Map<String, Map<String, Double?>>,
    onSelectCourse: (String) -> Unit,
    onSelectStudent: (String) -> Unit,
    onSelectReportType: (ReportType) -> Unit,
    onSelectReportPeriod: (ReportPeriod) -> Unit,
    onDocumentGenerated: (GeneratedDocumentRecord) -> Unit,
    onShowMessage: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val context = LocalContext.current
    val course = academicData.coursesById[selectedCourseId]
        ?: academicData.courses.first()
    val student = course.students.firstOrNull { it.id == selectedStudentId } ?: course.students.firstOrNull()
    val assignments = academicData.assignments.filter { it.courseId == course.id }
    val assignment = assignments.firstOrNull() ?: return
    var lastGeneratedFile by remember(student?.id, course.id, selectedReportType, selectedReportPeriod) { mutableStateOf<File?>(null) }
    val terms = when (selectedReportPeriod) {
        ReportPeriod.T1 -> listOf(Trimester.T1)
        ReportPeriod.T2 -> listOf(Trimester.T2)
        ReportPeriod.T3 -> listOf(Trimester.T3)
        ReportPeriod.ANUAL -> Trimester.entries
    }
    val tableRows = if (student == null) emptyList() else assignments.flatMap { item ->
        val marks = terms.flatMap { academicData.matrix(item.id, it).rows[student.id].orEmpty() }
        if (marks.none { it in setOf(com.example.model.MatrixCellStatus.PRESENT, com.example.model.MatrixCellStatus.LATE,
                com.example.model.MatrixCellStatus.UNJUSTIFIED_ABSENT, com.example.model.MatrixCellStatus.JUSTIFIED_ABSENT) }) emptyList()
        else listOf(listOf(item.subject.fullName,
            "${marks.count { it.code == "P" }} P / ${marks.count { it.code == "AT" }} AT",
            "${marks.count { it.code == "FI" }} FI / ${marks.count { it.code == "FJ" }} FJ"))
    }

    fun generateLocalPdf(actionLabel: String): File? {
        if (student == null || tableRows.isEmpty()) return null
        return try {
            val file = TeacherPdf.generate(
                context = context,
                fileName = "${selectedReportType.name}_${course.id}_${selectedReportPeriod.name}",
                title = "${selectedReportType.label} · ${selectedReportPeriod.fullLabel}",
                subtitle = "${student?.fullName.orEmpty()} — ${course.displayName}",
                metaLines = listOf(
                    "Año lectivo: $schoolYear · ${course.displayName}",
                    "Docente: ${academicData.teacherProfile.fullName}",
                    "Resumen de sesiones y marcas descargadas"
                ),
                tableHeaders = listOf("Asignatura", "Presencias / atrasos", "Faltas"),
                tableRows = tableRows,
                footerNote = "UEEH · AMIE 01H01289"
            )
            lastGeneratedFile = file
            onDocumentGenerated(
                GeneratedDocumentRecord(
                    id = "gen_${System.currentTimeMillis()}",
                    title = "${selectedReportType.label.take(28)} · ${course.shortCode}",
                    typeLabel = selectedReportType.label,
                    isCertificateQuery = false,
                    dateLabel = "Hoy · recién generado",
                    targetLabel = "${student?.fullName.orEmpty()} · ${course.displayName}",
                    periodLabel = "${selectedReportPeriod.fullLabel} · $schoolYear",
                    actionLabel = actionLabel,
                    courseId = course.id,
                    studentId = student.id,
                    reportType = selectedReportType,
                    reportPeriod = selectedReportPeriod,
                    pdfFilePath = file.absolutePath
                )
            )
            file
        } catch (_: Exception) {
            onShowMessage("No se pudo generar el PDF local en este entorno.")
            null
        }
    }

    val documentScope = rememberCoroutineScope()
    var exportFile by remember { mutableStateOf<File?>(null) }
    val savePdf = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { destination ->
        val source = exportFile
        exportFile = null
        if (destination != null && source != null) documentScope.launch {
            val saved = withContext(Dispatchers.IO) {
                runCatching {
                    checkNotNull(context.contentResolver.openOutputStream(destination)).use { output ->
                        source.inputStream().use { it.copyTo(output) }
                    }
                }.isSuccess
            }
            onShowMessage(if (saved) "PDF guardado." else "No se pudo guardar el PDF.")
        }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 820.dp),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item(key = "pdf_filters") {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("Filtros de boletín / reporte ($schoolYear)", style = MaterialTheme.typography.titleSmall, color = ac.textPrimary)
                        InstitutionalChipRow(
                            items = listOf(ReportType.ASISTENCIA_TRIMESTRAL, ReportType.ASISTENCIA_ANUAL),
                            selectedItem = selectedReportType,
                            labelProvider = { it.label },
                            onSelect = onSelectReportType,
                            keyPrefix = "rep_type"
                        )
                        InstitutionalChipRow(
                            items = ReportPeriod.entries,
                            selectedItem = selectedReportPeriod,
                            labelProvider = { it.fullLabel },
                            onSelect = onSelectReportPeriod,
                            keyPrefix = "rep_period"
                        )
                        InstitutionalChipRow(
                            items = academicData.courses,
                            selectedItem = course,
                            labelProvider = { it.shortCode },
                            onSelect = { onSelectCourse(it.id) },
                            keyPrefix = "rep_course"
                        )
                        if (student != null) InstitutionalChipRow(
                            items = course.students,
                            selectedItem = student,
                            labelProvider = { it.fullName.substringBefore(",") },
                            onSelect = { onSelectStudent(it.id) },
                            keyPrefix = "rep_student"
                        )
                    }
                }
            }

            // Vista previa estilo documento PDF
            item(key = "pdf_preview") {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.5.dp, ac.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Surface(
                            color = ac.pendingBg,
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(1.dp, ac.pendingBorder)
                        ) {
                            Text(
                                text = "RESUMEN DE CONSULTA DOCENTE",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = ac.pendingText,
                                textAlign = TextAlign.Center,
                                modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp)
                            )
                        }

                        Surface(
                            color = MaterialTheme.colorScheme.primary,
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Column(
                                modifier = Modifier.fillMaxWidth().padding(12.dp)
                            ) {
                                Text(
                                    text = "Unidad Educativa Emiliano Hinostroza",
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                    color = MaterialTheme.colorScheme.onPrimary
                                )
                                Text(
                                    text = "AMIE 01H01289 · ${selectedReportType.label}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.primaryContainer
                                )
                            }
                        }

                        Text(
                            text = "${student?.fullName.orEmpty()} · ${course.displayName}",
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                            color = ac.textPrimary
                        )
                        Text(
                            text = "${selectedReportPeriod.fullLabel} · ${assignment.subject.fullName} · ${academicData.teacherProfile.fullName}",
                            style = MaterialTheme.typography.bodySmall,
                            color = ac.textSecondary
                        )

                        HorizontalDivider(color = ac.subtleDivider)

                        tableRows.forEach { row ->
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(row[0], style = MaterialTheme.typography.bodySmall, color = ac.textPrimary, modifier = Modifier.weight(1.4f))
                                Text(row[1], style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Bold), color = ac.textPrimary, modifier = Modifier.weight(0.5f), textAlign = TextAlign.End)
                                Text(row[2], style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.weight(0.5f), textAlign = TextAlign.End)
                            }
                        }

                        HorizontalDivider(color = ac.subtleDivider)

                        Text(
                            text = "El presente por defecto aplica durante la vigencia confirmada, desde la fecha de la clase.",
                            style = MaterialTheme.typography.labelSmall,
                            color = ac.textTertiary,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            // Acciones PDF local real
            item(key = "pdf_actions") {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    PrimaryActionButton(
                        enabled = student != null && tableRows.isNotEmpty(),
                        onClick = {
                            val file = generateLocalPdf("PDF local generado")
                            if (file != null) {
                                exportFile = file
                                savePdf.launch("asistencia-${selectedReportPeriod.name.lowercase()}.pdf")
                            }
                        },
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                    ) {
                        Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Guardar PDF")
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = {
                                val file = lastGeneratedFile ?: generateLocalPdf("PDF compartido")
                                if (file != null) {
                                    val shared = TeacherPdf.sharePdf(context, file, selectedReportType.label)
                                    if (!shared) onShowMessage("No hay una app disponible para compartir PDF.")
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                        ) {
                            Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Compartir")
                        }
                        OutlinedButton(
                            enabled = tableRows.isNotEmpty(),
                            onClick = {
                                val file = lastGeneratedFile ?: generateLocalPdf("Vista previa")
                                if (file != null && !TeacherPdf.preview(context, file)) {
                                    onShowMessage("No hay una app disponible para abrir PDF.")
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                        ) {
                            Icon(Icons.Rounded.Print, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Abrir PDF")
                        }
                    }
                    if (lastGeneratedFile != null) {
                        Surface(
                            color = ac.successBg,
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, ac.successBorder)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(Icons.Rounded.PictureAsPdf, contentDescription = null, tint = ac.successText, modifier = Modifier.size(18.dp))
                                Text(
                                    text = "PDF local creado en caché temporal: ${lastGeneratedFile!!.name}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ac.successText
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
