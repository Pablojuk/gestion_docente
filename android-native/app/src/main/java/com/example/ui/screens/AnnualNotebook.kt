package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.ui.components.InstitutionalDialog
import com.example.data.costaEquivalence
import com.example.data.remote.AnnualGrade
import com.example.data.remote.AnnualGradebook
import com.example.data.remote.AnnualStatus
import com.example.data.remote.validRemedial
import com.example.model.GradeCalculator
import com.example.ui.components.PrimaryActionButton
import com.example.ui.components.InstitutionalCard
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors

@Composable
internal fun AnnualNotebook(
    book: AnnualGradebook?, error: String?, saving: Boolean, onRefresh: () -> Unit,
    onSave: (String, String, (String?) -> Unit) -> Unit,
) {
    val horizontal = rememberScrollState()
    val ac = MaterialTheme.academicColors
    var editor by remember { mutableStateOf<AnnualGrade?>(null) }
    val titles = listOf("Primer trimestre", "Segundo trimestre", "Tercer trimestre", "Promedio anual",
        "Supletorio", "Nota definitiva") + (if (book?.qualitativeScale == true) listOf("Equivalencia") else emptyList()) + "Estado académico"
    val widths = listOf(105, 105, 105, 105, 138, 105) + (if (book?.qualitativeScale == true) listOf(130) else emptyList()) + 208
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp),
        modifier = Modifier.testTag("annual_grid")) {
        if (error != null) item { AttendanceNotice(error, isError = true) }
        if (error != null || book != null) item {
            OutlinedButton(onClick = onRefresh, enabled = !saving) { Text("Actualizar cierre") }
        }
        if (book == null && error == null) item {
            LinearProgressIndicator(Modifier.fillMaxWidth())
            Text("Consultando el cierre anual…", Modifier.padding(vertical = 8.dp))
        }
        if (book != null) {
            item {
                InstitutionalCard {
                    Text(book.status.label, style = MaterialTheme.typography.titleMedium)
                    val pending = book.grades.count { it.eligible && it.remedial == null && !it.absent }
                    SemanticBadge("Supletorios pendientes: $pending", ac.pendingBg, ac.pendingText, ac.pendingBorder)
                    if (book.status == AnnualStatus.DRAFT) Text("Rectorado debe abrir el registro para ingresar los supletorios.")
                    if (book.status == AnnualStatus.REMEDIAL && !book.editable) Text("Este período permite consultar el cierre.")
                    if (book.grades.isEmpty()) Text("No hay estudiantes activos en la nómina.")
                }
            }
            if (book.grades.isNotEmpty()) {
                item {
                    Surface(shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer) {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text("Estudiante", Modifier.width(132.dp).padding(8.dp), style = MaterialTheme.typography.titleSmall)
                        Row(Modifier.weight(1f).horizontalScroll(horizontal)) {
                            titles.forEachIndexed { index, title -> AnnualCell(widths[index]) {
                                Text(title, style = MaterialTheme.typography.titleSmall)
                            } }
                        }
                    }
                    }
                }
                items(book.grades, key = { it.id }) { row ->
                    Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface), verticalAlignment = Alignment.CenterVertically) {
                        Text(row.name, Modifier.width(132.dp).padding(8.dp), style = MaterialTheme.typography.bodySmall)
                        Row(Modifier.weight(1f).horizontalScroll(horizontal)) {
                            AnnualCell(widths[0]) { Text(annualScore(row.trimester1)) }
                            AnnualCell(widths[1]) { Text(annualScore(row.trimester2)) }
                            AnnualCell(widths[2]) { Text(annualScore(row.trimester3)) }
                            AnnualCell(widths[3]) {
                                Text(annualScore(row.average), style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.primary)
                            }
                            AnnualCell(widths[4]) {
                                val score = if (row.absent) "No rindió" else annualScore(row.remedial)
                                if (book.allowsRemedial && row.eligible) {
                                    OutlinedButton(onClick = { editor = row }, enabled = !saving) {
                                        Text(if (row.remedial == null && !row.absent) "Registrar" else score)
                                    }
                                } else Text(score)
                            }
                            AnnualCell(widths[5]) { Text(annualScore(row.final)) }
                            if (book.qualitativeScale) AnnualCell(widths[6]) { Text(row.final?.let(::costaEquivalence) ?: "—") }
                            AnnualCell(widths.last()) { Text(row.status(book.middleSchool)) }
                        }
                    }
                    HorizontalDivider()
                }
            }
        }
    }
    editor?.let { row ->
        var value by remember(row) { mutableStateOf(if (row.absent) "NR" else row.remedial?.let(::annualScore).orEmpty()) }
        var feedback by remember(row) { mutableStateOf<String?>(null) }
        InstitutionalDialog(
            onDismissRequest = { if (!saving) editor = null },
            title = { Text("Supletorio") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(row.name)
                    OutlinedTextField(value = if (value == "NR") "" else value,
                        onValueChange = { value = it }, enabled = !saving, singleLine = true,
                        label = { Text("Nota de 0 a 10") }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        isError = !validRemedial(value))
                    OutlinedButton(onClick = { value = if (value == "NR") "" else "NR" }, enabled = !saving) {
                        Text(if (value == "NR") "Quitar «No rindió»" else "Marcar «No rindió»")
                    }
                    if (value == "NR") Text("No rindió")
                    Text("El guardado requiere conexión.")
                    feedback?.let { AttendanceNotice(it, isError = true) }
                }
            },
            confirmButton = {
                PrimaryActionButton(enabled = !saving && validRemedial(value), onClick = {
                    onSave(row.id, value) { message -> if (message == null) editor = null else feedback = message }
                }) { Text(if (saving) "Guardando…" else "Guardar supletorio") }
            },
            dismissButton = { TextButton(onClick = { editor = null }, enabled = !saving) { Text("Cancelar") } },
        )
    }
}

@Composable
private fun AnnualCell(width: Int, content: @Composable () -> Unit) {
    Box(Modifier.width(width.dp).heightIn(min = 50.dp).padding(6.dp), contentAlignment = Alignment.CenterStart) {
        content()
    }
}

private fun annualScore(value: Int?) = GradeCalculator.formatScore(value?.div(100.0)).replace('.', ',')
