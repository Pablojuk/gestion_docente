package com.example.data

import com.example.data.remote.jsonObject
import com.example.model.AssessmentCategory
import com.example.model.GradeCalculator
import com.example.model.GradeColumn
import com.example.model.GradebookProfileType
import com.example.model.Trimester
import java.math.BigDecimal
import org.json.JSONObject

internal enum class NotebookContract(val profile: GradebookProfileType, val rpc: String? = null) {
    NUMERIC(GradebookProfileType.QUANTITATIVE, "guardar_cuaderno_con_mejoras"),
    PROJECT(GradebookProfileType.QUANTITATIVE, "guardar_cuaderno_con_proyecto"),
    ELEMENTARY(GradebookProfileType.QUALITATIVE, "guardar_cuaderno_por_insumos"),
    READING(GradebookProfileType.READING_ANIMATION),
    CIVICS(GradebookProfileType.CIVICS_ACCOMPANIMENT),
    BEHAVIOR(GradebookProfileType.BEHAVIOR),
    GUIDANCE(GradebookProfileType.OVP),
    DEVELOPMENT(GradebookProfileType.SKILLS_DOMAINS),
    OTHER(GradebookProfileType.QUALITATIVE);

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

internal fun AcademicData.gradeColumns(): Map<String, List<GradeColumn>> = buildMap {
    assignments.forEach { assignment ->
        Trimester.entries.forEach { term ->
            val sheet = sheet(assignment.id, term) ?: return@forEach
            put(NotebookKeys.notebookKey(assignment.id, term), sheet.rows("insumos").map { item ->
                val category = when (item.optString("tipo")) {
                    "proyecto" -> AssessmentCategory.PROYECTO
                    "evaluacion" -> AssessmentCategory.EVALUACION
                    else -> AssessmentCategory.APORTE
                }
                GradeColumn(item.getString("id"), item.getString("titulo"), item.getString("titulo"), category, true)
            })
        }
    }
}

internal fun AcademicData.gradeValues(): Map<String, Map<String, Double?>> = buildMap {
    assignments.forEach { assignment ->
        Trimester.entries.forEach { term ->
            val sheet = sheet(assignment.id, term) ?: return@forEach
            val notes = sheet.optJSONObject("notas") ?: JSONObject()
            put(NotebookKeys.notebookKey(assignment.id, term), buildMap {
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
    val sheet = sheet(assignment, term) ?: return null
    val kind = contract(assignment)
    if (!kind.profile.isNumeric) return null
    val rpc = kind.rpc ?: return null
    val cols = sheet.rows("insumos")
    val allowed = cols.filter { it.optString("tipo") != "proyecto" || kind != NotebookContract.PROJECT }
        .map { it.getString("id") }.toSet()
    val notes = JSONObject(sheet.getJSONObject("notas").toString())
    val roster = raw.optJSONObject("rosters")?.rows(assignment).orEmpty().filter { it.optBoolean("editable") }
    val original = gradeValues()[NotebookKeys.notebookKey(assignment, term)].orEmpty()
    val remaining = changes.filter { (key, value) -> original[key] != value }.toMutableMap()
    roster.forEach { student ->
        val id = student.getString("id")
        val row = notes.optJSONObject(id) ?: JSONObject()
        allowed.forEach { column ->
            val key = GradeCalculator.cellKey(id, column)
            if (!remaining.containsKey(key)) return@forEach
            val value = remaining.remove(key)
            if (value == null) row.remove(column) else {
                val centavos = BigDecimal.valueOf(value).movePointRight(2).intValueExact()
                require(centavos in 100..1000) { "Las notas válidas van de 1,00 a 10,00." }
                row.put(column, centavos)
            }
        }
        if (row.length() == 0) notes.remove(id) else notes.put(id, row)
    }
    require(remaining.isEmpty()) { "La selección incluye celdas sin permiso de edición." }
    val arguments = jsonObject("p_periodo" to checkNotNull(periodId), "p_trimestre" to checkNotNull(termId(term)),
        "p_curso" to group.getString("curso_id"), "p_paralelo" to group.getString("paralelo_id"),
        "p_asignatura" to group.getString("asignatura_id"), "p_revision" to sheet.getInt("revision"),
        "p_insumos" to sheet.getJSONArray("insumos"), "p_notas" to notes, "p_mejoras" to (sheet.optJSONObject("mejoras") ?: JSONObject()))
    if (kind == NotebookContract.PROJECT) arguments.put("p_proyecto_individual", sheet.optJSONObject("proyecto_individual") ?: JSONObject())
    return GradeWrite(NotebookKeys.notebookKey(assignment, term), rpc, arguments)
}
