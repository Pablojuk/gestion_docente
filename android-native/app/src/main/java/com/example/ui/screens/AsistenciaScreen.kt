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
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DoneAll
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.ui.components.PrimaryActionButton
import com.example.data.todayInEcuador
import com.example.data.LocalAcademicData
import com.example.model.AttendanceApplicability
import com.example.model.AttendanceRecord
import com.example.model.AttendanceViewTab
import com.example.model.PrototypeAttendanceStatus
import com.example.model.ScheduleSlot
import com.example.model.Trimester
import com.example.model.WeekOption
import com.example.ui.components.InstitutionalChipRow
import com.example.ui.components.InstitutionalSearchField
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors

@Composable
fun AsistenciaScreen(
    slot: ScheduleSlot,
    week: WeekOption,
    dateClasses: List<ScheduleSlot>,
    openedFromSchedule: Boolean,
    viewTab: AttendanceViewTab,
    trimester: Trimester,
    searchQuery: String,
    draftStatuses: Map<String, PrototypeAttendanceStatus>,
    draftNotes: Map<String, String>,
    savedAttendance: Map<String, AttendanceRecord>,
    isAlreadyRegistered: Boolean,
    onBack: () -> Unit,
    onViewTabChange: (AttendanceViewTab) -> Unit,
    onSelectAssignment: (String) -> Unit,
    onSelectSlot: (ScheduleSlot) -> Unit,
    onSelectTrimester: (Trimester) -> Unit,
    onSearchChange: (String) -> Unit,
    onSetStudentStatus: (String, PrototypeAttendanceStatus) -> Unit,
    onSetStudentNote: (String, String) -> Unit,
    onMarkAllPresent: () -> Unit,
    onSaveAttendance: () -> Unit,
    hasPendingSave: Boolean,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val assignment = slot.assignment ?: return
    val period = slot.periodDefinition ?: academicData.periodByNumber(slot.periodNumber)
    val dayHeader = week.days.getOrNull(slot.dayIndex)
    val allStudents = remember(academicData, slot) { academicData.studentsForSlot(slot) }
    val canEdit = slot.enabled && !hasPendingSave
    val isFutureClass = slot.date > todayInEcuador().toString()
    val ac = MaterialTheme.academicColors

    var noteEditingStudent by remember { mutableStateOf<Pair<String, String>?>(null) }

    val filteredStudents = remember(allStudents, searchQuery) {
        if (searchQuery.isBlank()) allStudents
        else allStudents.filter { it.fullName.contains(searchQuery.trim(), ignoreCase = true) }
    }

    val presentCount = allStudents.count {
        draftStatuses[it.id] == PrototypeAttendanceStatus.PRESENT
    }
    val lateCount = allStudents.count {
        draftStatuses[it.id] == PrototypeAttendanceStatus.LATE
    }
    val fiCount = allStudents.count {
        draftStatuses[it.id] == PrototypeAttendanceStatus.UNJUSTIFIED_ABSENT
    }
    val fjCount = allStudents.count {
        draftStatuses[it.id] == PrototypeAttendanceStatus.JUSTIFIED_ABSENT
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Tabs superiores: Registro | Mensual | Trimestral
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(MaterialTheme.colorScheme.surface)
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (!openedFromSchedule && viewTab == AttendanceViewTab.REGISTER && dateClasses.size > 1) {
                InstitutionalChipRow(
                    items = dateClasses,
                    selectedItem = slot,
                    labelProvider = { "${it.periodDefinition?.startTime.orEmpty()} · ${it.assignment?.courseShortCode.orEmpty()} · ${it.assignment?.gridCode.orEmpty()}" },
                    onSelect = onSelectSlot,
                    keyPrefix = "attendance_date",
                )
            }
            if (viewTab == AttendanceViewTab.REGISTER) {
                val notice = when {
                    hasPendingSave -> "Hay un guardado pendiente para esta clase. Consulta Sincronización."
                    isFutureClass -> "Fecha futura. El registro todavía no está habilitado."
                    !slot.enabled -> slot.attendanceBlockReason ?: "Clase disponible para consulta."
                    allStudents.none { it.enrolled } -> "No hay matrículas vigentes con permiso de edición para esta clase."
                    else -> null
                }
                notice?.let { AttendanceNotice(it) }
            }
            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                AttendanceViewTab.entries.forEachIndexed { idx, tab ->
                    SegmentedButton(
                        selected = viewTab == tab,
                        onClick = { onViewTabChange(tab) },
                        shape = SegmentedButtonDefaults.itemShape(idx, AttendanceViewTab.entries.size),
                        colors = SegmentedButtonDefaults.colors(
                            activeContainerColor = MaterialTheme.colorScheme.primaryContainer,
                            activeContentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                            inactiveContainerColor = MaterialTheme.colorScheme.surface,
                            inactiveContentColor = ac.textSecondary,
                            activeBorderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.45f),
                            inactiveBorderColor = ac.cardBorder
                        ),
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("attendance_tab_${tab.name.lowercase()}")
                    ) {
                        Text(tab.label, style = MaterialTheme.typography.labelLarge, maxLines = 1)
                    }
                }
            }

            if (viewTab != AttendanceViewTab.REGISTER) {
                InstitutionalChipRow(
                    items = academicData.assignments,
                    selectedItem = assignment,
                    labelProvider = { "${it.courseShortCode} · ${it.gridCode}" },
                    onSelect = { onSelectAssignment(it.id) },
                    keyPrefix = "att_assign"
                )
                InstitutionalChipRow(
                    items = Trimester.entries,
                    selectedItem = trimester,
                    labelProvider = { it.fullLabel },
                    onSelect = onSelectTrimester,
                    keyPrefix = "att_tri"
                )
            }
        }
        HorizontalDivider(color = ac.barDivider)

        when (viewTab) {
            AttendanceViewTab.MONTHLY -> {
                AttendanceMonthlyMatrixView(
                    slot = slot,
                    trimester = trimester,
                    savedAttendance = savedAttendance,
                    modifier = Modifier.weight(1f)
                )
            }
            AttendanceViewTab.TRIMESTER -> {
                AttendanceTrimesterSummaryView(
                    slot = slot,
                    trimester = trimester,
                    savedAttendance = savedAttendance,
                    modifier = Modifier.weight(1f)
                )
            }
            AttendanceViewTab.REGISTER -> {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    contentAlignment = Alignment.TopCenter
                ) {
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxSize()
                            .widthIn(max = 840.dp)
                            .testTag("attendance_roster"),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        // Encabezado contextual
                        item(key = "attendance_header") {
                            Surface(
                                modifier = Modifier.shadow(
                                    elevation = 2.dp,
                                    shape = RoundedCornerShape(18.dp),
                                    ambientColor = ac.shadowAmbient,
                                    spotColor = ac.shadowSpot
                                ),
                                color = MaterialTheme.colorScheme.surface,
                                shape = RoundedCornerShape(18.dp),
                                border = BorderStroke(1.dp, ac.cardBorder)
                            ) {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(14.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        OutlinedButton(
                                            onClick = onBack,
                                            shape = RoundedCornerShape(14.dp),
                                            border = BorderStroke(1.2.dp, ac.buttonOutlineBlue),
                                            colors = ButtonDefaults.outlinedButtonColors(
                                                containerColor = MaterialTheme.colorScheme.surface,
                                                contentColor = MaterialTheme.colorScheme.primary
                                            ),
                                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                                            modifier = Modifier
                                                .heightIn(min = 48.dp)
                                                .testTag("attendance_back_button")
                                        ) {
                                            Icon(
                                                imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                                                contentDescription = null,
                                                modifier = Modifier.size(18.dp)
                                            )
                                            Spacer(modifier = Modifier.width(6.dp))
                                            Text("Volver", style = MaterialTheme.typography.labelLarge, maxLines = 1)
                                        }
                                        SemanticBadge(
                                            text = "${dayHeader?.shortName ?: "LUN"} ${dayHeader?.dayNumber ?: ""} · ${period.label} hora",
                                            backgroundColor = MaterialTheme.colorScheme.primaryContainer,
                                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                            borderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.2f)
                                        )
                                    }

                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Box(
                                            modifier = Modifier
                                                .width(4.dp)
                                                .height(42.dp)
                                                .clip(RoundedCornerShape(50))
                                                .background(assignment.subject.accentColor)
                                        )
                                        Spacer(modifier = Modifier.width(10.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = assignment.subject.fullName,
                                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                                color = ac.textPrimary
                                            )
                                            Text(
                                                text = "${assignment.courseDisplayName} · ${assignment.room} · ${period.startTime} – ${period.endTime}",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = ac.textSecondary
                                            )
                                        }
                                        SemanticBadge(
                                            text = if (isAlreadyRegistered) "Guardada" else "Sin guardar",
                                            backgroundColor = if (isAlreadyRegistered) ac.successBg else ac.pendingBg,
                                            contentColor = if (isAlreadyRegistered) ac.successText else ac.pendingText,
                                            borderColor = if (isAlreadyRegistered) ac.successBorder else ac.pendingBorder
                                        )
                                    }
                                }
                            }
                        }

                        // Aviso azul pastel
                        if (!isFutureClass) item(key = "attendance_notice") {
                            Surface(
                                color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.72f),
                                shape = RoundedCornerShape(12.dp),
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.2f))
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.Top
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Info,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Text(
                                        text = "Todos inician como Presente (P). Cambia a Atraso (AT), Falta injustificada (FI) o Falta justificada (FJ) según corresponda. Solo se confirma al pulsar Guardar asistencia.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onPrimaryContainer
                                    )
                                }
                            }
                        }

                        // 5 contadores dinámicos (Total, P, AT, FI, FJ) + Todos presentes + Buscador
                        item(key = "attendance_counters") {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    CounterBox("Total", "${allStudents.size}", MaterialTheme.colorScheme.surface, ac.textPrimary, ac.cardBorder, Modifier.weight(1f))
                                    CounterBox("P", "$presentCount", ac.successBg, ac.successText, ac.successBorder, Modifier.weight(1f))
                                    CounterBox("AT", "$lateCount", ac.pendingBg, ac.pendingText, ac.pendingBorder, Modifier.weight(1f))
                                    CounterBox("FI", "$fiCount", ac.conflictBg, ac.conflictText, ac.conflictBorder, Modifier.weight(1f))
                                    CounterBox("FJ", "$fjCount", MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.onSecondaryContainer, ac.cardBorder, Modifier.weight(1f))
                                }

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    InstitutionalSearchField(
                                        query = searchQuery,
                                        onQueryChange = onSearchChange,
                                        placeholder = "Buscar estudiante…",
                                        modifier = Modifier.weight(1f),
                                        testTag = "attendance_search_field"
                                    )
                                    OutlinedButton(
                                        onClick = onMarkAllPresent,
                                        enabled = canEdit && allStudents.any { it.enrolled },
                                        shape = RoundedCornerShape(14.dp),
                                        border = BorderStroke(1.2.dp, ac.successBorder),
                                        colors = ButtonDefaults.outlinedButtonColors(
                                            containerColor = ac.successBg.copy(alpha = 0.7f),
                                            contentColor = ac.successText
                                        ),
                                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                        modifier = Modifier
                                            .heightIn(min = 48.dp)
                                            .testTag("mark_all_present_button")
                                    ) {
                                        Icon(Icons.Rounded.DoneAll, contentDescription = null, modifier = Modifier.size(18.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("Todos P", style = MaterialTheme.typography.labelMedium, maxLines = 1)
                                    }
                                }
                            }
                        }

                        itemsIndexed(
                            items = filteredStudents,
                            key = { _, student -> student.id }
                        ) { _, student ->
                            val originalIndex = allStudents.indexOfFirst { it.id == student.id }
                            val editable = canEdit && student.enrolled
                            val status = draftStatuses[student.id] ?: PrototypeAttendanceStatus.PRESENT.takeIf { editable }
                            val note = draftNotes[student.id].orEmpty()
                            val rowBg = when (status) {
                                PrototypeAttendanceStatus.UNJUSTIFIED_ABSENT -> ac.absentRowTint
                                PrototypeAttendanceStatus.LATE -> ac.pendingBg.copy(alpha = 0.3f)
                                PrototypeAttendanceStatus.JUSTIFIED_ABSENT -> MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.38f)
                                else -> MaterialTheme.colorScheme.surface
                            }
                            val rowBorder = when (status) {
                                PrototypeAttendanceStatus.UNJUSTIFIED_ABSENT -> ac.conflictBorder
                                PrototypeAttendanceStatus.LATE -> ac.pendingBorder
                                else -> ac.cardBorder
                            }

                            Surface(
                                color = rowBg,
                                shape = RoundedCornerShape(16.dp),
                                border = BorderStroke(1.dp, rowBorder)
                            ) {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp, vertical = 10.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(28.dp)
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(MaterialTheme.colorScheme.secondaryContainer),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                text = (originalIndex + 1).toString().padStart(2, '0'),
                                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                                color = MaterialTheme.colorScheme.onSecondaryContainer
                                            )
                                        }
                                        Spacer(modifier = Modifier.width(10.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = student.fullName,
                                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                                color = ac.textPrimary,
                                                maxLines = 2,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                            if (!editable) {
                                                val reason = when (student.attendanceApplicability) {
                                                    AttendanceApplicability.UNVERIFIED -> "Sin fecha verificada"
                                                    AttendanceApplicability.OUTSIDE -> "Fuera de vigencia"
                                                    else -> "Solo consulta"
                                                }
                                                Text(reason, style = MaterialTheme.typography.labelSmall, color = ac.textSecondary)
                                            }
                                            if (note.isNotBlank()) {
                                                Text(
                                                    text = "Obs.: $note",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = MaterialTheme.colorScheme.primary,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }
                                        Surface(
                                            modifier = Modifier
                                                .heightIn(min = 48.dp)
                                                .clip(RoundedCornerShape(10.dp))
                                                .clickable(enabled = editable) { noteEditingStudent = student.id to student.fullName },
                                            color = Color.Transparent
                                        ) {
                                            Box(
                                                modifier = Modifier.padding(horizontal = 8.dp),
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Icon(
                                                    imageVector = Icons.Rounded.EditNote,
                                                    contentDescription = "Agregar observación",
                                                    tint = if (note.isNotBlank()) MaterialTheme.colorScheme.primary else ac.textTertiary,
                                                    modifier = Modifier.size(22.dp)
                                                )
                                            }
                                        }
                                    }

                                    // 4 botones táctiles (>= 48 dp): P, AT, FI, FJ
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        PrototypeAttendanceStatus.entries.forEach { option ->
                                            val isSelected = option == status
                                            val (bg, fg, border) = when (option) {
                                                PrototypeAttendanceStatus.PRESENT -> Triple(ac.successBg, ac.successText, ac.successBorder)
                                                PrototypeAttendanceStatus.LATE -> Triple(ac.pendingBg, ac.pendingText, ac.pendingBorder)
                                                PrototypeAttendanceStatus.UNJUSTIFIED_ABSENT -> Triple(ac.conflictBg, ac.conflictText, ac.conflictBorder)
                                                PrototypeAttendanceStatus.JUSTIFIED_ABSENT -> Triple(
                                                    MaterialTheme.colorScheme.secondaryContainer,
                                                    MaterialTheme.colorScheme.onSecondaryContainer,
                                                    MaterialTheme.colorScheme.primary.copy(alpha = 0.25f)
                                                )
                                            }
                                            Surface(
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .heightIn(min = 48.dp)
                                                    .clip(RoundedCornerShape(10.dp))
                                                    .testTag("attendance_mark_${student.id}_${option.code}")
                                                    .clickable(enabled = editable) { onSetStudentStatus(student.id, option) },
                                                color = if (isSelected) bg else MaterialTheme.colorScheme.surfaceContainerHigh,
                                                shape = RoundedCornerShape(10.dp),
                                                border = BorderStroke(
                                                    width = if (isSelected) 1.5.dp else 1.dp,
                                                    color = if (isSelected) border else ac.subtleDivider
                                                )
                                            ) {
                                                Column(
                                                    modifier = Modifier.padding(vertical = 6.dp),
                                                    horizontalAlignment = Alignment.CenterHorizontally,
                                                    verticalArrangement = Arrangement.Center
                                                ) {
                                                    Text(
                                                        text = option.code,
                                                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                                        color = if (isSelected) fg else MaterialTheme.colorScheme.onSurface
                                                    )
                                                    Text(
                                                        text = option.shortLabel,
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = if (isSelected) fg else MaterialTheme.colorScheme.onSurfaceVariant,
                                                        maxLines = 1
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Barra inferior fija Guardar asistencia
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = MaterialTheme.colorScheme.surface,
                    tonalElevation = 0.dp
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .windowInsetsPadding(WindowInsets.navigationBars)
                    ) {
                        HorizontalDivider(color = ac.barDivider)
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .widthIn(max = 840.dp)
                                .align(Alignment.CenterHorizontally)
                                .padding(horizontal = 16.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = "Resumen del borrador",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = ac.textSecondary
                                )
                                Text(
                                    text = "$presentCount P · $lateCount AT · $fiCount FI · $fjCount FJ",
                                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                    color = ac.textPrimary
                                )
                            }
                            PrimaryActionButton(
                                onClick = onSaveAttendance,
                                enabled = canEdit && draftStatuses.isNotEmpty(),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 50.dp)
                                    .testTag("save_attendance_button"),
                                shape = RoundedCornerShape(14.dp),
                                elevation = ButtonDefaults.buttonElevation(defaultElevation = 1.5.dp, pressedElevation = 0.dp)
                            ) {
                                Icon(Icons.Rounded.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Guardar asistencia", style = MaterialTheme.typography.labelLarge, maxLines = 1)
                            }
                        }
                    }
                }
            }
        }
    }

    noteEditingStudent?.let { (studentId, fullName) ->
        var text by remember(studentId) { mutableStateOf(draftNotes[studentId].orEmpty()) }
        AlertDialog(
            onDismissRequest = { noteEditingStudent = null },
            title = { Text("Observación de asistencia", style = MaterialTheme.typography.titleMedium) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(fullName, style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
                    OutlinedTextField(
                        value = text,
                        onValueChange = { text = it },
                        label = { Text("Nota breve (opcional)") },
                        maxLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                PrimaryActionButton(onClick = {
                    onSetStudentNote(studentId, text)
                    noteEditingStudent = null
                }) {
                    Text("Aplicar")
                }
            },
            dismissButton = {
                TextButton(onClick = { noteEditingStudent = null }) {
                    Text("Cancelar")
                }
            }
        )
    }
}

@Composable
private fun CounterBox(
    label: String,
    value: String,
    bgColor: Color,
    textColor: Color,
    borderColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        color = bgColor,
        shape = RoundedCornerShape(11.dp),
        border = BorderStroke(1.dp, borderColor)
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 4.dp, vertical = 7.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = value,
                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                color = textColor
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = textColor.copy(alpha = 0.9f),
                maxLines = 1
            )
        }
    }
}
