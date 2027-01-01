package com.example.data

import com.example.data.remote.jsonObject
import com.example.model.AssessmentCategory
import com.example.model.GradeCalculator
import com.example.model.GradeColumn
import com.example.model.GradebookProfileType
import com.example.model.Trimester
import java.math.BigDecimal
import org.json.JSONObject
import org.json.JSONArray

internal enum class NotebookContract(val profile: GradebookProfileType, val rpc: String? = null) {
    NUMERIC(GradebookProfileType.QUANTITATIVE, "guardar_cuaderno_con_mejoras"),
    PROJECT(GradebookProfileType.QUANTITATIVE, "guardar_cuaderno_con_proyecto"),
    ELEMENTARY(GradebookProfileType.QUALITATIVE, "guardar_cuaderno_por_insumos"),
    READING(GradebookProfileType.READING_ANIMATION),
    CIVICS(GradebookProfileType.CIVICS_ACCOMPANIMENT, "guardar_cuaderno_por_insumos"),
    BEHAVIOR(GradebookProfileType.BEHAVIOR),
    GUIDANCE(GradebookProfileType.OVP, "guardar_cuaderno_por_insumos"),
    DEVELOPMENT(GradebookProfileType.SKILLS_DOMAINS),
    OTHER(GradebookProfileType.QUALITATIVE);

    // The regular subjects in the official Costa contract map to these three profiles.
    val usesCostaPartials get() = this == NUMERIC || this == PROJECT || this == ELEMENTARY

    companion object {
        private val subjects = (1..13).map { "ASIG-${it.toString().padStart(3, '0')}" }.toSet() + "ASIG-EPC"
        private val highSchoolSubjects = setOf("ASIG-CYT", "ASIG-MATS", "ASIG-PSI", "ASIG-QUIS", "ASIG-RC")
        private val elementary = setOf("CUR-000", "CUR-00A", "CUR-00B")
        private val numerical = (1..9).map { "CUR-${it.toString().padStart(3, '0')}" }.toSet()
        fun from(course: String, subject: String): NotebookContract = when {
            course in setOf("CUR-INI1", "CUR-INI2") && subject == "ASIG-CIA" -> DEVELOPMENT
            course == "CUR-PREP" && subject in setOf("ASIG-CIA", "ASIG-006", "ASIG-007") -> DEVELOPMENT
            subject == "ASIG-00A" -> CIVICS
            subject == "ASIG-00B" -> READING
            subject == "ASIG-00C" -> BEHAVIOR
            subject == "ASIG-000" -> GUIDANCE
            course in elementary && subject in subjects -> ELEMENTARY
            course in numerical && subject in subjects -> PROJECT
            course in setOf("CUR-007", "CUR-008", "CUR-009") && subject in highSchoolSubjects -> NUMERIC
            else -> OTHER
        }
    }
}

internal data class GradeWrite(val target: String, val rpc: String, val arguments: JSONObject)

internal fun AcademicData.contract(assignment: String): NotebookContract = groupContext(assignment)?.let {
    NotebookContract.from(it.getString("curso_id"), it.getString("asignatura_id"))
} ?: NotebookContract.OTHER

private const val INDIVIDUAL_PROJECT = "@proyecto-individual"

internal fun AcademicData.editableSheet(assignment: String, term: Trimester): JSONObject? {
    if (termId(term) == null) return null
    sheet(assignment, term)?.let { return it }
    val contract = contract(assignment)
    if (period?.allowsLegacyGradeWrite(contract) != true) return null
    if (!contract.profile.isNumeric && contract != NotebookContract.ELEMENTARY) return null
    val insumos = JSONArray().put(jsonObject("id" to "aporte-1", "titulo" to "Aporte 1", "tipo" to "aporte"))
    if (contract.profile.isNumeric) {
        insumos.put(jsonObject("id" to "proyecto-1", "titulo" to "Proyecto 1", "tipo" to "proyecto"))
        insumos.put(jsonObject("id" to "evaluacion-1", "titulo" to "Evaluación 1", "tipo" to "evaluacion"))
    }
    return jsonObject("insumos" to insumos, "notas" to JSONObject(), "revision" to 0)
}

internal fun NotebookContract.gradeChoices(): List<Pair<String, Double>> = when (this) {
    NotebookContract.CIVICS -> listOf("Nunca" to 1.0, "Ocasionalmente" to 2.0, "Frecuentemente" to 3.0, "Siempre" to 4.0)
    NotebookContract.GUIDANCE -> listOf("Ocasionalmente" to 2.0, "Frecuentemente" to 3.0, "Siempre" to 4.0)
    NotebookContract.ELEMENTARY -> listOf("E-", "E+", "D-", "D+", "C-", "C+", "B-", "B+", "A-", "A+")
        .mapIndexed { index, label -> label to (index + 1).toDouble() }
    else -> emptyList()
}

