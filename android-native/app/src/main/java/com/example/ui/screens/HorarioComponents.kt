package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccessTime
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.FreeBreakfast
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.AgendaEvent
import com.example.data.LocalAcademicData
import com.example.data.scheduleTime
import com.example.model.AttendanceRecord
import com.example.model.PeriodDefinition
import com.example.model.ScheduleSlot
import com.example.model.SlotStatus
import com.example.model.WeekOption
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors

@Composable
internal fun RecessBandCard(event: AgendaEvent.Pause, compact: Boolean = false) {
    val ac = MaterialTheme.academicColors
    val pause = event.pause
    Surface(modifier = Modifier.fillMaxWidth(), color = ac.recessBg, shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, ac.recessBorder)) {
        Column(Modifier.padding(if (compact) 6.dp else 12.dp)) {
            Text(pause.name, color = ac.recessText, style = MaterialTheme.typography.labelMedium)
            Text("${scheduleTime(pause.startMinute)} – ${scheduleTime(pause.endMinute)}",
                color = ac.recessText, style = MaterialTheme.typography.labelMedium)
            if (event.shiftName.isNotEmpty()) Text(event.shiftName, style = MaterialTheme.typography.labelSmall, color = ac.recessText)
        }
    }
}

@Composable
fun FreeHourCard(
    period: PeriodDefinition,
    modifier: Modifier = Modifier
) {
    val ac = MaterialTheme.academicColors
    val dashColor = ac.freeSlotBorder
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(ac.freeSlotBg)
            .drawBehind {
                val stroke = Stroke(
                    width = 1.4.dp.toPx(),
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f), 0f)
                )
                drawRoundRect(
                    color = dashColor,
                    cornerRadius = CornerRadius(14.dp.toPx(), 14.dp.toPx()),
                    style = stroke
                )
            }
            .padding(horizontal = 14.dp, vertical = 12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.width(64.dp)) {
                Text(
                    text = "${period.number} hora",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = ac.textTertiary
                )
                Text(
                    text = "${period.startTime}–${period.endTime}",
                    style = MaterialTheme.typography.labelSmall,
                    color = ac.textTertiary
                )
            }
            Spacer(modifier = Modifier.width(10.dp))
            Text(
                text = "Hora libre · Sin clase asignada",
                style = MaterialTheme.typography.bodyMedium,
                color = ac.textSecondary
            )
        }
    }
}

