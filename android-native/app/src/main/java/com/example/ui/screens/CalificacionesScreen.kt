package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.components.PrimaryActionButton
import com.example.data.CostaNotebook
import com.example.data.GradeWrite
import com.example.data.usesCostaNotebook
import org.json.JSONObject
import com.example.data.LocalAcademicData
import com.example.data.NotebookKeys
import com.example.data.contract
import com.example.data.editableSheet
import com.example.data.gradeChoices
import com.example.data.rows
import com.example.data.remote.AnnualGrade
import com.example.model.AssessmentCategory
import com.example.model.GradeCalculator
import com.example.model.GradeColumn
import com.example.model.GradebookProfileType
import com.example.model.QualitativeEntry
import com.example.model.Trimester
import com.example.ui.components.InstitutionalChipRow
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors

@Composable
internal fun CalificacionesScreen(
    schoolYear: String,
    selectedAssignmentId: String,
    selectedTrimester: Trimester,
    showAnnualSummary: Boolean,
    annualGrades: List<AnnualGrade>?,
    gradeNotice: String?,
    annualError: String?,
    refreshing: Boolean,
    onRetry: () -> Unit,
    costaDraft: GradeWrite?,
    costaQueued: Map<String, JSONObject>,
    onCostaChange: (CostaNotebook, JSONObject) -> Unit,
    selectedProfile: GradebookProfileType,
    gradeColumnsByKey: Map<String, List<GradeColumn>>,
    draftNumericGrades: Map<String, Map<String, Double?>>,
    draftQualitativeEntries: Map<String, Map<String, QualitativeEntry>>,
    hasUnsavedChanges: Boolean,
    onSelectAssignment: (String) -> Unit,
    onSelectTrimester: (Trimester) -> Unit,
    onToggleAnnualSummary: (Boolean) -> Unit,
    onSelectProfile: (GradebookProfileType) -> Unit,
    onUpdateNumericCell: (String, String, Double?) -> Unit,
    onAddColumn: (String, AssessmentCategory) -> Unit,
    onRenameColumn: (String, String) -> Unit,
    onUpdateQualitative: (String, String, String, String) -> Unit,
    onSaveGrades: () -> Unit,
    onOpenStudentDetail: (String, String) -> Unit,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val assignment = academicData.gradeAssignments.firstOrNull { it.id == selectedAssignmentId }
        ?: academicData.gradeAssignments.first()
    val students = academicData.studentsForCourse(assignment.courseId)
    val nbKey = NotebookKeys.notebookKey(assignment.id, selectedTrimester)
    val contract = academicData.contract(assignment.id)
    val costa = academicData.usesCostaNotebook(assignment.id)
    val editable = !costa && academicData.period?.allowsLegacyGradeWrite(contract) == true &&
        academicData.editableSheet(assignment.id, selectedTrimester) != null
    fun canEdit(column: GradeColumn) = editable && column.id.isNotBlank()
    var qualitativeCell by remember(assignment.id, selectedTrimester) { mutableStateOf<Pair<String, String>?>(null) }
    val columns = gradeColumnsByKey[nbKey].orEmpty()
    val scores = draftNumericGrades[nbKey].orEmpty()

    val qualKey = NotebookKeys.qualitativeKey(selectedProfile, assignment.courseId, selectedTrimester)
    val qualEntries = draftQualitativeEntries[qualKey].orEmpty()

    var editingCell by remember { mutableStateOf<Pair<Int, Int>?>(null) } // studentIndex, columnIndex
    var showColumnsSheet by remember { mutableStateOf(false) }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
    ) {
        // Selectores del cuaderno docente
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(MaterialTheme.colorScheme.surface)
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = academicData.period?.label ?: "Año lectivo $schoolYear",
                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.primary
                )
                if (hasUnsavedChanges) {
                    SemanticBadge(
                        text = "Cambios en borrador",
                        backgroundColor = ac.pendingBg,
                        contentColor = ac.pendingText,
                        borderColor = ac.pendingBorder
                    )
                } else {
                    SemanticBadge(
                        text = if (editable || (costa && academicData.period?.admitsChanges == true)) "Cuaderno docente" else "Consulta",
                        backgroundColor = MaterialTheme.colorScheme.secondaryContainer,
                        contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                        borderColor = ac.cardBorder
                    )
                }
            }

            if (academicData.period?.model == com.example.data.AssessmentModel.COSTA_2027) {
                val byCourse = academicData.gradeAssignmentsByCourse
                val courseAssignments = byCourse.getValue(assignment.courseId)
                Text("Curso", style = MaterialTheme.typography.labelMedium)
                InstitutionalChipRow(byCourse.keys.toList(), assignment.courseId,
                    { byCourse.getValue(it).first().courseDisplayName },
                    { course -> if (course != assignment.courseId) onSelectAssignment(byCourse.getValue(course).first().id) },
                    keyPrefix = "grade_course")
                Text("Asignatura", style = MaterialTheme.typography.labelMedium)
                InstitutionalChipRow(courseAssignments, assignment, { it.subject.fullName },
                    { onSelectAssignment(it.id) }, keyPrefix = "grade_assign")
            } else {
                InstitutionalChipRow(academicData.gradeAssignments, assignment,
                    { "${it.courseShortCode} · ${it.gridCode}" }, { onSelectAssignment(it.id) }, keyPrefix = "grade_assign")
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                InstitutionalChipRow(
                    items = listOf("T1", "T2", "T3", "Anual"),
                    selectedItem = if (showAnnualSummary) "Anual" else selectedTrimester.shortLabel,
                    labelProvider = { it },
                    onSelect = { label ->
                        when (label) {
                            "T1" -> onSelectTrimester(Trimester.T1)
                            "T2" -> onSelectTrimester(Trimester.T2)
                            "T3" -> onSelectTrimester(Trimester.T3)
                            else -> onToggleAnnualSummary(true)
                        }
                    },
                    modifier = Modifier.weight(1f),
                    keyPrefix = "grade_tri"
                )
            }
            Text(contract.profile.fullLabel, style = MaterialTheme.typography.labelMedium, color = ac.textSecondary)
        }
        HorizontalDivider(color = ac.cardBorder)
        gradeNotice?.let { message ->
            Surface(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
                shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.secondaryContainer,
                contentColor = MaterialTheme.colorScheme.onSecondaryContainer) {
                Text(message, Modifier.padding(12.dp).testTag("grade_notice"), style = MaterialTheme.typography.bodyMedium)
            }
        }

        // Contenido principal según selección (Anual / Numérico / Cualitativo)
        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            when {
                showAnnualSummary -> LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    when {
                        annualError != null -> item {
                            Surface(shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.errorContainer,
                                contentColor = MaterialTheme.colorScheme.onErrorContainer) {
                                Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(annualError)
                                    OutlinedButton(onClick = { onToggleAnnualSummary(true) }) { Text("Reintentar") }
                                }
                            }
                        }
                        annualGrades == null -> item {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                LinearProgressIndicator(Modifier.fillMaxWidth())
                                Text("Consultando el cierre anual…")
                            }
                        }
                        annualGrades.isEmpty() -> item { Text("No hay resultados anuales para esta selección.") }
                    }
                    items(annualGrades.orEmpty()) { row ->
                        Surface(shape = RoundedCornerShape(12.dp), border = BorderStroke(1.dp, ac.cardBorder)) {
                            Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(row.name, style = MaterialTheme.typography.titleSmall)
                                fun formatted(value: Int?) = GradeCalculator.formatScore(value?.div(100.0))
                                Text("T1 ${formatted(row.trimester1)} · T2 ${formatted(row.trimester2)} · T3 ${formatted(row.trimester3)}")
                                Text("Promedio ${formatted(row.average)} · Definitiva ${formatted(row.final)}", color = ac.textSecondary)
                            }
                        }
                    }
                }
                costa -> CostaNotebookScreen(academicData, assignment.id, selectedTrimester, costaDraft, costaQueued,
                    onCostaChange, onSaveGrades, refreshing, onRetry)
                selectedProfile.isNumeric -> {
                    QuantitativeSpreadsheetContent(
                        courseId = assignment.courseId,
                        profile = selectedProfile,
                        columns = columns,
                        scores = scores,
                        onCellClick = { sIdx, cIdx -> if (students.getOrNull(sIdx)?.enrolled == true && columns.getOrNull(cIdx)?.let(::canEdit) == true) editingCell = sIdx to cIdx },
                        onStudentClick = { studentId -> onOpenStudentDetail(assignment.courseId, studentId) }
                    )
                }
                else -> {
                    val sheet = academicData.sheet(assignment.id, selectedTrimester) ?:
                        academicData.editableSheet(assignment.id, selectedTrimester)
                    val insumos = sheet?.rows("insumos").orEmpty()
                    val notes = sheet?.optJSONObject("notas")
                    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (insumos.isEmpty()) item { Text("No hay un registro cualitativo descargado para esta selección.") }
                        items(students, key = { it.id }) { student ->
                            Surface(shape = RoundedCornerShape(14.dp), border = BorderStroke(1.dp, ac.cardBorder)) {
                                Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text(student.fullName, style = MaterialTheme.typography.titleSmall)
                                    insumos.forEach { component ->
                                        val id = component.getString("id")
                                        val raw = notes?.optJSONObject(student.id)?.opt(id)
                                        val numeric = scores[GradeCalculator.cellKey(student.id, id)]
                                        val choice = contract.gradeChoices().firstOrNull { it.second == numeric }?.first
                                        val display = choice ?: (raw as? String) ?: GradeCalculator.formatScore(numeric)
                                        if (editable && student.enrolled && contract.gradeChoices().isNotEmpty()) {
                                            TextButton(onClick = { qualitativeCell = student.id to id }) {
                                                Text("${component.getString("titulo")} · $display")
                                            }
                                        } else Text("${component.getString("titulo")} · $display", style = MaterialTheme.typography.bodySmall)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Barra inferior fija: GUARDAR CALIFICACIONES
        if (!showAnnualSummary && editable) {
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
                    HorizontalDivider(color = ac.cardBorder)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (hasUnsavedChanges) "Borrador sin guardar" else "Sin cambios pendientes",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                color = if (hasUnsavedChanges) ac.pendingText else ac.textSecondary
                            )
                            Text(
                                text = "Se conserva en el dispositivo hasta sincronizar",
                                style = MaterialTheme.typography.labelSmall,
                                color = ac.textTertiary
                            )
                        }
                        PrimaryActionButton(
                            onClick = onSaveGrades,
                            enabled = hasUnsavedChanges,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .testTag("save_grades_button")
                        ) {
                            Icon(Icons.Rounded.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("GUARDAR", style = MaterialTheme.typography.labelLarge)
                        }
                    }
                }
            }
        }
    }

    qualitativeCell?.let { (student, indicator) ->
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { qualitativeCell = null },
            title = { Text("Seleccionar valoración") },
            text = {
                Column {
                    contract.gradeChoices().forEach { (label, value) ->
                        TextButton(onClick = { onUpdateNumericCell(student, indicator, value); qualitativeCell = null }) { Text(label) }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { onUpdateNumericCell(student, indicator, null); qualitativeCell = null }) { Text("Quitar marca") } },
        )
    }

    editingCell?.let { (sIdx, cIdx) ->
        val student = students.getOrNull(sIdx)
        val column = columns.getOrNull(cIdx)
        if (student != null && column != null && canEdit(column)) {
            val cellValue = scores[GradeCalculator.cellKey(student.id, column.id)]
            GradeCellEditorDialog(
                studentName = student.fullName,
                column = column,
                currentValue = cellValue,
                onSave = { newVal ->
                    onUpdateNumericCell(student.id, column.id, newVal)
                    editingCell = null
                },
                onSaveAndNext = { newVal ->
                    onUpdateNumericCell(student.id, column.id, newVal)
                    val nextStudent = (sIdx + 1 until students.size).firstOrNull { students[it].enrolled }
                    editingCell = nextStudent?.let { it to cIdx }
                },
                onDismiss = { editingCell = null }
            )
        }
    }

    if (showColumnsSheet) {
        ManageColumnsSheet(
            columns = columns,
            onAddColumn = onAddColumn,
            onRenameColumn = onRenameColumn,
            onDismiss = { showColumnsSheet = false }
        )
    }
}

