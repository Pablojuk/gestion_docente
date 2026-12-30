package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.EventBusy
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.PrimaryActionButton
import com.example.data.AgendaEvent
import com.example.data.LocalAcademicData
import com.example.data.agendaEvents
import com.example.ui.components.InstitutionalChipRow
import java.time.LocalDate
import com.example.model.AttendanceRecord
import com.example.model.ScheduleSlot
import com.example.model.ScheduleViewMode
import com.example.model.SlotStatus
import com.example.model.WeekOption
import com.example.ui.components.ShimmerBox
import com.example.ui.theme.academicColors

private data class AgendaScope(val key: String, val label: String)

@Composable
fun HorarioScreen(
    isExpandedTablet: Boolean,
    week: WeekOption,
    selectedDayIndex: Int,
    viewMode: ScheduleViewMode,
    isLoading: Boolean,
    savedAttendance: Map<String, AttendanceRecord>,
    selectedDetailSlot: ScheduleSlot?,
    onViewModeChange: (ScheduleViewMode) -> Unit,
    onSelectDay: (Int) -> Unit,
    onStepWeek: (Int) -> Unit,
    onGoToday: () -> Unit,
    onRefresh: () -> Unit,
    onOpenWorkloadSheet: () -> Unit,
    onSlotClick: (ScheduleSlot) -> Unit,
    onTakeAttendance: (ScheduleSlot) -> Unit,
    onViewStudents: (String) -> Unit,
    onOpenDayAbsence: (String?, String?) -> Unit,
    slotStatusProvider: (ScheduleSlot) -> SlotStatus,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val mySchedule = AgendaScope("", "Mi horario")
    val scopes = listOf(mySchedule) + academicData.attendanceGroups.filter { it.tutor }.map {
        AgendaScope(it.key, "Tutoría · ${it.label}")
    }
    var chosen by remember(academicData.periodId) { mutableStateOf("") }
    val selected = scopes.firstOrNull { it.key == chosen } ?: mySchedule
    val weekSlots = academicData.scheduleSlotsByWeek[week.id].orEmpty().filter {
        if (selected.key.isEmpty()) it.ownClass else it.tutorClass && it.assignment?.courseId == selected.key
    }
    val selectedSlot = selectedDetailSlot?.takeIf { it in weekSlots }
    val monday = LocalDate.parse(week.id)

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        // Controles superiores (Día/Semana, navegador semanal en 1 línea, Hoy, recarga, chip solo lectura)
        ScheduleControlsHeader(
            canGoBack = !isLoading && academicData.includesAcademicWeek(monday.minusWeeks(1)),
            canGoForward = !isLoading && academicData.includesAcademicWeek(monday.plusWeeks(1)),
            week = week,
            viewMode = viewMode,
            onViewModeChange = onViewModeChange,
            onStepWeek = onStepWeek,
            onGoToday = onGoToday,
            onRefresh = onRefresh,
            onOpenWorkloadSheet = onOpenWorkloadSheet
        )

        if (scopes.size > 1) InstitutionalChipRow(scopes, selected, { it.label }, { chosen = it.key },
            modifier = Modifier.padding(horizontal = 16.dp), keyPrefix = "schedule_scope")
        if (selected.key.isNotEmpty()) TextButton(onClick = { onOpenDayAbsence(selected.key, monday.plusDays(selectedDayIndex.toLong()).toString()) }, modifier = Modifier.padding(horizontal = 16.dp)) {
            Text("Ausencia por jornada")
        }
        if (isLoading) {
            ScheduleShimmerPlaceholder(isExpandedTablet = isExpandedTablet)
        } else if (week.isHolidayWeek) {
            HolidayEmptyState(
                week = week,
                onBackToMonday = onGoToday
            )
        } else if (isExpandedTablet) {
            // Vista adaptativa de 2 columnas en tablet horizontal
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Box(
                    modifier = Modifier
                        .weight(1.55f)
                        .fillMaxHeight()
                ) {
                    if (viewMode == ScheduleViewMode.DAY) {
                        DayScheduleContent(
                            week = week,
                            selectedDayIndex = selectedDayIndex,
                            weekSlots = weekSlots,
                            savedAttendance = savedAttendance,
                            onSelectDay = onSelectDay,
                            onSlotClick = onSlotClick,
                            onTakeAttendance = onTakeAttendance,
                            slotStatusProvider = slotStatusProvider
                        )
                    } else {
                        WeekGridContent(
                            week = week,
                            weekSlots = weekSlots,
                            isTabletFitWidth = true,
                            selectedSlotKey = selectedSlot?.sessionKey,
                            onSlotClick = onSlotClick,
                            slotStatusProvider = slotStatusProvider
                        )
                    }
                }

                // Panel fijo derecho: Detalle de la clase
                TabletDetailPane(
                    slot = selectedSlot,
                    week = week,
                    savedAttendance = savedAttendance,
                    slotStatusProvider = slotStatusProvider,
                    onTakeAttendance = onTakeAttendance,
                    onViewStudents = onViewStudents,
                    modifier = Modifier
                        .weight(0.9f)
                        .fillMaxHeight()
                )
            }
        } else {
            if (viewMode == ScheduleViewMode.DAY) {
                DayScheduleContent(
                    week = week,
                    selectedDayIndex = selectedDayIndex,
                    weekSlots = weekSlots,
                    savedAttendance = savedAttendance,
                    onSelectDay = onSelectDay,
                    onSlotClick = onSlotClick,
                    onTakeAttendance = onTakeAttendance,
                    slotStatusProvider = slotStatusProvider
                )
            } else {
                WeekGridContent(
                    week = week,
                    weekSlots = weekSlots,
                    isTabletFitWidth = false,
                    selectedSlotKey = selectedSlot?.sessionKey,
                    onSlotClick = onSlotClick,
                    slotStatusProvider = slotStatusProvider
                )
            }
        }
    }
}