@Composable
fun DayClassCard(
    slot: ScheduleSlot,
    period: PeriodDefinition,
    status: SlotStatus,
    record: AttendanceRecord?,
    onCardClick: () -> Unit,
    onTakeAttendanceClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val assignment = slot.assignment ?: return
    val ac = MaterialTheme.academicColors
    val isCurrent = slot.isCurrentSession
    val primaryColor = MaterialTheme.colorScheme.primary
    val borderColor = if (isCurrent) ac.currentCardBorder else ac.cardBorder
    val borderWidth = if (isCurrent) 1.5.dp else 1.dp
    val cardShape = RoundedCornerShape(18.dp)

    OutlinedCard(
        modifier = modifier
            .fillMaxWidth()
            .shadow(
                elevation = if (isCurrent) 2.5.dp else 1.5.dp,
                shape = cardShape,
                ambientColor = ac.shadowAmbient,
                spotColor = ac.shadowSpot
            )
            .clip(cardShape)
            .clickable(onClick = onCardClick)
            .testTag("day_slot_${slot.dayIndex}_${slot.periodNumber}"),
        shape = cardShape,
        colors = CardDefaults.outlinedCardColors(
            containerColor = if (isCurrent) ac.currentCardBg else MaterialTheme.colorScheme.surface
        ),
        border = BorderStroke(borderWidth, borderColor),
        elevation = CardDefaults.outlinedCardElevation(defaultElevation = 0.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .drawBehind {
                    if (isCurrent) {
                        drawRect(
                            color = primaryColor,
                            topLeft = Offset.Zero,
                            size = Size(4.dp.toPx(), size.height)
                        )
                    }
                }
                .padding(start = if (isCurrent) 18.dp else 14.dp, end = 14.dp, top = 14.dp, bottom = 14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.Top
            ) {
                // Franja lateral sutil por asignatura
                Box(
                    modifier = Modifier
                        .width(4.dp)
                        .height(54.dp)
                        .clip(RoundedCornerShape(50))
                        .background(assignment.subject.accentColor)
                )
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "${period.label} hora · ${period.startTime} – ${period.endTime}",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                            color = if (isCurrent) MaterialTheme.colorScheme.primary else ac.textSecondary
                        )
                        if (isCurrent) {
                            Surface(
                                color = MaterialTheme.colorScheme.primaryContainer,
                                shape = RoundedCornerShape(50)
                            ) {
                                Text(
                                    text = "En curso",
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(3.dp))
                    Text(
                        text = assignment.subject.fullName,
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = ac.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = listOf(assignment.courseDisplayName, slot.shiftName, slot.teacherName)
                            .filter(String::isNotBlank).joinToString(" · "),
                        style = MaterialTheme.typography.bodySmall,
                        color = ac.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Spacer(modifier = Modifier.width(6.dp))
                AttendanceStatusBadge(status = status, record = record)
            }

            if (slot.suspended || slot.exceptionReason != null) {
                Text(listOfNotNull(if (slot.suspended) "Clase suspendida" else "Horario especial", slot.exceptionReason)
                    .joinToString(" · "), style = MaterialTheme.typography.bodySmall)
            }
            if (isCurrent && slot.enabled) {
                Button(
                    onClick = onTakeAttendanceClick,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                        .testTag("current_class_attendance_button"),
                    shape = RoundedCornerShape(14.dp),
                    elevation = ButtonDefaults.buttonElevation(defaultElevation = 1.5.dp, pressedElevation = 0.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.primary,
                        contentColor = MaterialTheme.colorScheme.onPrimary
                    )
                ) {
                    Text(
                        text = when {
                    !slot.enabled -> "Consultar asistencia"
                    status == SlotStatus.REGISTERED -> "Revisar asistencia"
                    else -> "Pasar asistencia"
                },
                        style = MaterialTheme.typography.labelLarge,
                        maxLines = 1
                    )
                }
            }
        }
    }
}

@Composable
fun AttendanceStatusBadge(
    status: SlotStatus,
    record: AttendanceRecord?,
    modifier: Modifier = Modifier
) {
    val ac = MaterialTheme.academicColors
    when (status) {
        SlotStatus.REGISTERED -> {
            val text = if (record != null) {
                "✓ ${record.presentCount} P · ${record.absentCount} F"
            } else {
                "✓ Registrada"
            }
            SemanticBadge(
                text = text,
                backgroundColor = ac.successBg,
                contentColor = ac.successText,
                borderColor = ac.successBorder,
                modifier = modifier
            )
        }
        SlotStatus.PENDING_CURRENT -> {
            SemanticBadge(
                text = "Pendiente",
                backgroundColor = ac.pendingBg,
                contentColor = ac.pendingText,
                borderColor = ac.pendingBorder,
                modifier = modifier
            )
        }
        SlotStatus.UPCOMING -> {
            SemanticBadge(
                text = "Próxima",
                backgroundColor = ac.upcomingBg,
                contentColor = ac.upcomingText,
                borderColor = ac.cardBorder,
                modifier = modifier
            )
        }
    }
}

@Composable
fun StatusDot(
    status: SlotStatus,
    modifier: Modifier = Modifier
) {
    val ac = MaterialTheme.academicColors
    val dotColor = when (status) {
        SlotStatus.REGISTERED -> ac.successDot
        SlotStatus.PENDING_CURRENT -> ac.pendingDot
        SlotStatus.UPCOMING -> ac.upcomingDot
    }
    Box(
        modifier = modifier
            .size(8.dp)
            .clip(CircleShape)
            .background(dotColor)
    )
}

@Composable
fun ClassDetailBody(
    slot: ScheduleSlot,
    week: WeekOption,
    status: SlotStatus,
    record: AttendanceRecord?,
    onTakeAttendance: () -> Unit,
    onViewStudents: () -> Unit,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val assignment = slot.assignment ?: return
    val period = slot.periodDefinition ?: academicData.periodByNumber(slot.periodNumber)
    val dayName = week.days.getOrNull(slot.dayIndex)?.fullName.orEmpty()
    val ac = MaterialTheme.academicColors

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(assignment.subject.accentColor)
                )
                Text(
                    text = assignment.subject.fullName,
                    style = MaterialTheme.typography.titleLarge,
                    color = ac.textPrimary
                )
            }
            AttendanceStatusBadge(status = status, record = record)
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
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                DetailInfoRow(Icons.Rounded.CalendarToday, "Día y período", "$dayName · ${period.label} hora")
                DetailInfoRow(Icons.Rounded.AccessTime, "Horario", "${period.startTime} – ${period.endTime}")
                DetailInfoRow(Icons.Rounded.MenuBook, "Curso", assignment.courseDisplayName)
                if (slot.shiftName.isNotBlank()) DetailInfoRow(Icons.Rounded.Schedule, "Jornada", slot.shiftName)
                if (slot.teacherName.isNotBlank()) DetailInfoRow(Icons.Rounded.Groups, "Docente", slot.teacherName)
                if (slot.suspended || slot.exceptionReason != null) {
                    Text(listOfNotNull(if (slot.suspended) "Clase suspendida" else "Horario especial", slot.exceptionReason)
                        .joinToString(" · "), style = MaterialTheme.typography.bodySmall)
                }
                if (!slot.ownClass) Text("Consulta de tutoría", style = MaterialTheme.typography.bodySmall)
                else if (!slot.suspended && slot.sessionId == null && slot.trimesterNumber != null) {
                    Text("Rectorado debe preparar la sesión de asistencia.", style = MaterialTheme.typography.bodySmall)
                }
            }
        }

        if (record != null) {
            Surface(
                color = ac.successBg,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, ac.successBorder)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CheckCircle,
                        contentDescription = null,
                        tint = ac.successText,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "Asistencia guardada: ${record.presentCount} presentes · ${record.absentCount} faltas (${record.savedAtLabel})",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = ac.successText
                    )
                }
            }
        }

        if (slot.ownClass && (slot.enabled || slot.sessionId != null || record != null)) Button(
            onClick = onTakeAttendance,
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .testTag("detail_take_attendance_button"),
            shape = RoundedCornerShape(14.dp),
            elevation = ButtonDefaults.buttonElevation(defaultElevation = 1.5.dp, pressedElevation = 0.dp)
        ) {
            Text(
                text = when {
                    !slot.enabled -> "Consultar asistencia"
                    status == SlotStatus.REGISTERED -> "Revisar asistencia"
                    else -> "Pasar asistencia"
                },
                style = MaterialTheme.typography.labelLarge,
                maxLines = 1
            )
        }

        if (slot.ownClass && academicData.studentsForCourse(assignment.courseId).isNotEmpty()) FilledTonalButton(
            onClick = onViewStudents,
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .testTag("detail_view_students_button"),
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.filledTonalButtonColors(
                containerColor = ac.moduleScheduleBg,
                contentColor = MaterialTheme.colorScheme.onPrimaryContainer
            )
        ) {
            Icon(
                imageVector = Icons.Rounded.Groups,
                contentDescription = null,
                modifier = Modifier.size(18.dp)
            )
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "Ver lista del curso",
                style = MaterialTheme.typography.labelLarge,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun DetailInfoRow(
    icon: ImageVector,
    label: String,
    value: String
) {
    val ac = MaterialTheme.academicColors
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.secondary,
            modifier = Modifier.size(18.dp)
        )
        Spacer(modifier = Modifier.width(10.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = ac.textSecondary,
            modifier = Modifier.width(104.dp)
        )
        Text(
            text = value,
            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
            color = ac.textPrimary,
            modifier = Modifier.weight(1f)
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ClassDetailSheet(
    slot: ScheduleSlot,
    week: WeekOption,
    status: SlotStatus,
    record: AttendanceRecord?,
    onTakeAttendance: () -> Unit,
    onViewStudents: () -> Unit,
    onDismiss: () -> Unit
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
                .padding(horizontal = 20.dp)
                .padding(bottom = 26.dp)
        ) {
            Text(
                text = "Detalle de la clase",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.academicColors.textSecondary
            )
            Spacer(modifier = Modifier.height(6.dp))
            HorizontalDivider(color = MaterialTheme.academicColors.subtleDivider)
            Spacer(modifier = Modifier.height(14.dp))
            ClassDetailBody(
                slot = slot,
                week = week,
                status = status,
                record = record,
                onTakeAttendance = onTakeAttendance,
                onViewStudents = onViewStudents
            )
        }
    }
}

@Composable
fun LegendDotLabel(
    color: Color,
    label: String,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .clip(CircleShape)
                .background(color)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.academicColors.textSecondary
        )
    }
}
