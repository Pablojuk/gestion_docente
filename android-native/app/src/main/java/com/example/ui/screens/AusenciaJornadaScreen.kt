package com.example.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.ui.components.InstitutionalDialog
import com.example.ui.components.PrimaryActionButton
import com.example.ui.components.InstitutionalCard
import com.example.ui.components.InstitutionalField
import com.example.auth.AccessDenied
import com.example.data.AcademicData
import com.example.data.AttendanceGroup
import com.example.data.DayAbsenceDetails
import com.example.data.DayAbsenceEvent
import com.example.data.DayAbsencePreview
import com.example.data.DayAbsenceSelection
import com.example.data.DayAttendanceMark
import com.example.data.ecuador
import com.example.data.remote.SupabaseFailure
import com.example.model.PrototypeAttendanceStatus
import com.example.model.Student
import com.example.ui.components.InstitutionalChipRow
import java.io.IOException
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
internal fun AusenciaJornadaScreen(
    data: AcademicData,
    initialGroup: String?,
    date: LocalDate,
    loadRoster: suspend (AttendanceGroup, LocalDate) -> List<Student>,
    loadDetails: suspend (DayAbsenceSelection) -> DayAbsenceDetails,
    confirm: suspend (DayAbsencePreview, DayAttendanceMark, Boolean) -> Int,
    reverse: suspend (DayAbsenceSelection, DayAbsenceEvent) -> Int,
    onBusyChange: (Boolean) -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    val groups = data.attendanceGroups
    val notice = data.attendanceDateNotice(date, forJourney = true)
        ?: if (groups.isEmpty()) "No hay grupos asignados para consultar la jornada." else null
    if (notice != null) {
        Column(Modifier.padding(16.dp)) { AttendanceNotice(notice) }
        return
    }

    var groupKey by remember(data.periodId) { mutableStateOf(initialGroup ?: groups.first().key) }
    val group = groups.firstOrNull { it.key == groupKey } ?: groups.first()
    var roster by remember { mutableStateOf<List<Student>>(emptyList()) }
    var studentId by remember { mutableStateOf<String?>(null) }
    var selectedStatus by remember { mutableStateOf(PrototypeAttendanceStatus.UNJUSTIFIED_ABSENT) }
    var note by remember { mutableStateOf("") }
    var details by remember { mutableStateOf<DayAbsenceDetails?>(null) }
    var acknowledgesReplacement by remember { mutableStateOf(false) }
    var pendingReverse by remember { mutableStateOf<DayAbsenceEvent?>(null) }
    var message by remember { mutableStateOf<String?>(null) }
    var messageIsError by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var loadingRoster by remember { mutableStateOf(false) }
    var rosterAttempt by remember { mutableStateOf(0) }
    var chooseStudent by remember { mutableStateOf(false) }
    val mark = DayAttendanceMark(selectedStatus.code, note.trim())
    val selection = if (roster.any { it.id == studentId })
        DayAbsenceSelection(group, checkNotNull(studentId), date) else null
    val preview = details?.preview?.takeIf { it.selection == selection }
    val replacements = preview?.replacements(mark) ?: 0

    LaunchedEffect(group, date, rosterAttempt) {
        roster = emptyList()
        studentId = null
        loadingRoster = true
        try {
            roster = loadRoster(group, date)
            studentId = roster.singleOrNull()?.id
        } catch (failure: CancellationException) {
            throw failure
        } catch (failure: Exception) {
            messageIsError = true
            message = jornadaMessage(failure)
        } finally {
            loadingRoster = false
        }
    }

    fun clearPreview() {
        roster = emptyList()
        studentId = null
        details = null
        acknowledgesReplacement = false
        message = null
    }

    fun operate(change: (suspend () -> Pair<Int, String>)? = null) {
        if (selection == null || busy) return
        busy = true
        onBusyChange(true)
        message = null
        messageIsError = false
        scope.launch {
            var committed: Pair<Int, String>? = null
            try {
                committed = change?.invoke()
                details = loadDetails(selection)
                acknowledgesReplacement = false
                message = committed?.let { (count, verb) ->
                    if (count == 0) "Las marcas ya estaban actualizadas." else "$verb en $count sesiones."
                }
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: Exception) {
                messageIsError = true
                details = null
                acknowledgesReplacement = false
                message = if (committed != null) "Cambio confirmado. Vuelve a consultar el historial."
                    else jornadaMessage(failure, change != null)
            } finally {
                busy = false
                onBusyChange(false)
            }
        }
    }

    LazyColumn(Modifier.fillMaxSize().testTag("absence_form"), contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            AttendanceNotice("Afecta a las sesiones de clase existentes y habilitadas. Este registro requiere conexión.")
        }
        item {
            InstitutionalChipRow(groups, group, { it.label }, {
                if (!busy && it.key != groupKey) {
                    clearPreview()
                    groupKey = it.key
                }
            }, keyPrefix = "absence_group")
        }
        item {
            InstitutionalField(
                label = "Estudiante",
                value = roster.firstOrNull { it.id == studentId }?.fullName ?: "Seleccionar estudiante",
                onClick = if (!busy && !loadingRoster && roster.isNotEmpty()) ({ chooseStudent = true }) else null,
            )
            if (roster.isEmpty()) {
                if (loadingRoster) Text("Consultando matrículas…")
                else {
                    Text("No hay matrículas disponibles para esta selección.")
                    TextButton(enabled = !busy, onClick = { message = null; rosterAttempt++ }) { Text("Actualizar nómina") }
                }
            }
        }
        item {
            val options = listOf(PrototypeAttendanceStatus.UNJUSTIFIED_ABSENT, PrototypeAttendanceStatus.JUSTIFIED_ABSENT)
            InstitutionalChipRow(options, selectedStatus, { it.label }, {
                if (!busy) { selectedStatus = it; acknowledgesReplacement = false }
            }, keyPrefix = "absence_status")
            OutlinedTextField(note, {
                if (it.codePointCount(0, it.length) <= 160) { note = it; acknowledgesReplacement = false }
            }, enabled = !busy, label = { Text("Justificación u observación") }, modifier = Modifier.fillMaxWidth())
        }
        item {
            PrimaryActionButton(enabled = selection != null && !busy, onClick = { operate() }) { Text("Ver sesiones afectadas") }
            if (busy) Text("Consultando el servidor…")
            message?.let { AttendanceNotice(it, isError = messageIsError) }
        }
        if (preview != null) {
            item {
                Text("${preview.sessions.size} sesiones · ${preview.scope}", style = MaterialTheme.typography.titleMedium)
                if (preview.sessions.isEmpty()) Text("No hay sesiones habilitadas con asistencia creada para esta fecha.")
                else if (preview.scope == "Docente") Text("Solo se incluyen sesiones de tus asignaturas.")
                else Text("Se incluyen sesiones del grupo de tutoría.")
            }
            items(preview.sessions, key = { it.id }) { session ->
                InstitutionalCard {
                    Text("${session.ordinal}.ª hora · ${session.subject}", style = MaterialTheme.typography.titleSmall)
                    Text(session.previous?.let { listOf(it.label, it.note).filter(String::isNotBlank).joinToString(" · ") }
                        ?: "Sin marca registrada", style = MaterialTheme.typography.bodySmall)
                }
            }
            item {
                if (replacements > 0) Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(acknowledgesReplacement, { acknowledgesReplacement = it },
                        modifier = Modifier.testTag("absence_replace"), enabled = !busy)
                    Text("Confirmo el reemplazo de $replacements marcas existentes.")
                }
                PrimaryActionButton(enabled = !busy && preview.changes(mark) && (replacements == 0 || acknowledgesReplacement),
                    onClick = { operate { confirm(preview, mark, acknowledgesReplacement) to "Ausencia registrada" } }) {
                    Text("Confirmar ausencia")
                }
            }
            val history = details?.history.orEmpty()
            if (history.isNotEmpty()) item { Text("Historial de la jornada", style = MaterialTheme.typography.titleMedium) }
            items(history, key = { "history:${it.id}" }) { entry ->
                InstitutionalCard {
                    Text("${jornadaDate(entry.registered)} · ${entry.role} · ${entry.sessions} sesiones")
                    if (entry.reverted) Text("Revertido")
                    else TextButton(enabled = !busy, onClick = { pendingReverse = entry }) { Text("Revertir") }
                }
            }
        }
    }

    if (chooseStudent) {
        JornadaStudentDialog(roster, onDismiss = { chooseStudent = false }) {
            studentId = it.id
            details = null
            message = null
            acknowledgesReplacement = false
            chooseStudent = false
        }
    }
    pendingReverse?.let { event ->
        InstitutionalDialog(onDismissRequest = { pendingReverse = null }, title = { Text("Revertir ausencia") },
            text = { Text("Restaurar las marcas anteriores en ${event.sessions} sesiones.") },
            dismissButton = { TextButton(onClick = { pendingReverse = null }) { Text("Cancelar") } },
            confirmButton = { TextButton(onClick = {
                pendingReverse = null
                if (selection != null) operate { reverse(selection, event) to "Reversión aplicada" }
            }) { Text("Confirmar reversión") } })
    }
}