internal fun AcademicData.gradeColumns(): Map<String, List<GradeColumn>> = buildMap {
    assignments.forEach { assignment ->
        Trimester.entries.forEach { term ->
            val sheet = editableSheet(assignment.id, term) ?: return@forEach
            val kind = contract(assignment.id)
            val columns = sheet.rows("insumos").filter { kind != NotebookContract.PROJECT || it.optString("tipo") != "proyecto" }.map { item ->
                val category = when (item.optString("tipo")) {
                    "proyecto" -> AssessmentCategory.PROYECTO
                    "evaluacion" -> AssessmentCategory.EVALUACION
                    else -> AssessmentCategory.APORTE
                }
                val id = item.getString("id")
                val title = item.getString("titulo")
                val partial = sheet.optJSONObject("parciales_formativos")?.optInt(id)
                val header = if (category == AssessmentCategory.APORTE && (partial == 1 || partial == 2)) "P$partial · $title" else title
                GradeColumn(id, title, header, category, true)
            }.toMutableList()
            if (kind == NotebookContract.PROJECT) columns.add(GradeColumn(INDIVIDUAL_PROJECT,
                "Proyecto interdisciplinar individual", "Proyecto individual", AssessmentCategory.PROYECTO, true))
            put(NotebookKeys.notebookKey(assignment.id, term), columns)
        }
    }
}

internal fun AcademicData.gradeValues(): Map<String, Map<String, Double?>> = buildMap {
    assignments.forEach { assignment ->
        Trimester.entries.forEach { term ->
            val sheet = editableSheet(assignment.id, term) ?: return@forEach
            val notes = sheet.optJSONObject("notas") ?: JSONObject()
            put(NotebookKeys.notebookKey(assignment.id, term), buildMap {
                val individual = sheet.optJSONObject("proyecto_individual") ?: JSONObject()
                if (contract(assignment.id) == NotebookContract.PROJECT) individual.keys().forEach { student ->
                    put(GradeCalculator.cellKey(student, INDIVIDUAL_PROJECT), individual.getInt(student) / 100.0)
                }
                notes.keys().forEach { student ->
                    val row = notes.getJSONObject(student)
                    row.keys().forEach { column ->
                        val value = row.opt(column) as? Number ?: return@forEach
                        put(GradeCalculator.cellKey(student, column), value.toInt() / 100.0)
                    }
                }
            })
        }
    }
}

internal fun AcademicData.prepareGradeWrite(assignment: String, term: Trimester, changes: Map<String, Double?>): GradeWrite? {
    val group = groupContext(assignment) ?: return null
    val sheet = editableSheet(assignment, term) ?: return null
    val kind = contract(assignment)
    if (period?.allowsLegacyGradeWrite(kind) != true) return null
    val rpc = kind.rpc ?: return null
    val cols = sheet.rows("insumos")
    val allowed = cols.filter { it.optString("tipo") != "proyecto" || kind != NotebookContract.PROJECT }
        .map { it.getString("id") }.toSet()
    val notes = JSONObject(sheet.getJSONObject("notas").toString())
    val projects = JSONObject(sheet.optJSONObject("proyecto_individual")?.toString() ?: "{}")
    val roster = raw.optJSONObject("rosters")?.rows(assignment).orEmpty().filter { it.optBoolean("editable") }
    val original = gradeValues()[NotebookKeys.notebookKey(assignment, term)].orEmpty()
    val remaining = changes.filter { (key, value) -> original[key] != value }.toMutableMap()
    roster.forEach { student ->
        val id = student.getString("id")
        val row = notes.optJSONObject(id) ?: JSONObject()
        val columns = if (kind == NotebookContract.PROJECT) allowed + INDIVIDUAL_PROJECT else allowed
        columns.forEach { column ->
            val key = GradeCalculator.cellKey(id, column)
            if (!remaining.containsKey(key)) return@forEach
            val value = remaining.remove(key)
            val target = if (column == INDIVIDUAL_PROJECT) projects else row
            val targetKey = if (column == INDIVIDUAL_PROJECT) id else column
            if (value == null) target.remove(targetKey) else {
                val centavos = BigDecimal.valueOf(value).movePointRight(2).intValueExact()
                val valid = when (kind) {
                    NotebookContract.CIVICS -> centavos in setOf(100, 200, 300, 400)
                    NotebookContract.GUIDANCE -> centavos in setOf(200, 300, 400)
                    else -> centavos in 100..1000
                }
                require(valid) { "La valoración no está en la escala de este cuaderno." }
                target.put(targetKey, centavos)
            }
        }
        if (row.length() == 0) notes.remove(id) else notes.put(id, row)
    }
    require(remaining.isEmpty()) { "La selección incluye celdas sin permiso de edición." }
    val arguments = jsonObject("p_periodo" to checkNotNull(periodId), "p_trimestre" to checkNotNull(termId(term)),
        "p_curso" to group.getString("curso_id"), "p_paralelo" to group.getString("paralelo_id"),
        "p_asignatura" to group.getString("asignatura_id"), "p_revision" to sheet.getInt("revision"),
        "p_insumos" to sheet.getJSONArray("insumos"), "p_notas" to notes)
    if (kind == NotebookContract.PROJECT || kind == NotebookContract.NUMERIC) {
        arguments.put("p_mejoras", sheet.optJSONObject("mejoras") ?: JSONObject())
    }
    if (kind == NotebookContract.PROJECT) arguments.put("p_proyecto_individual", projects)
    return GradeWrite(NotebookKeys.notebookKey(assignment, term), rpc, arguments)
}
