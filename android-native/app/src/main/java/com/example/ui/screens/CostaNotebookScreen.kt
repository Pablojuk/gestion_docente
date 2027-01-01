package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.MoreHoriz
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.ui.components.InstitutionalDialog
import com.example.ui.components.GradeCellBox
import com.example.ui.components.PrimaryActionButton
import com.example.data.AcademicData
import com.example.data.CostaActivity
import com.example.data.CostaGradeResult
import com.example.data.CONSOLIDATED_PROJECT_ID
import com.example.data.CostaNotebook
import com.example.data.CostaStudent
import com.example.data.GradeWrite
import com.example.data.INDIVIDUAL_PROJECT_ID
import com.example.data.NotebookContract
import com.example.data.contract
import com.example.data.costaEquivalence
import com.example.data.costaImprovementCap
import com.example.data.costaLetter
import com.example.data.costaNotebook
import com.example.data.isSocioemotional
import com.example.data.jsonScore
import com.example.data.remote.jsonObject
import com.example.data.remote.text
import com.example.data.rows
import com.example.model.Trimester
import com.example.ui.components.InstitutionalChipRow
import java.util.Locale
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

private var costaCatalog: JSONObject? = null

@Composable
internal fun CostaNotebookScreen(
    data: AcademicData, assignment: String, term: Trimester, draft: GradeWrite?,
    queue: Map<String, JSONObject>, onChange: (CostaNotebook, JSONObject) -> Unit,
    refreshing: Boolean = false, onRetry: () -> Unit = {},
) {
    val context = LocalContext.current
    val catalog = remember(context) {
        costaCatalog ?: context.assets.open("costa_notebooks.json").bufferedReader()
            .use { JSONObject(it.readText()) }.also { costaCatalog = it }
    }
    val group = data.groupContext(assignment)
    val course = group?.text("curso_id").orEmpty()
    val subject = group?.text("asignatura_id").orEmpty()
    val fixed = when (data.contract(assignment)) {
        NotebookContract.READING -> catalog.getJSONObject("lectura").rows(course)
        NotebookContract.GUIDANCE -> catalog.getJSONObject("ovp").rows(course)
        else -> emptyList()
    }.map { CostaActivity(it.getString("id"), it.getString("titulo")) }
    val notebook = remember(data, assignment, term, fixed) { data.costaNotebook(assignment, term, fixed) }
    if (notebook == null) {
        Text("Este trimestre todavía no está configurado.", Modifier.padding(16.dp))
        return
    }
    val pending = queue[notebook.target]
    val changes = draft?.takeIf { it.target == notebook.target }
    val body = changes?.arguments ?: pending ?: notebook.initial
    key(assignment, notebook.target) {
        val editable = notebook.editable && pending == null
        Column {
            pending?.let {
                Text("Guardado en el dispositivo. Consulta el estado en Sincronización.",
                    Modifier.padding(horizontal = 16.dp, vertical = 10.dp), style = MaterialTheme.typography.bodySmall)
            }
            if (!editable && pending == null) {
                Text("Cuaderno de consulta para este grupo o período.", Modifier.padding(16.dp),
                    style = MaterialTheme.typography.bodySmall)
            }
            val change: (JSONObject) -> Unit = { if (editable) onChange(notebook, it) }
            if (notebook.kind == NotebookContract.DEVELOPMENT) {
                val bands = catalog.getJSONObject("desarrollo").rows("$course/${subject.removePrefix("ASIG-")}")
                CostaDevelopment(notebook, body, bands, catalog, editable, change, Modifier.weight(1f))
            } else {
                CostaActivities(notebook, body, catalog, editable, change, Modifier.weight(1f), refreshing, onRetry)
            }

        }
    }
}

private val activityTypes = linkedMapOf("aporte" to "Aporte formativo", "proyecto" to "Proyecto", "evaluacion" to "Evaluación")
private data class CostaCell(val student: CostaStudent, val item: CostaActivity, val improvement: Boolean = false)

