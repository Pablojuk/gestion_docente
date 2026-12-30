package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.FactCheck
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.TableChart
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.ui.components.PrimaryActionButton
import com.example.data.LocalAcademicData
import com.example.data.DocumentType
import com.example.data.studentDocumentIssue
import com.example.data.NotebookKeys
import com.example.model.AttendanceRecord
import com.example.model.GradeCalculator
import com.example.model.GradeColumn
import com.example.model.MatrixCellStatus
import com.example.model.Student
import com.example.model.Trimester
import com.example.ui.components.InstitutionalChipRow
import com.example.ui.components.InstitutionalSearchField
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors

@Composable
internal fun EstudiantesScreen(
    selectedCourseId: String,
    searchQuery: String,
    selectedStudentId: String?,
    gradeColumnsByKey: Map<String, List<GradeColumn>>,
    savedNumericGrades: Map<String, Map<String, Double?>>,
    savedAttendance: Map<String, AttendanceRecord>,
    onSelectCourse: (String) -> Unit,
    onSearchChange: (String) -> Unit,
    onSelectStudent: (String?) -> Unit,
    onOpenDetalleNotas: (String, String) -> Unit,
    onOpenDocument: (String, String, DocumentType) -> Unit,
    onOpenGrades: (String) -> Unit,
    onOpenAttendance: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val course = academicData.coursesById[selectedCourseId]
        ?: academicData.courses.first()
    val filteredStudents = remember(course, searchQuery) {
        if (searchQuery.isBlank()) course.students
        else course.students.filter { it.fullName.contains(searchQuery.trim(), ignoreCase = true) }
    }

    val selectedStudent = selectedStudentId?.let { id ->
        course.students.firstOrNull { it.id == id }
    }

    if (selectedStudent != null) {
        StudentAcademicDossier(
            student = selectedStudent,
            courseId = course.id,
            courseDisplayName = course.displayName,
            gradeColumnsByKey = gradeColumnsByKey,
            savedNumericGrades = savedNumericGrades,
            savedAttendance = savedAttendance,
            onBack = { onSelectStudent(null) },
            onOpenDetalleNotas = { onOpenDetalleNotas(course.id, selectedStudent.id) },
            onOpenDocument = { onOpenDocument(course.id, selectedStudent.id, it) },
            onOpenGrades = {
                val aid = academicData.assignments.firstOrNull { it.courseId == course.id }?.id ?: ""
                onOpenGrades(aid)
            },
            onOpenAttendance = { onOpenAttendance(course.id) },
        )
        return
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 820.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surface)
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Consulta de nómina (solo lectura · 5 cursos · 20 por curso)",
                    style = MaterialTheme.typography.bodySmall,
                    color = ac.textSecondary
                )
                InstitutionalChipRow(
                    items = academicData.courses,
                    selectedItem = course,
                    labelProvider = { it.shortCode },
                    onSelect = { onSelectCourse(it.id) },
                    keyPrefix = "students_course"
                )
                InstitutionalSearchField(
                    query = searchQuery,
                    onQueryChange = onSearchChange,
                    placeholder = "Buscar estudiante en ${course.displayName}…",
                    testTag = "students_search_field"
                )
            }
            HorizontalDivider(color = ac.cardBorder)

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (filteredStudents.isEmpty()) {
                    item(key = "empty") {
                        Surface(
                            color = MaterialTheme.colorScheme.surface,
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, ac.cardBorder)
                        ) {
                            Text(
                                text = "Sin resultados para «$searchQuery».",
                                style = MaterialTheme.typography.bodyMedium,
                                color = ac.textSecondary,
                                modifier = Modifier.fillMaxWidth().padding(20.dp)
                            )
                        }
                    }
                } else {
                    itemsIndexed(filteredStudents, key = { _, s -> s.id }) { _, student ->
                        val listNumber = course.students.indexOfFirst { it.id == student.id } + 1

                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .clickable { onSelectStudent(student.id) }
                                .testTag("student_item_$listNumber"),
                            color = MaterialTheme.colorScheme.surface,
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, ac.cardBorder)
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(34.dp)
                                        .clip(CircleShape)
                                        .background(MaterialTheme.colorScheme.secondaryContainer),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = listNumber.toString().padStart(2, '0'),
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = MaterialTheme.colorScheme.onSecondaryContainer
                                    )
                                }
                                Spacer(modifier = Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = student.fullName,
                                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                        color = ac.textPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = course.displayName,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = ac.textSecondary
                                    )
                                }
                                Icon(
                                    imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                                    contentDescription = "Ver resumen del estudiante",
                                    tint = ac.textTertiary
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudentAcademicDossier(
    student: Student,
    courseId: String,
    courseDisplayName: String,
    gradeColumnsByKey: Map<String, List<GradeColumn>>,
    savedNumericGrades: Map<String, Map<String, Double?>>,
    savedAttendance: Map<String, AttendanceRecord>,
    onBack: () -> Unit,
    onOpenDetalleNotas: () -> Unit,
    onOpenDocument: (DocumentType) -> Unit,
    onOpenGrades: () -> Unit,
    onOpenAttendance: () -> Unit
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val courseAssignments = academicData.assignments.filter { it.courseId == courseId }
    val cells = courseAssignments.flatMap { academicData.matrix(it.id, Trimester.T1).rows[student.id].orEmpty() }.filter { it != MatrixCellStatus.UNREGISTERED && it != MatrixCellStatus.OUT_OF_ENROLLMENT }
    val pCount = cells.count { it == MatrixCellStatus.PRESENT }
    val atCount = cells.count { it == MatrixCellStatus.LATE }
    val fCount = cells.count { it == MatrixCellStatus.UNJUSTIFIED_ABSENT || it == MatrixCellStatus.JUSTIFIED_ABSENT }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 820.dp)
                .testTag("student_dossier"),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item(key = "dossier_header") {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = onBack,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.heightIn(min = 48.dp)
                        ) {
                            Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Volver a nómina")
                        }
                        Text(
                            text = student.fullName,
                            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                            color = ac.textPrimary
                        )
                        Text(
                            text = "$courseDisplayName · Consulta académica individual (solo lectura)",
                            style = MaterialTheme.typography.bodySmall,
                            color = ac.textSecondary
                        )
                    }
                }
            }

            item(key = "dossier_attendance") {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("Resumen de asistencia (T1 · muestra)", style = MaterialTheme.typography.titleSmall, color = ac.textPrimary)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            SemanticBadge("P: $pCount", ac.successBg, ac.successText, ac.successBorder)
                            SemanticBadge("AT: $atCount", ac.pendingBg, ac.pendingText, ac.pendingBorder)
                            SemanticBadge("Faltas: $fCount", ac.conflictBg, ac.conflictText, ac.conflictBorder)
                        }
                        OutlinedButton(
                            onClick = onOpenAttendance,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                        ) {
                            Icon(Icons.Rounded.FactCheck, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Ir al módulo de asistencia")
                        }
                    }
                }
            }

            item(key = "dossier_grades") {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("Calificaciones trimestrales", style = MaterialTheme.typography.titleSmall, color = ac.textPrimary)
                        courseAssignments.forEach { assignment ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(assignment.subject.fullName, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = ac.textPrimary)
                                }
                                Text("Ver detalle", style = MaterialTheme.typography.labelSmall, color = ac.textSecondary)
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            OutlinedButton(
                                onClick = onOpenGrades,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Rounded.TableChart, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Cuaderno", style = MaterialTheme.typography.labelMedium)
                            }
                            PrimaryActionButton(
                                onClick = onOpenDetalleNotas,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Rounded.Assessment, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Detalle notas", style = MaterialTheme.typography.labelMedium)
                            }
                        }
                    }
                }
            }

            item(key = "dossier_docs") {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("Documentos disponibles", style = MaterialTheme.typography.titleSmall, color = ac.textPrimary)
                        val documents = listOf(
                            DocumentType.CERTIFICATE to "Certificados del estudiante",
                            DocumentType.SUBJECT to "Reportes individuales de notas",
                        )
                        for ((type, label) in documents) {
                            val issue = academicData.studentDocumentIssue(courseId, student.id, type)
                            OutlinedButton(enabled = issue == null, onClick = { onOpenDocument(type) },
                                shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
                                Icon(Icons.Rounded.PictureAsPdf, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(label)
                            }
                            if (issue != null) Text(issue, style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
                        }
                    }
                }
            }
        }
    }
}
