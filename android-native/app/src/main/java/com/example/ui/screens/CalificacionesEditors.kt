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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Backspace
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.ui.components.AcademicSheetShape
import com.example.ui.components.InstitutionalDialog
import com.example.ui.components.PrimaryActionButton
import com.example.model.AssessmentCategory
import com.example.model.GradeCalculator
import com.example.model.GradeColumn
import com.example.model.GradebookProfileType
import com.example.model.QualitativeEntry
import com.example.model.Student
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors

@Composable
fun GradeCellEditorDialog(
    studentName: String,
    column: GradeColumn,
    currentValue: Double?,
    onSave: (Double?) -> Unit,
    onSaveAndNext: (Double?) -> Unit,
    onDismiss: () -> Unit
) {
    val ac = MaterialTheme.academicColors
    var inputText by remember(studentName, column.id) {
        mutableStateOf(currentValue?.let { GradeCalculator.formatScore(it) } ?: "")
    }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    fun parseValue(): Double? {
        val clean = inputText.trim().replace(',', '.')
        if (clean.isEmpty()) return null
        val parsed = clean.toDoubleOrNull()
        if (parsed == null || parsed < 0.0 || parsed > 10.0) {
            errorMessage = "Ingresa un número entre 0,00 y 10,00 (o deja vacío)."
            return Double.NaN
        }
        errorMessage = null
        return kotlin.math.round(parsed * 100.0) / 100.0
    }

    InstitutionalDialog(
        onDismissRequest = onDismiss,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(column.title, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold))
                Text(studentName, style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = inputText,
                    onValueChange = {
                        inputText = it
                        errorMessage = null
                    },
                    label = { Text("Calificación (0,00 – 10,00)") },
                    placeholder = { Text("Vacío = sin nota") },
                    singleLine = true,
                    isError = errorMessage != null,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    modifier = Modifier.fillMaxWidth()
                )
                if (errorMessage != null) {
                    Text(
                        text = errorMessage!!,
                        style = MaterialTheme.typography.labelSmall,
                        color = ac.conflictText
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = { inputText = "0.00"; errorMessage = null },
                        modifier = Modifier.weight(1f).heightIn(min = 48.dp),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("Poner 0,00", style = MaterialTheme.typography.labelMedium)
                    }
                    OutlinedButton(
                        onClick = { inputText = ""; errorMessage = null },
                        modifier = Modifier.weight(1f).heightIn(min = 48.dp),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Icon(Icons.Rounded.Backspace, contentDescription = null, modifier = Modifier.size(15.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Limpiar", style = MaterialTheme.typography.labelMedium)
                    }
                }
                Text(
                    text = "Nota: 0,00 se contabiliza como cero; dejar vacío equivale a celda pendiente.",
                    style = MaterialTheme.typography.labelSmall,
                    color = ac.textTertiary
                )
            }
        },
        confirmButton = {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedButton(
                    onClick = {
                        val parsed = parseValue()
                        if (parsed != null && parsed.isNaN()) return@OutlinedButton
                        onSave(parsed)
                    },
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text("Aplicar")
                }
                PrimaryActionButton(
                    onClick = {
                        val parsed = parseValue()
                        if (parsed != null && parsed.isNaN()) return@PrimaryActionButton
                        onSaveAndNext(parsed)
                    },
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text("Siguiente")
                    Spacer(modifier = Modifier.width(4.dp))
                    Icon(Icons.Rounded.ArrowForward, contentDescription = null, modifier = Modifier.size(15.dp))
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ManageColumnsSheet(
    columns: List<GradeColumn>,
    onAddColumn: (String, AssessmentCategory) -> Unit,
    onRenameColumn: (String, String) -> Unit,
    onDismiss: () -> Unit
) {
    val ac = MaterialTheme.academicColors
    var newTitle by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf(AssessmentCategory.APORTE) }
    var renamingCol by remember { mutableStateOf<GradeColumn?>(null) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        shape = AcademicSheetShape,
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 26.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Gestión de insumos académicos",
                style = MaterialTheme.typography.titleLarge,
                color = ac.textPrimary
            )
            Text(
                text = "Simulación docente: puedes añadir actividades o renombrar columnas no protegidas. Las ponderaciones institucionales no se modifican desde Android.",
                style = MaterialTheme.typography.bodySmall,
                color = ac.textSecondary
            )

            OutlinedTextField(
                value = newTitle,
                onValueChange = { newTitle = it },
                label = { Text("Nombre del nuevo insumo") },
                placeholder = { Text("Ej. Lección oral, Taller 3") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                AssessmentCategory.entries.forEach { cat ->
                    FilterChip(
                        selected = selectedCategory == cat,
                        onClick = { selectedCategory = cat },
                        label = { Text(cat.shortLabel, style = MaterialTheme.typography.labelSmall) },
                        modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                    )
                }
            }
            PrimaryActionButton(
                onClick = {
                    if (newTitle.isNotBlank()) {
                        onAddColumn(newTitle, selectedCategory)
                        newTitle = ""
                    }
                },
                enabled = newTitle.isNotBlank(),
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
                Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text("Añadir ${selectedCategory.label.lowercase()}")
            }

            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                columns.forEach { col ->
                    Surface(
                        color = ac.freeSlotBg,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, ac.subtleDivider)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(col.title, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = ac.textPrimary)
                                Text(
                                    text = if (col.isProtected) "${col.category.label} · Columna protegida" else col.category.label,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ac.textSecondary
                                )
                            }
                            if (col.isProtected) {
                                Icon(Icons.Rounded.Lock, contentDescription = "Protegida", tint = ac.textTertiary, modifier = Modifier.size(18.dp))
                            } else {
                                OutlinedButton(
                                    onClick = { renamingCol = col },
                                    shape = RoundedCornerShape(8.dp),
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                    modifier = Modifier.heightIn(min = 48.dp)
                                ) {
                                    Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Renombrar", style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    renamingCol?.let { col ->
        var editText by remember(col.id) { mutableStateOf(col.title) }
        InstitutionalDialog(
            onDismissRequest = { renamingCol = null },
            title = { Text("Renombrar actividad") },
            text = {
                OutlinedTextField(
                    value = editText,
                    onValueChange = { editText = it },
                    label = { Text("Nuevo nombre") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                PrimaryActionButton(onClick = {
                    if (editText.isNotBlank()) onRenameColumn(col.id, editText)
                    renamingCol = null
                }) { Text("Guardar") }
            },
            dismissButton = {
                TextButton(onClick = { renamingCol = null }) { Text("Cancelar") }
            }
        )
    }
}

@Composable
fun QualitativeGradebookContent(
    profile: GradebookProfileType,
    students: List<Student>,
    entries: Map<String, QualitativeEntry>,
    onUpdateEntry: (String, String, String, String) -> Unit,
    modifier: Modifier = Modifier
) {
    val ac = MaterialTheme.academicColors
    val options = remember(profile) { GradeCalculator.optionsForProfile(profile) }
    var editingObservationStudent by remember { mutableStateOf<Student?>(null) }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item(key = "qual_header") {
            Surface(
                color = MaterialTheme.colorScheme.secondaryContainer,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.16f))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = profile.fullLabel,
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSecondaryContainer
                    )
                    Text(
                        text = profile.description,
                        style = MaterialTheme.typography.bodySmall,
                        color = ac.textSecondary
                    )
                }
            }
        }

        itemsIndexed(students, key = { _, s -> s.id }) { idx, student ->
            val entry = entries[student.id] ?: QualitativeEntry()
            Surface(
                color = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, ac.cardBorder)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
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
                                text = (idx + 1).toString().padStart(2, '0'),
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = student.fullName,
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = ac.textPrimary
                            )
                            if (entry.skillNote.isNotBlank()) {
                                Text(
                                    text = "Ámbito / Destreza: ${entry.skillNote}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ac.textSecondary
                                )
                            }
                        }
                        if (entry.code.isNotBlank()) {
                            SemanticBadge(
                                text = entry.code,
                                backgroundColor = MaterialTheme.colorScheme.primaryContainer,
                                contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                borderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.25f)
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        options.forEach { opt ->
                            val selected = entry.code == opt.code
                            FilterChip(
                                selected = selected,
                                onClick = {
                                    onUpdateEntry(student.id, opt.code, entry.skillNote, entry.observation)
                                },
                                label = {
                                    Text(
                                        text = opt.code,
                                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold)
                                    )
                                },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = MaterialTheme.colorScheme.primary,
                                    selectedLabelColor = MaterialTheme.colorScheme.onPrimary
                                ),
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            )
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(ac.freeSlotBg)
                            .clickable { editingObservationStudent = student }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Rounded.Edit, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = entry.observation.ifBlank { "Agregar observación cualitativa…" },
                            style = MaterialTheme.typography.bodySmall,
                            color = if (entry.observation.isBlank()) ac.textTertiary else ac.textPrimary,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }
    }

    editingObservationStudent?.let { student ->
        val existing = entries[student.id] ?: QualitativeEntry()
        var skill by remember(student.id) { mutableStateOf(existing.skillNote) }
        var obs by remember(student.id) { mutableStateOf(existing.observation) }
        InstitutionalDialog(
            onDismissRequest = { editingObservationStudent = null },
            title = { Text("Detalle cualitativo", style = MaterialTheme.typography.titleMedium) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(student.fullName, style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
                    OutlinedTextField(
                        value = skill,
                        onValueChange = { skill = it },
                        label = { Text("Destreza o ámbito") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = obs,
                        onValueChange = { obs = it },
                        label = { Text("Observación docente") },
                        maxLines = 4,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                PrimaryActionButton(onClick = {
                    onUpdateEntry(student.id, existing.code.ifBlank { options.first().code }, skill, obs)
                    editingObservationStudent = null
                }) { Text("Aplicar") }
            },
            dismissButton = {
                TextButton(onClick = { editingObservationStudent = null }) { Text("Cancelar") }
            }
        )
    }
}