@Composable
private fun CostaActivities(
    notebook: CostaNotebook, body: JSONObject, catalog: JSONObject, editable: Boolean,
    onChange: (JSONObject) -> Unit, modifier: Modifier, refreshing: Boolean, onRetry: () -> Unit,
) {
    val kind = notebook.kind
    val socio = kind.isSocioemotional
    val behavior = kind == NotebookContract.BEHAVIOR
    val numeric = kind.profile.isNumeric
    fun widthFor(item: CostaActivity) = if (numeric && item.type != "proyecto") 88.dp else 124.dp
    val studentWidth = 144.dp
    val summaryWidth = 124.dp
    val items = remember(notebook, body) { notebook.activities(body) }
    var partial by remember { mutableStateOf(1) }
    var showSummary by remember { mutableStateOf<CostaStudent?>(null) }
    var openActivityMenu by remember(partial) { mutableStateOf<String?>(null) }
    val horizontalScroll = key(partial) { rememberScrollState() }
    var activityEditor by remember { mutableStateOf<CostaActivity?>(null) }
    var editCell by remember { mutableStateOf<CostaCell?>(null) }
    var deleteActivity by remember { mutableStateOf<CostaActivity?>(null) }
    var selectSkills by remember { mutableStateOf(false) }
    val groups = remember(catalog) { catalog.rows("gruposHabilidades") }
    val behaviorSkills = remember(groups) {
        groups.filter { it.text("id") != "cognitivas" }.flatMap { it.rows("habilidades") }
            .filterNot { it.optBoolean("obligatoria") }.map { it.getString("id") }.toSet()
    }
    val frequencies = remember(catalog) {
        catalog.rows("frecuencias").associate { it.getInt("valor") to it.getString("nombre") }
    }
    val skillSelection = if (behavior) items.filter { it.id in behaviorSkills } else items
    val visible = when {
        socio -> skillSelection
        kind.usesCostaPartials && partial in 1..2 -> items.filter { it.type == "aporte" && it.partial == partial }
        kind == NotebookContract.PROJECT && partial == 3 -> listOf(
            CostaActivity(INDIVIDUAL_PROJECT_ID, "Proyecto interdisciplinar individual", "proyecto"),
            CostaActivity(CONSOLIDATED_PROJECT_ID, "Promedio del curso", "proyecto"),
        ) + items.filter { it.type == "evaluacion" }
        kind == NotebookContract.NUMERIC && partial == 3 -> items.filter { it.type != "aporte" }
        kind.usesCostaPartials && partial == 4 -> emptyList()
        else -> items
    }
    val defaultPartial = if (partial in 1..2) partial else 1
    val closingColumns = partial == 4 && kind.usesCostaPartials
    val closingTitles = if (closingColumns) {
        listOf("Promedio Parcial 1", "Promedio Parcial 2", "Promedio formativo global") +
            if (numeric) listOf("Formativa 70 %", "Sumativa 30 %", "Promedio trimestral", "Cualitativo", "Equivalencia")
            else listOf("Valoración estimada")
    } else emptyList()
    LazyColumn(modifier, contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (socio || kind.usesCostaPartials) item {
            val tabs = buildList {
                add(1 to "Parcial 1")
                add(2 to "Parcial 2")
                if (numeric) add(3 to "Sumativa")
                if (behavior || kind.usesCostaPartials) add(4 to "Trimestral")
            }
            InstitutionalChipRow(tabs, tabs.first { it.first == partial }, { it.second }, { partial = it.first },
                keyPrefix = "costa_partial")
        }
        if (editable && !behavior && socio) item {
            OutlinedButton(onClick = { selectSkills = true }, shape = MaterialTheme.shapes.small) {
                Text("Configurar habilidades de Cívica")
            }
        }
        if (partial == 3 && kind == NotebookContract.PROJECT) item {
            AttendanceNotice("Proyecto interdisciplinario · Evaluación sumativa")
        }
        if (partial == 3 && notebook.projectUnavailable) item {
            AttendanceNotice("No se pudo cargar el promedio del proyecto del curso.", isError = true)
            OutlinedButton(enabled = !refreshing, onClick = onRetry) { Text(if (refreshing) "Actualizando…" else "Reintentar") }
        }
        if (editable && kind.usesCostaPartials && partial != 4 && items.size < 40) item {
            PrimaryActionButton(onClick = {
                activityEditor = CostaActivity(UUID.randomUUID().toString(), "",
                    if (partial == 3) "evaluacion" else "aporte", defaultPartial.takeIf { partial != 3 })
            }) { Text("Añadir actividad") }
        }
        if (notebook.students.isEmpty()) item { Text("No hay matrículas disponibles para este cuaderno.") }
        else {
            if (behavior && skillSelection.isEmpty()) item { Text("Configura primero las habilidades en Cívica.") }
            if (visible.isEmpty() && partial != 4) item { Text("No hay actividades en esta selección.") }
            if (visible.isNotEmpty() || closingColumns) item {
                Text("Desliza para ver más actividades. Toca un estudiante para ver su resumen.",
                    style = MaterialTheme.typography.bodySmall)
            }
            item(key = "costa_grid_header") {
                Surface(shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.secondaryContainer,
                    contentColor = MaterialTheme.colorScheme.onSecondaryContainer) {
                Row(Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically) {
                    Text("Estudiante", Modifier.width(studentWidth).padding(8.dp), style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSecondaryContainer)
                    Row(Modifier.weight(1f).horizontalScroll(horizontalScroll).testTag("costa_activities_header")) {
                        visible.forEach { activity ->
                            val canManage = editable && kind.usesCostaPartials &&
                                activity.id !in setOf(INDIVIDUAL_PROJECT_ID, CONSOLIDATED_PROJECT_ID)
                            Box(Modifier.width(widthFor(activity)).heightIn(min = 96.dp)) {
                                Column(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp)) {
                                    Text(activity.title, style = MaterialTheme.typography.labelMedium, maxLines = 3,
                                        color = MaterialTheme.colorScheme.onSecondaryContainer, overflow = TextOverflow.Ellipsis)
                                    if (canManage) IconButton(onClick = { openActivityMenu = activity.id }) {
                                        Icon(Icons.Rounded.MoreHoriz, contentDescription = "Opciones de ${activity.title}")
                                    }
                                }
                                if (canManage) DropdownMenu(expanded = openActivityMenu == activity.id,
                                    onDismissRequest = { openActivityMenu = null }) {
                                    DropdownMenuItem(text = { Text("Editar actividad") }, onClick = {
                                        openActivityMenu = null
                                        activityEditor = activity
                                    })
                                    if (activity.type == "aporte" && !notebook.recorded(body, activity.id)) {
                                        DropdownMenuItem(text = { Text("Quitar") }, onClick = {
                                            openActivityMenu = null
                                            deleteActivity = activity
                                        })
                                    }
                                }
                            }
                        }
                        val titles = if (closingColumns) closingTitles
                            else listOf(when (partial) { 3 -> "Sumativa 30 %"; 4 -> "Consolidado"; else -> "Resumen" })
                        for (title in titles) {
                            Box(Modifier.width(summaryWidth).heightIn(min = 96.dp).padding(8.dp), contentAlignment = Alignment.CenterStart) {
                                Text(title, style = MaterialTheme.typography.titleSmall)
                            }
                        }
                    }
                }
                }
            }
            items(notebook.students, key = CostaStudent::id) { student ->
                val canEditStudent = editable && student.editable && partial != 4
                val result = remember(notebook, body, student.id) {
                    if (socio || kind == NotebookContract.GUIDANCE) null else notebook.result(body, student.id, items)
                }
                Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface).heightIn(min = 60.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.width(studentWidth).heightIn(min = 60.dp)
                        .background(MaterialTheme.colorScheme.surfaceContainerLow)
                        .testTag("costa_student_${student.id}")
                        .clickable { showSummary = student }.padding(8.dp),
                        contentAlignment = Alignment.CenterStart) {
                        Text(student.name, style = MaterialTheme.typography.labelLarge, maxLines = 3,
                            overflow = TextOverflow.Ellipsis)
                    }
                    Row(Modifier.weight(1f).horizontalScroll(horizontalScroll).testTag("costa_grades_${student.id}"),
                        verticalAlignment = Alignment.CenterVertically) {
                        visible.forEach { column ->
                            if (column.id == CONSOLIDATED_PROJECT_ID) {
                                val score = remember(notebook, body, student.id) { notebook.courseProject(body, student.id) }
                                Column(Modifier.width(widthFor(column)).padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text(scoreLabel(score), style = MaterialTheme.typography.titleSmall)
                                    val deliveries = notebook.projectDeliveries(student.id)
                                    if (deliveries != null && notebook.projectParticipants > 0)
                                        Text("$deliveries/${notebook.projectParticipants} materias", style = MaterialTheme.typography.bodySmall)
                                    else if (score != null) Text("Proyecto histórico", style = MaterialTheme.typography.bodySmall)
                                }
                                return@forEach
                            }
                            val raw = notebook.grade(body, student.id, column.id, defaultPartial) as? Int
                            val improvement = if (numeric && column.id != INDIVIDUAL_PROJECT_ID)
                                costaImprovementCap(column.type, raw) else null
                            val label = when {
                                raw == null -> if (canEditStudent) "Pendiente" else "—"
                                socio || kind == NotebookContract.GUIDANCE -> frequencies[raw].orEmpty()
                                !numeric -> "${scoreLabel(raw)} · ${costaLetter(raw)}"
                                else -> scoreLabel(raw)
                            }
                            Column(Modifier.width(widthFor(column)).padding(horizontal = 4.dp, vertical = 4.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                GradeCellBox(
                                    label = label,
                                    modifier = if (canEditStudent) Modifier.testTag("costa_cell_${student.id}_${column.id}") else Modifier,
                                    onClick = if (canEditStudent) ({ editCell = CostaCell(student, column) }) else null,
                                    missing = raw == null,
                                    needsReview = improvement != null,
                                )
                                if (improvement != null) {
                                    val extra = notebook.grade(body, student.id, column.id, defaultPartial, true) as? Int
                                    val text = if (extra != null && raw != null)
                                        "${scoreLabel(extra)} → ${scoreLabel(minOf(improvement, (raw + extra) / 2))}"
                                    else if (column.type == "aporte") "Refuerzo" else "Mejora"
                                    if (canEditStudent) TextButton(onClick = { editCell = CostaCell(student, column, true) },
                                        contentPadding = PaddingValues(horizontal = 2.dp)) {
                                        Text(text, style = MaterialTheme.typography.labelMedium)
                                    } else if (extra != null) Text(text, Modifier.padding(6.dp))
                                }
                            }
                        }
                        if (closingColumns && result != null) {
                            closingValues(result, numeric).forEach { label ->
                                GradeCellBox(label, Modifier.width(summaryWidth).padding(4.dp), summary = true)
                            }
                        } else {
                            val grade = when (partial) {
                                    1 -> result?.partial1
                                    2 -> result?.partial2
                                    3 -> result?.summativeWeighted
                                    else -> result?.term
                                }
                            GradeCellBox(grade?.let { if (numeric) scoreLabel(it) else costaLetter(it) } ?: "Ver resumen",
                                Modifier.width(summaryWidth).padding(4.dp), onClick = { showSummary = student }, summary = true)
                        }
                    }
                }
                HorizontalDivider()
            }
        }
    }

    showSummary?.let { student ->
        InstitutionalDialog(onDismissRequest = { showSummary = null }, title = { Text(student.name) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (socio) {
                        val score = if (partial == 4) {
                            val confirmedSkills = notebook.activities(notebook.initial).filter { it.id in behaviorSkills }
                            notebook.confirmedBehavior(student.id, confirmedSkills)
                        } else notebook.behavior(body, student.id, skillSelection, partial)?.toDouble()
                        if (partial == 4) Text("Consolidado de los dos parciales sincronizados.")
                        val label = catalog.rows(if (behavior) "comportamiento" else "civica").lastOrNull {
                            score != null && score >= it.getDouble("minimo")
                        }?.text("descripcion") ?: "Valoración pendiente"
                        Text(if (score == null) label else "$score · $label", style = MaterialTheme.typography.titleSmall)
                        if (behavior && skillSelection.isEmpty()) Text("Configura primero las habilidades en Cívica.")
                    } else if (kind == NotebookContract.GUIDANCE) {
                        val frequencies = items.mapNotNull { notebook.grade(body, student.id, it.id, 1) as? Int }
                        val total = frequencies.sumOf { it / 100 - 1 }
                        val label = when {
                            frequencies.size != 5 -> "Pendiente"
                            total >= 14 -> "A+"
                            total >= 10 -> "A-"
                            else -> "B+"
                        }
                        Text("Valoración · $label")
                    } else {
                        val result = notebook.result(body, student.id)
                        Text("Parcial 1  ${scoreLabel(result.partial1)}   ·   Parcial 2  ${scoreLabel(result.partial2)}")
                        Text("Formativa global  ${scoreLabel(result.formative)}")
                        if (numeric) {
                            Text("Formativa 70 %  ${scoreLabel(result.formativeWeighted)}   ·   Sumativa 30 %  ${scoreLabel(result.summativeWeighted)}")
                            if (kind == NotebookContract.PROJECT) Text("Proyecto del curso  ${scoreLabel(notebook.courseProject(body, student.id))}")
                        }
                        val resultText = result.term?.let {
                            if (numeric) "${scoreLabel(it)} · ${costaLetter(it)} · ${costaEquivalence(it)}"
                            else costaLetter(it)
                        } ?: "Pendiente"
                        Text(if (numeric) "Resultado trimestral · $resultText" else "Valoración estimada · $resultText",
                            style = MaterialTheme.typography.titleSmall)
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showSummary = null }) { Text("Cerrar") } })
    }

    activityEditor?.let { item ->
        val types = activityTypes.filterKeys { type -> when {
            !numeric -> type == "aporte"
            kind == NotebookContract.PROJECT -> type != "proyecto"
            else -> true
        } }.let { if (notebook.canChangeType(body, item)) it else it.filterKeys { type -> type == item.type } }
        ActivityDialog(item, types, onDismiss = { activityEditor = null }) { title, type ->
            val original = notebook.initial.rows("p_insumos").firstOrNull { it.text("id") == item.id }
            val existingPartial = original?.optInt("parcial")?.takeIf { it in 1..2 }
            val saved = item.copy(title = title, type = type, partial = if (type == "aporte")
                existingPartial ?: item.partial ?: defaultPartial else null)
            val updated = if (items.any { it.id == item.id }) items.map { if (it.id == item.id) saved else it } else items + saved
            onChange(notebook.replaceActivities(body, updated))
            activityEditor = null
        }
    }
    deleteActivity?.let { item ->
        InstitutionalDialog(onDismissRequest = { deleteActivity = null }, title = { Text("Quitar actividad") },
            text = { Text(item.title) }, dismissButton = { TextButton(onClick = { deleteActivity = null }) { Text("Cancelar") } },
            confirmButton = { TextButton(onClick = {
                onChange(notebook.replaceActivities(body, items.filterNot { it.id == item.id }))
                deleteActivity = null
            }) { Text("Quitar") } })
    }
    editCell?.let { cell ->
        val raw = notebook.grade(body, cell.student.id, cell.item.id, defaultPartial, cell.improvement) as? Int
        val close = { editCell = null }
        val save: (Int?) -> Unit = {
            onChange(notebook.withGrade(body, cell.student.id, cell.item.id, defaultPartial, it, cell.improvement))
            close()
        }
        val title = if (cell.improvement) "Mejora · ${cell.item.title}" else cell.item.title
        if (socio || kind == NotebookContract.GUIDANCE) {
            val choices = catalog.rows("frecuencias").filter { kind != NotebookContract.GUIDANCE || it.getInt("valor") != 100 }
                .map { it.getInt("valor") to it.getString("nombre") }
            ChoiceDialog(title, choices, raw, close, save)
        } else CostaScoreDialog(title, raw, close, save) { value ->
            cell.improvement || cell.item.id == INDIVIDUAL_PROJECT_ID ||
                notebook.canSetGrade(body, cell.student.id, cell.item, value)
        }
    }
    if (selectSkills) {
        SkillsDialog(groups, items, { notebook.recorded(body, it) }, { selectSkills = false }) {
            onChange(notebook.replaceActivities(body, it))
            selectSkills = false
        }
    }
}