@Composable
private fun QuantitativeSpreadsheetContent(
    courseId: String,
    profile: GradebookProfileType,
    columns: List<GradeColumn>,
    scores: Map<String, Double?>,
    onCellClick: (Int, Int) -> Unit,
    onStudentClick: (String) -> Unit
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val students = academicData.studentsForCourse(courseId)
    val hScroll = rememberScrollState()
    val cellWidth = 68.dp
    val avgWidth = 70.dp

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item(key = "ref_note") {
            Surface(
                color = MaterialTheme.colorScheme.secondaryContainer,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.16f))
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Rounded.Info, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(16.dp))
                    Text(
                        text = if (profile == GradebookProfileType.EGB_ELEMENTAL) {
                            "Consulta los valores guardados para el trimestre seleccionado."
                        } else {
                            "«—» indica una nota sin registrar. El resultado oficial se consulta en el detalle autorizado."
                        },
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSecondaryContainer
                    )
                }
            }
        }

        item(key = "spreadsheet_card") {
            Surface(
                color = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, ac.cardBorder)
            ) {
                Row(modifier = Modifier.fillMaxWidth()) {
                    // Columna fija de estudiantes
                    Column(
                        modifier = Modifier
                            .width(156.dp)
                            .background(MaterialTheme.colorScheme.surface)
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(46.dp)
                                .background(MaterialTheme.colorScheme.secondaryContainer)
                                .padding(horizontal = 8.dp),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            Text(
                                text = "N.º  Estudiante",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                        }
                        students.forEachIndexed { sIdx, student ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp)
                                    .clickable { onStudentClick(student.id) }
                                    .padding(horizontal = 8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = (sIdx + 1).toString().padStart(2, '0'),
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = ac.textTertiary,
                                    modifier = Modifier.width(20.dp)
                                )
                                Text(
                                    text = student.fullName.substringBefore(","),
                                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                                    color = ac.textPrimary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            if (sIdx < students.lastIndex) HorizontalDivider(color = ac.subtleDivider)
                        }
                    }

                    // Columnas desplazables (insumos + promedios)
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .horizontalScroll(hScroll)
                    ) {
                        Row(
                            modifier = Modifier
                                .height(46.dp)
                                .background(MaterialTheme.colorScheme.secondaryContainer),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            columns.forEach { col ->
                                Column(
                                    modifier = Modifier.width(cellWidth).padding(horizontal = 3.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally
                                ) {
                                    Text(
                                        text = col.shortTitle,
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold, fontSize = 10.sp),
                                        color = MaterialTheme.colorScheme.onSecondaryContainer,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = col.category.shortLabel,
                                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                                        color = ac.textSecondary,
                                        maxLines = 1
                                    )
                                }
                            }

                        }

                        students.forEachIndexed { sIdx, student ->
                            Row(
                                modifier = Modifier.height(48.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                columns.forEachIndexed { cIdx, col ->
                                    val value = scores[GradeCalculator.cellKey(student.id, col.id)]
                                    val cellBg = when {
                                        value == null -> ac.freeSlotBg
                                        value == 0.0 -> ac.conflictBg
                                        value < 7.0 -> ac.pendingBg.copy(alpha = 0.65f)
                                        else -> MaterialTheme.colorScheme.surface
                                    }
                                    val cellTextColor = when {
                                        value == null -> ac.textTertiary
                                        value == 0.0 -> ac.conflictText
                                        value < 7.0 -> ac.pendingText
                                        else -> ac.textPrimary
                                    }
                                    Box(
                                        modifier = Modifier
                                            .width(cellWidth)
                                            .height(48.dp)
                                            .padding(3.dp)
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(cellBg)
                                            .clickable { onCellClick(sIdx, cIdx) }
                                            .testTag("grade_cell_${sIdx}_${cIdx}"),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = GradeCalculator.formatScore(value),
                                            style = MaterialTheme.typography.labelMedium.copy(
                                                fontWeight = if (value != null) FontWeight.SemiBold else FontWeight.Normal
                                            ),
                                            color = cellTextColor,
                                            textAlign = TextAlign.Center
                                        )
                                    }
                                }


                            }
                            if (sIdx < students.lastIndex) HorizontalDivider(color = ac.subtleDivider)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun HeaderCell(title: String, sub: String, width: androidx.compose.ui.unit.Dp) {
    Column(
        modifier = Modifier.width(width),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(title, style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold, fontSize = 10.sp), color = MaterialTheme.colorScheme.primary)
        Text(sub, style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp), color = MaterialTheme.academicColors.textSecondary)
    }
}