@Composable
private fun JornadaStudentDialog(students: List<Student>, onDismiss: () -> Unit, onSelect: (Student) -> Unit) {
    var query by remember { mutableStateOf("") }
    InstitutionalDialog(onDismissRequest = onDismiss, title = { Text("Estudiantes") },
        text = {
            Column {
                OutlinedTextField(query, { query = it }, label = { Text("Buscar estudiante") }, singleLine = true)
                LazyColumn(Modifier.weight(1f, fill = false)) {
                    items(students.filter { it.fullName.contains(query.trim(), ignoreCase = true) }, key = Student::id) {
                        TextButton(onClick = { onSelect(it) }) { Text(it.fullName) }
                    }
                }
            }
        }, confirmButton = { TextButton(onClick = onDismiss) { Text("Cerrar") } })
}

private fun jornadaDate(value: String) = runCatching {
    OffsetDateTime.parse(value).atZoneSameInstant(ecuador)
        .format(DateTimeFormatter.ofPattern("d MMM yyyy · HH:mm", Locale.forLanguageTag("es-EC")))
}.getOrDefault(value)

private fun jornadaMessage(failure: Exception, mutation: Boolean = false) = when (failure) {
    is AccessDenied -> failure.message.orEmpty()
    is SupabaseFailure -> when {
        failure.code in setOf("40001", "PT409") || failure.status == 409 ->
            "Las sesiones cambiaron. Consulta de nuevo la vista previa y el historial."
        failure.status == 401 || failure.status == 403 -> "Tu sesión no tiene permiso para esta jornada."
        failure.code == "22023" -> "Revisa la fecha, la vigencia de matrícula y la confirmación de las marcas."
        mutation -> "No se pudo confirmar la operación. Consulta el historial antes de volver a registrar."
        else -> "No se pudo consultar la jornada."
    }
    is IOException -> if (mutation) "Se perdió la conexión. Consulta el historial antes de volver a registrar."
        else "Conéctate a Internet para consultar la jornada."
    else -> "No se pudo comprobar la jornada. Vuelve a consultar el historial."
}