@Composable
private fun CostaStudentPicker(students: List<CostaStudent>, student: CostaStudent?, onSelect: (CostaStudent) -> Unit) {
    var open by remember { mutableStateOf(false) }
    TextButton(onClick = { open = true }) { Text(student?.name ?: "Seleccionar estudiante") }
    if (open) {
        var query by remember { mutableStateOf("") }
        InstitutionalDialog(onDismissRequest = { open = false }, title = { Text("Estudiantes") }, text = {
            Column {
                OutlinedTextField(query, { query = it }, label = { Text("Buscar estudiante") }, singleLine = true)
                LazyColumn(modifier = Modifier.weight(1f, fill = false)) {
                    items(students.filter { it.name.contains(query.trim(), ignoreCase = true) }, key = CostaStudent::id) {
                        TextButton(onClick = { onSelect(it); open = false }) { Text(it.name) }
                    }
                }
            }
        }, confirmButton = { TextButton(onClick = { open = false }) { Text("Cerrar") } })
    }
}

@Composable
private fun ActivityDialog(
    activity: CostaActivity, types: Map<String, String>, onDismiss: () -> Unit, onApply: (String, String) -> Unit,
) {
    var title by remember(activity) { mutableStateOf(activity.title) }
    var type by remember(activity) { mutableStateOf(activity.type) }
    InstitutionalDialog(onDismissRequest = onDismiss, title = { Text(if (activity.title.isEmpty()) "Añadir actividad" else "Editar actividad") },
        text = { Column {
            OutlinedTextField(title, { title = it.take(80) }, modifier = Modifier.testTag("costa_activity_title"), label = { Text("Nombre de la actividad") }, singleLine = true)
            types.forEach { (id, label) -> FilterChip(selected = type == id, onClick = { type = id }, label = { Text(label) }) }
        } }, dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } },
        confirmButton = { TextButton(onClick = { onApply(title.trim(), type) }, enabled = title.isNotBlank()) { Text("Aplicar") } })
}

