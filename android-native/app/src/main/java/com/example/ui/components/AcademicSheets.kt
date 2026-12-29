package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.LocalAcademicData
import com.example.model.SyncMode
import com.example.model.ScheduleSlot
import com.example.ui.theme.academicColors

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AcademicSyncSheet(
    currentMode: SyncMode,
    pendingOfflineCount: Int,
    onDismiss: () -> Unit,
    onOpenSyncCenter: () -> Unit = {}
) {
    val ac = MaterialTheme.academicColors
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 12.dp, bottom = 10.dp)
                    .width(36.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(50))
                    .background(ac.freeSlotBorder)
            )
        }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = "Sincronización",
                style = MaterialTheme.typography.titleLarge,
                color = ac.textPrimary
            )
            Surface(
                color = MaterialTheme.colorScheme.secondaryContainer,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.16f))
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Info,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "Se conservan los cambios guardados en el dispositivo hasta confirmar el registro en el servidor.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSecondaryContainer
                    )
                }
            }

            listOf(currentMode).forEach { mode ->
                val isSelected = mode == currentMode
                val (icon, bg, fg, border) = when (mode) {
                    SyncMode.SYNCED -> Quad(Icons.Rounded.CheckCircle, ac.successBg, ac.successText, ac.successBorder)
                    SyncMode.OFFLINE -> Quad(Icons.Rounded.CloudOff, ac.pendingBg, ac.pendingText, ac.pendingBorder)
                    SyncMode.PENDING_CHANGES -> Quad(Icons.Rounded.WarningAmber, ac.pendingBg, ac.pendingText, ac.pendingBorder)
                    SyncMode.SYNCING -> Quad(Icons.Rounded.Info, MaterialTheme.colorScheme.primaryContainer, MaterialTheme.colorScheme.onPrimaryContainer, MaterialTheme.colorScheme.primary.copy(alpha = 0.3f))
                    SyncMode.CONFLICT, SyncMode.ERROR -> Quad(Icons.Rounded.WarningAmber, ac.conflictBg, ac.conflictText, ac.conflictBorder)
                }
                val extra = if ((mode == SyncMode.OFFLINE || mode == SyncMode.PENDING_CHANGES) && pendingOfflineCount > 0) {
                    " ($pendingOfflineCount)"
                } else ""
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .testTag("sync_option_${mode.name.lowercase()}"),
                    color = if (isSelected) bg else MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(
                        width = if (isSelected) 1.5.dp else 1.dp,
                        color = if (isSelected) border else ac.cardBorder
                    )
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 11.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(bg),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = icon,
                                contentDescription = null,
                                tint = fg,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = mode.sheetTitle + extra,
                                style = MaterialTheme.typography.titleSmall,
                                color = ac.textPrimary
                            )
                            Text(
                                text = mode.description,
                                style = MaterialTheme.typography.bodySmall,
                                color = ac.textSecondary
                            )
                        }
                        Icon(
                            imageVector = if (isSelected) Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked,
                            contentDescription = null,
                            tint = if (isSelected) fg else ac.textTertiary,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }

            androidx.compose.material3.OutlinedButton(
                onClick = {
                    onDismiss()
                    onOpenSyncCenter()
                },
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, ac.cardBorder),
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
            ) {
                Text(
                    text = "Abrir centro de sincronización",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.primary
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TeacherProfileSheet(onDismiss: () -> Unit) {
    val academicData = LocalAcademicData.current
    val profile = academicData.teacherProfile
    val ac = MaterialTheme.academicColors
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 12.dp, bottom = 10.dp)
                    .width(36.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(50))
                    .background(ac.freeSlotBorder)
            )
        }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(56.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.primaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = profile.initials,
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = profile.fullName,
                        style = MaterialTheme.typography.titleLarge,
                        color = ac.textPrimary
                    )
                    Text(
                        text = "Rol activo: ${profile.role.label} · Jornada ${profile.shift}",
                        style = MaterialTheme.typography.bodySmall,
                        color = ac.textSecondary
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    SemanticBadge(
                        text = "${profile.amie} · Prototipo en memoria",
                        backgroundColor = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                        borderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.16f)
                    )
                }
            }

            Surface(
                color = ac.sheetMetaBg,
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, ac.sheetMetaBorder)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.School,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = "Unidad Educativa Emiliano Hinostroza",
                            style = MaterialTheme.typography.titleSmall,
                            color = ac.textPrimary
                        )
                    }
                    Text(
                        text = profile.location,
                        style = MaterialTheme.typography.bodySmall,
                        color = ac.textSecondary
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                MetricTile(
                    label = "Horas clase",
                    value = "${profile.totalClassHours} h/sem",
                    modifier = Modifier.weight(1f)
                )
                MetricTile(
                    label = "Horas libres",
                    value = "${profile.totalFreeHours} h/sem",
                    modifier = Modifier.weight(1f)
                )
                MetricTile(
                    label = "Cursos",
                    value = "5",
                    modifier = Modifier.weight(0.75f)
                )
            }

            HorizontalDivider(color = ac.subtleDivider)

            Text(
                text = "Resumen del distributivo",
                style = MaterialTheme.typography.titleMedium,
                color = ac.textPrimary
            )
            WorkloadSummaryList()
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun WorkloadSummarySheet(onDismiss: () -> Unit) {
    val ac = MaterialTheme.academicColors
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 12.dp, bottom = 10.dp)
                    .width(36.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(50))
                    .background(ac.freeSlotBorder)
            )
        }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Distributivo vigente (solo lectura)",
                style = MaterialTheme.typography.titleLarge,
                color = ac.textPrimary
            )
            Text(
                text = "Horario y asignaciones docentes descargados",
                style = MaterialTheme.typography.bodySmall,
                color = ac.textSecondary
            )
            WorkloadSummaryList()
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CourseStudentsSheet(
    selectedCourseId: String,
    onSelectCourse: (String) -> Unit,
    onDismiss: () -> Unit,
    attendanceSlot: ScheduleSlot? = null,
    onOpenAttendance: (ScheduleSlot) -> Unit = {},
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val selectedCourse = academicData.coursesById[selectedCourseId]
        ?: academicData.courses.first()

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        containerColor = MaterialTheme.colorScheme.surface,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 12.dp, bottom = 10.dp)
                    .width(36.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(50))
                    .background(ac.freeSlotBorder)
            )
        }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 20.dp)
        ) {
            Column(modifier = Modifier.padding(horizontal = 20.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Groups,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = "Estudiantes por curso",
                        style = MaterialTheme.typography.titleLarge,
                        color = ac.textPrimary
                    )
                }
                Spacer(modifier = Modifier.height(4.dp))
                if (attendanceSlot != null && attendanceSlot.assignment?.courseId == selectedCourse.id) {
                    Button(onClick = { onOpenAttendance(attendanceSlot) },
                        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp).testTag("roster_class_attendance")) {
                        Text(if (attendanceSlot.enabled) "Registrar asistencia de la clase" else "Consultar asistencia de la clase")
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                academicData.courses.forEach { course ->
                    val selected = course.id == selectedCourse.id
                    FilterChip(
                        selected = selected,
                        onClick = { onSelectCourse(course.id) },
                        label = {
                            Text(
                                text = course.shortCode,
                                style = MaterialTheme.typography.labelMedium
                            )
                        },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primary,
                            selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
                            containerColor = ac.freeSlotBg,
                            labelColor = ac.textPrimary
                        ),
                        border = FilterChipDefaults.filterChipBorder(
                            enabled = true,
                            selected = selected,
                            borderColor = ac.cardBorder,
                            selectedBorderColor = MaterialTheme.colorScheme.primary
                        ),
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("course_filter_${course.id}")
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp),
                color = MaterialTheme.colorScheme.secondaryContainer,
                shape = RoundedCornerShape(10.dp)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "${selectedCourse.displayName} · ${selectedCourse.level}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSecondaryContainer,
                        modifier = Modifier.weight(1f)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "${selectedCourse.students.size} est.",
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 380.dp)
                    .padding(horizontal = 20.dp)
            ) {
                itemsIndexed(
                    items = selectedCourse.students,
                    key = { _, student -> student.id }
                ) { index, student ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(ac.freeSlotBg),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = (index + 1).toString().padStart(2, '0'),
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = ac.textSecondary
                            )
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Text(
                            text = student.fullName,
                            style = MaterialTheme.typography.bodyMedium,
                            color = ac.textPrimary
                        )
                    }
                    if (index < selectedCourse.students.lastIndex) {
                        HorizontalDivider(color = ac.subtleDivider)
                    }
                }
            }
        }
    }
}

@Composable
private fun MetricTile(
    label: String,
    value: String,
    modifier: Modifier = Modifier
) {
    val ac = MaterialTheme.academicColors
    Surface(
        modifier = modifier,
        color = MaterialTheme.colorScheme.secondaryContainer,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.14f))
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.primary
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = ac.textSecondary
            )
        }
    }
}

private data class Quad<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)