@Composable
private fun ScheduleControlsHeader(
    canGoBack: Boolean,
    canGoForward: Boolean,
    week: WeekOption,
    viewMode: ScheduleViewMode,
    onViewModeChange: (ScheduleViewMode) -> Unit,
    onStepWeek: (Int) -> Unit,
    onGoToday: () -> Unit,
    onRefresh: () -> Unit,
    onOpenWorkloadSheet: () -> Unit
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Cápsula segmentada Día / Semana
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("schedule_view_segmented"),
                color = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, ac.cardBorder)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    ScheduleViewMode.entries.forEach { mode ->
                        val selected = viewMode == mode
                        Surface(
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onViewModeChange(mode) }
                                .testTag("segmented_${mode.name.lowercase()}"),
                            color = if (selected) MaterialTheme.colorScheme.primaryContainer else Color.Transparent,
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Text(
                                    text = mode.label,
                                    style = MaterialTheme.typography.labelLarge.copy(
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.SemiBold
                                    ),
                                    color = if (selected) MaterialTheme.colorScheme.onPrimaryContainer else ac.textSecondary,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }
            }

            // Navegador semanal en una sola línea + Hoy + recarga
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(
                    onClick = { onStepWeek(-1) },
                    enabled = canGoBack,
                    modifier = Modifier.testTag("week_prev_button")
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowLeft,
                        contentDescription = "Semana anterior",
                        tint = if (canGoBack) ac.textPrimary else ac.textTertiary
                    )
                }
                Text(
                    text = week.rangeLabel,
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold
                    ),
                    color = ac.textPrimary,
                    textAlign = TextAlign.Center,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                IconButton(
                    onClick = { onStepWeek(1) },
                    enabled = canGoForward,
                    modifier = Modifier.testTag("week_next_button")
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                        contentDescription = "Semana siguiente",
                        tint = if (canGoForward) ac.textPrimary else ac.textTertiary
                    )
                }
                OutlinedButton(
                    onClick = onGoToday,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.2.dp, ac.buttonOutlineBlue),
                    colors = ButtonDefaults.outlinedButtonColors(
                        containerColor = MaterialTheme.colorScheme.surface,
                        contentColor = MaterialTheme.colorScheme.primary
                    ),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                    modifier = Modifier
                        .heightIn(min = 48.dp)
                        .testTag("week_today_button")
                ) {
                    Text(
                        text = "Hoy",
                        style = MaterialTheme.typography.labelLarge,
                        maxLines = 1
                    )
                }
                IconButton(
                    onClick = onRefresh,
                    modifier = Modifier.testTag("schedule_refresh_button")
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = "Recargar vista del horario",
                        tint = ac.textSecondary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }

            // Chip de solo lectura del distributivo
            Box(
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .clip(RoundedCornerShape(50))
                    .clickable(onClick = onOpenWorkloadSheet)
                    .testTag("workload_readonly_chip"),
                contentAlignment = Alignment.CenterStart
            ) {
                Surface(
                    color = ac.moduleScheduleBg,
                    shape = RoundedCornerShape(50),
                    border = BorderStroke(1.dp, ac.infoChipBorder)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Schedule,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "${academicData.teacherProfile.shift} · ${academicData.teacherProfile.totalClassHours} h/sem",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                            color = MaterialTheme.colorScheme.primary,
                            maxLines = 1
                        )
                        Icon(
                            imageVector = Icons.Rounded.Info,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(15.dp)
                        )
                    }
                }
            }
        }
        HorizontalDivider(color = ac.barDivider)
    }
}