@Composable
private fun SkillsDialog(
    groups: List<JSONObject>, items: List<CostaActivity>, recorded: (String) -> Boolean, onDismiss: () -> Unit,
    onApply: (List<CostaActivity>) -> Unit,
) {
    val mandatory = groups.flatMap { it.rows("habilidades") }.filter { it.optBoolean("obligatoria") }.map { it.getString("id") }
    var selected by remember { mutableStateOf((items.map { it.id } + mandatory).toSet()) }
    InstitutionalDialog(onDismissRequest = onDismiss, title = { Text("Habilidades de Cívica") }, text = {
        Column(Modifier.verticalScroll(rememberScrollState())) {
            groups.forEach { group ->
                val skills = group.rows("habilidades")
                val count = skills.count { it.getString("id") in selected }
                Text("${group.getString("nombre")} · $count/${group.getInt("cupo")}", style = MaterialTheme.typography.titleSmall)
                skills.forEach { skill ->
                    val id = skill.getString("id")
                    val included = id in selected
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(included, { selected = if (it) selected + id else selected - id },
                            enabled = id !in mandatory && !recorded(id) && (included || count < group.getInt("cupo")))
                        Text(skill.getString("titulo"))
                    }
                }
            }
        }
    }, dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } }, confirmButton = {
        TextButton(enabled = groups.all { group ->
            group.rows("habilidades").count { it.getString("id") in selected } == group.getInt("cupo")
        }, onClick = {
            onApply(groups.flatMap { it.rows("habilidades") }.filter { it.getString("id") in selected }
                .map { CostaActivity(it.getString("id"), it.getString("titulo")) })
        }) { Text("Aplicar") }
    })
}

@Composable
private fun <T> ChoiceDialog(
    title: String, choices: List<Pair<T, String>>, current: T?, onDismiss: () -> Unit, onApply: (T?) -> Unit,
) {
    InstitutionalDialog(onDismissRequest = onDismiss, title = { Text(title) }, text = {
        Column(Modifier.verticalScroll(rememberScrollState())) {
            choices.forEach { (value, label) ->
                FilterChip(selected = current == value, onClick = { onApply(value) }, label = { Text(label) })
            }
        }
    }, dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } },
        confirmButton = { TextButton(onClick = { onApply(null) }) { Text("Quitar marca") } })
}

@Composable
private fun CostaScoreDialog(
    title: String, value: Int?, onDismiss: () -> Unit, onApply: (Int?) -> Unit,
    permits: (Int?) -> Boolean,
) {
    var input by remember { mutableStateOf(value?.let(::scoreLabel).orEmpty()) }
    val parsed = jsonScore(input)
    val valid = input.isBlank() || parsed != null
    val permitted = valid && permits(parsed)
    InstitutionalDialog(onDismissRequest = onDismiss, title = { Text(title) }, text = {
        OutlinedTextField(input, { input = it }, modifier = Modifier.testTag("costa_note_field"), label = { Text("Nota de 1,00 a 10,00") }, singleLine = true,
            isError = !permitted, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), supportingText = {
                if (valid && !permitted) Text("Quita primero la mejora para cambiar la nota base.")
            })
    }, dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } },
        confirmButton = { TextButton(enabled = permitted, onClick = { onApply(parsed) }) { Text("Aplicar") } })
}