@Composable
private fun DayScheduleContent(
    week: WeekOption,
    selectedDayIndex: Int,
    weekSlots: List<ScheduleSlot>,
    savedAttendance: Map<String, AttendanceRecord>,
    onSelectDay: (Int) -> Unit,
    onSlotClick: (ScheduleSlot) -> Unit,
    onTakeAttendance: (ScheduleSlot) -> Unit,
    slotStatusProvider: (ScheduleSlot) -> SlotStatus
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val events = agendaEvents(weekSlots, selectedDayIndex)

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Tira de 5 días en 2 líneas
        item(key = "day_strip") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                week.days.forEach { day ->
                    val selected = day.dayIndex == selectedDayIndex
                    val hasPending = weekSlots.any {
                        it.dayIndex == day.dayIndex &&
                            it.assignment != null &&
                            slotStatusProvider(it) == SlotStatus.PENDING_CURRENT
                    }
                    val allRegistered = weekSlots
                        .filter { it.dayIndex == day.dayIndex && it.assignment != null }
                        .all { slotStatusProvider(it) == SlotStatus.REGISTERED }
                    val indicatorColor = when {
                        selected -> MaterialTheme.colorScheme.onPrimary
                        hasPending -> ac.pendingDot
                        allRegistered -> ac.successDot
                        else -> ac.upcomingDot
                    }

                    Surface(
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 62.dp)
                            .then(
                                if (selected) {
                                    Modifier.shadow(
                                        elevation = 2.5.dp,
                                        shape = RoundedCornerShape(14.dp),
                                        ambientColor = ac.shadowAmbient,
                                        spotColor = ac.shadowSpot
                                    )
                                } else {
                                    Modifier
                                }
                            )
                            .clip(RoundedCornerShape(14.dp))
                            .clickable { onSelectDay(day.dayIndex) }
                            .testTag("day_chip_${day.dayIndex}"),
                        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surface,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(
                            1.dp,
                            if (selected) MaterialTheme.colorScheme.primary else ac.cardBorder
                        )
                    ) {
                        Column(
                            modifier = Modifier.padding(vertical = 8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Text(
                                text = day.shortName,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    letterSpacing = 0.4.sp
                                ),
                                color = if (selected) MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.88f) else ac.textSecondary
                            )
                            Text(
                                text = day.dayNumber,
                                style = MaterialTheme.typography.titleMedium.copy(
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.SemiBold
                                ),
                                color = if (selected) MaterialTheme.colorScheme.onPrimary else ac.textPrimary
                            )
                            Box(
                                modifier = Modifier
                                    .size(6.dp)
                                    .clip(RoundedCornerShape(50))
                                    .background(indicatorColor)
                            )
                        }
                    }
                }
            }
        }

        if (events.isEmpty()) item { Text("No hay clases para este día.") }
        events.forEach { event ->
            item(key = event.key) {
                when (event) {
                    is AgendaEvent.Pause -> RecessBandCard(event)
                    is AgendaEvent.Class -> {
                        val slot = event.slot
                        DayClassCard(
                            slot = slot, period = slot.periodDefinition ?: academicData.periodByNumber(slot.periodNumber),
                            status = slotStatusProvider(slot), record = savedAttendance[slot.sessionKey],
                            onCardClick = { onSlotClick(slot) }, onTakeAttendanceClick = { onTakeAttendance(slot) },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun WeekGridContent(
    week: WeekOption,
    weekSlots: List<ScheduleSlot>,
    isTabletFitWidth: Boolean,
    selectedSlotKey: String?,
    onSlotClick: (ScheduleSlot) -> Unit,
    slotStatusProvider: (ScheduleSlot) -> SlotStatus
) {
    BoxWithConstraints(Modifier.fillMaxSize().padding(if (isTabletFitWidth) 0.dp else 12.dp)) {
        val dayWidth = ((maxWidth - 32.dp) / 5).coerceAtLeast(106.dp)
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                week.days.forEach { day ->
                    Column(Modifier.width(dayWidth), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Surface(color = MaterialTheme.colorScheme.secondaryContainer, shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()) {
                            Text("${day.shortName} ${day.dayNumber}", Modifier.padding(8.dp),
                                style = MaterialTheme.typography.titleSmall, textAlign = TextAlign.Center)
                        }
                        val events = agendaEvents(weekSlots, day.dayIndex)
                        if (events.isEmpty()) Text("Sin clases", Modifier.padding(6.dp), style = MaterialTheme.typography.labelSmall)
                        events.forEach { event ->
                            when (event) {
                                is AgendaEvent.Class -> MiniClassCell(event.slot, slotStatusProvider(event.slot),
                                    event.slot.sessionKey == selectedSlotKey, { onSlotClick(event.slot) },
                                    Modifier.fillMaxWidth().height(76.dp))
                                is AgendaEvent.Pause -> RecessBandCard(event, compact = true)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MiniClassCell(
    slot: ScheduleSlot,
    status: SlotStatus,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val assignment = slot.assignment ?: return
    val ac = MaterialTheme.academicColors
    val borderColor = when {
        isSelected || slot.isCurrentSession -> MaterialTheme.colorScheme.primary
        else -> ac.cardBorder
    }

    Surface(
        modifier = modifier
            .clip(RoundedCornerShape(11.dp))
            .clickable(onClick = onClick)
            .testTag("week_cell_${slot.dayIndex}_${slot.periodNumber}"),
        color = if (isSelected) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(11.dp),
        border = BorderStroke(if (isSelected || slot.isCurrentSession) 1.5.dp else 1.dp, borderColor)
    ) {
        Row(modifier = Modifier.fillMaxSize()) {
            Box(
                modifier = Modifier
                    .width(3.5.dp)
                    .fillMaxHeight()
                    .background(assignment.subject.accentColor)
            )
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 6.dp, vertical = 5.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = assignment.gridCode,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp
                        ),
                        color = assignment.subject.accentColor,
                        maxLines = 1
                    )
                    StatusDot(status = status)
                }
                Text(
                    text = assignment.courseShortCode,
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 10.sp
                    ),
                    color = ac.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = if (slot.suspended) "Suspendida" else slot.periodDefinition?.let {
                        "${it.startTime}–${it.endTime}"
                    }.orEmpty(),
                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.5.sp),
                    color = ac.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun TabletDetailPane(
    slot: ScheduleSlot?,
    week: WeekOption,
    savedAttendance: Map<String, AttendanceRecord>,
    slotStatusProvider: (ScheduleSlot) -> SlotStatus,
    onTakeAttendance: (ScheduleSlot) -> Unit,
    onViewStudents: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val ac = MaterialTheme.academicColors
    OutlinedCard(
        modifier = modifier.shadow(
            elevation = 2.dp,
            shape = RoundedCornerShape(18.dp),
            ambientColor = ac.shadowAmbient,
            spotColor = ac.shadowSpot
        ),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.outlinedCardColors(
            containerColor = MaterialTheme.colorScheme.surface
        ),
        border = BorderStroke(1.dp, ac.cardBorder),
        elevation = CardDefaults.outlinedCardElevation(defaultElevation = 0.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Detalle de la clase",
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = ac.textPrimary
            )
            if (slot == null || slot.assignment == null) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 36.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "Selecciona una clase de la cuadrícula para revisar sus datos y pasar asistencia.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = ac.textSecondary,
                        textAlign = TextAlign.Center
                    )
                }
            } else {
                ClassDetailBody(
                    slot = slot,
                    week = week,
                    status = slotStatusProvider(slot),
                    record = savedAttendance[slot.sessionKey],
                    onTakeAttendance = { onTakeAttendance(slot) },
                    onViewStudents = { onViewStudents(slot.assignment.courseId) }
                )
            }
        }
    }
}

@Composable
private fun ScheduleShimmerPlaceholder(isExpandedTablet: Boolean) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (!isExpandedTablet) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                repeat(5) {
                    ShimmerBox(
                        modifier = Modifier
                            .weight(1f)
                            .height(60.dp)
                    )
                }
            }
        }
        repeat(5) {
            ShimmerBox(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(if (it == 2) 44.dp else 88.dp)
            )
        }
    }
}

@Composable
private fun HolidayEmptyState(
    week: WeekOption,
    onBackToMonday: () -> Unit
) {
    val ac = MaterialTheme.academicColors
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        OutlinedCard(
            modifier = Modifier
                .widthIn(max = 420.dp)
                .shadow(
                    elevation = 2.dp,
                    shape = RoundedCornerShape(20.dp),
                    ambientColor = ac.shadowAmbient,
                    spotColor = ac.shadowSpot
                ),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.outlinedCardColors(
                containerColor = MaterialTheme.colorScheme.surface
            ),
            border = BorderStroke(1.dp, ac.cardBorder),
            elevation = CardDefaults.outlinedCardElevation(defaultElevation = 0.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(64.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(ac.docIconBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.EventBusy,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(32.dp)
                    )
                }
                Text(
                    text = week.holidayTitle.ifBlank { "Sin clases programadas" },
                    style = MaterialTheme.typography.titleLarge,
                    color = ac.textPrimary,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = week.holidayDescription,
                    style = MaterialTheme.typography.bodyMedium,
                    color = ac.textSecondary,
                    textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(4.dp))
                PrimaryActionButton(
                    onClick = onBackToMonday,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                        .testTag("holiday_back_to_monday_button"),
                    shape = RoundedCornerShape(14.dp),
                    elevation = ButtonDefaults.buttonElevation(defaultElevation = 1.5.dp, pressedElevation = 0.dp)
                ) {
                    Text("Volver al lunes", maxLines = 1)
                }
            }
        }
    }
}