private fun scoreLabel(value: Int?) = value?.let { String.format(Locale.forLanguageTag("es-EC"), "%.2f", it / 100.0) } ?: "—"

private fun closingValues(result: CostaGradeResult, numeric: Boolean): List<String> {
    val formative = listOf(scoreLabel(result.partial1), scoreLabel(result.partial2), scoreLabel(result.formative))
    val term = result.term
    val score = term?.let(::scoreLabel) ?: "Pendiente"
    val letter = term?.let(::costaLetter)
    return if (numeric) formative + listOf(scoreLabel(result.formativeWeighted), scoreLabel(result.summativeWeighted),
        score, letter ?: "—", term?.let(::costaEquivalence)?.ifBlank { "—" } ?: "—")
    else formative + listOf(if (letter == null) score else "$letter · $score / 10")
}

@Composable
private fun CostaDevelopment(
    notebook: CostaNotebook, body: JSONObject, bands: List<JSONObject>, catalog: JSONObject,
    editable: Boolean, onChange: (JSONObject) -> Unit, modifier: Modifier,
) {
    if (bands.isEmpty()) {
        Text("No hay destrezas para este nivel.", Modifier.padding(16.dp))
        return
    }
    var band by remember { mutableStateOf(bands.first()) }
    var domain by remember(band) { mutableStateOf(band.rows("ambitos").first()) }
    var selected by remember { mutableStateOf(notebook.students.firstOrNull()?.id) }
    var editSkill by remember { mutableStateOf<JSONObject?>(null) }
    var editMark by remember { mutableStateOf<JSONObject?>(null) }
    var editComment by remember { mutableStateOf(false) }
    val group = "${band.getString("id")}-${domain.getString("id")}"
    val choices = catalog.rows("escalaDesarrollo").flatMap { scale ->
        val values = scale.getJSONArray("valores")
        (0 until values.length()).map { i -> values.getString(i).let { it to "$it · ${scale.getString("nombre")}" } }
    }
    val local = notebook.activityRows(body)
    val student = notebook.students.firstOrNull { it.id == selected }
    val skills = domain.rows("destrezas") + local.filter { it.text("grupo") == group }
    LazyColumn(modifier, contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        item {
            InstitutionalChipRow(bands, band, { it.getString("nombre") }, { band = it }, keyPrefix = "development_bands")
            val domains = band.rows("ambitos")
            InstitutionalChipRow(domains, domain, { it.getString("nombre") }, { domain = it }, keyPrefix = "development_domains")
            CostaStudentPicker(notebook.students, student) { selected = it.id }
            if (editable && local.size < 160) TextButton(onClick = { editSkill = JSONObject() }) { Text("Añadir destreza") }
        }
        if (student != null) {
            items(skills, key = { it.getString("id") }) { skill ->
                val id = skill.getString("id")
                val value = notebook.grade(body, student.id, "$group:$id", 1) as? String
                Text(skill.getString("titulo"), style = MaterialTheme.typography.titleSmall)
                skill.text("codigo")?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                Row {
                    if (editable && student.editable) TextButton(onClick = { editMark = skill }) { Text(value ?: "Pendiente") }
                    else Text(value ?: "Pendiente")
                    if (editable && id.startsWith("local-")) TextButton(onClick = { editSkill = skill }) { Text("Editar destreza") }
                }
            }
            item {
                val observation = notebook.grade(body, student.id, "$group:observacion", 1) as? String
                observation?.let { Text(it) }
                if (editable && student.editable) TextButton(onClick = { editComment = true }) { Text("Observación del ámbito") }
            }
        } else item { Text("No hay matrículas disponibles para este cuaderno.") }
    }
    editSkill?.let { skill ->
        var name by remember(skill) { mutableStateOf(skill.optString("titulo")) }
        var code by remember(skill) { mutableStateOf(skill.optString("codigo")) }
        InstitutionalDialog(onDismissRequest = { editSkill = null }, title = { Text("Destreza") }, text = {
            Column {
                OutlinedTextField(name, { name = it.take(260) }, label = { Text("Nombre de la destreza") })
                OutlinedTextField(code, { code = it.take(30) }, label = { Text("Código curricular") })
            }
        }, dismissButton = { TextButton(onClick = { editSkill = null }) { Text("Cancelar") } }, confirmButton = {
            TextButton(enabled = name.isNotBlank(), onClick = {
                val id = skill.text("id") ?: "local-${UUID.randomUUID()}"
                val update = jsonObject("id" to id, "titulo" to name.trim(), "grupo" to group)
                if (code.isNotBlank()) update.put("codigo", code.trim())
                val rows = if (skill.has("id")) local.map { if (it.text("id") == id) update else it } else local + update
                onChange(JSONObject(body.toString()).put("p_destrezas", JSONArray(rows)))
                editSkill = null
            }) { Text("Aplicar") }
        })
    }
    if (student != null) {
        editMark?.let { skill ->
            val cell = "$group:${skill.getString("id")}"
            ChoiceDialog(skill.getString("titulo"), choices, notebook.grade(body, student.id, cell, 1) as? String,
                { editMark = null }) {
                onChange(notebook.withGrade(body, student.id, cell, 1, it))
                editMark = null
            }
        }
        if (editComment) {
            val cell = "$group:observacion"
            var comment by remember { mutableStateOf((notebook.grade(body, student.id, cell, 1) as? String).orEmpty()) }
            InstitutionalDialog(onDismissRequest = { editComment = false }, title = { Text("Observación del ámbito") }, text = {
                OutlinedTextField(comment, { comment = it.take(800) }, label = { Text("Observación") })
            }, dismissButton = { TextButton(onClick = { editComment = false }) { Text("Cancelar") } }, confirmButton = {
                TextButton(onClick = {
                    onChange(notebook.withGrade(body, student.id, cell, 1, comment.trim().ifEmpty { null }))
                    editComment = false
                }) { Text("Aplicar") }
            })
        }
    }
}
