package com.example.data

import com.example.data.remote.jsonObject
import com.example.data.remote.text
import com.example.model.Trimester
import org.json.JSONArray
import org.json.JSONObject

internal const val COSTA_GRADES_RPC = "guardar_cuaderno_costa_2027"
internal const val COSTA_BEHAVIOR_RPC = "guardar_cuaderno_socioemocional_costa"
internal const val DEVELOPMENT_RPC = "guardar_cuaderno_desarrollo"
internal const val CIVICS_SUBJECT = "ASIG-00A"
internal const val BEHAVIOR_SUBJECT = "ASIG-00C"
internal const val INDIVIDUAL_PROJECT_ID = "@proyecto-individual"
internal const val CONSOLIDATED_PROJECT_ID = "@proyecto-consolidado"

internal val NotebookContract.isSocioemotional get() = this == NotebookContract.CIVICS || this == NotebookContract.BEHAVIOR

internal fun AcademicData.usesCostaNotebook(assignment: String): Boolean {
    if (period?.model != AssessmentModel.COSTA_2027) return false
    val group = groupContext(assignment) ?: return false
    return when (val kind = contract(assignment)) {
        NotebookContract.READING -> group.getString("curso_id") !in setOf("CUR-007", "CUR-008", "CUR-009")
        NotebookContract.GUIDANCE -> group.getString("curso_id") in setOf("CUR-004", "CUR-005", "CUR-006")
        else -> kind.usesCostaPartials || kind.isSocioemotional || kind == NotebookContract.DEVELOPMENT
    }
}

internal fun AcademicPeriod.acceptsGradeRpc(contract: NotebookContract, rpc: String): Boolean = when (rpc) {
    COSTA_GRADES_RPC -> admitsChanges && model == AssessmentModel.COSTA_2027 && contract.usesCostaPartials
    COSTA_BEHAVIOR_RPC -> admitsChanges && model == AssessmentModel.COSTA_2027 && contract.isSocioemotional
    DEVELOPMENT_RPC -> admitsChanges && model == AssessmentModel.COSTA_2027 && contract == NotebookContract.DEVELOPMENT
    else -> if (model == AssessmentModel.COSTA_2027 && contract == NotebookContract.READING) {
        admitsChanges && rpc == "guardar_cuaderno_por_insumos"
    } else rpc == contract.rpc && allowsLegacyGradeWrite(contract)
}

internal fun subjectForGradeRpc(rpc: String, body: JSONObject): String =
    if (rpc == COSTA_BEHAVIOR_RPC) CIVICS_SUBJECT else body.getString("p_asignatura")

internal data class CostaActivity(val id: String, val title: String, val type: String = "aporte", val partial: Int? = null) {
    fun toJson() = jsonObject("id" to id, "titulo" to title, "tipo" to type).apply {
        partial?.let { put("parcial", it) }
    }

    companion object {
        fun from(row: JSONObject) = CostaActivity(row.getString("id"), row.getString("titulo"),
            row.getString("tipo"), row.optInt("parcial").takeIf { it in 1..2 })
    }
}

internal class CostaNotebook(
    val kind: NotebookContract,
    val target: String,
    val course: String,
    val students: List<CostaStudent>,
    val initial: JSONObject,
    private val fixedActivities: List<CostaActivity>,
    private val consolidatedProject: JSONObject?,
    private val projectWeight: Int?,
    val editable: Boolean,
    val projectParticipants: Int,
    val projectUnavailable: Boolean,
) {
    val rpc = when {
        kind.usesCostaPartials -> COSTA_GRADES_RPC
        kind.isSocioemotional -> COSTA_BEHAVIOR_RPC
        kind == NotebookContract.DEVELOPMENT -> DEVELOPMENT_RPC
        else -> "guardar_cuaderno_por_insumos"
    }

    fun activityRows(body: JSONObject) = body.rows(if (kind == NotebookContract.DEVELOPMENT) "p_destrezas" else "p_insumos")

    fun activities(body: JSONObject): List<CostaActivity> = activityRows(body).map(CostaActivity::from)

    fun recorded(body: JSONObject, id: String): Boolean {
        fun has(rows: JSONObject?) = rows?.keys()?.asSequence()?.any { rows.optJSONObject(it)?.has(id) == true } == true
        return listOf(initial, body).any {
            has(it.optJSONObject("p_notas")) || has(it.optJSONObject("p_mejoras")) ||
                (1..2).any { partial -> has(it.optJSONObject("p_observaciones")?.optJSONObject(partial.toString())) }
        }
    }

    fun hasImprovement(body: JSONObject, id: String): Boolean = listOf(initial, body).any {
        val improvements = it.optJSONObject("p_mejoras") ?: return@any false
        improvements.keys().asSequence().any { student -> improvements.optJSONObject(student)?.has(id) == true }
    }

    fun canChangeType(body: JSONObject, item: CostaActivity) = !hasImprovement(body, item.id)

    fun replaceActivities(body: JSONObject, items: List<CostaActivity>) =
        JSONObject(body.toString()).put("p_insumos", JSONArray(items.map(CostaActivity::toJson)))

    fun grade(body: JSONObject, student: String, activity: String, partial: Int, improvement: Boolean = false): Any? =
        when {
            kind == NotebookContract.DEVELOPMENT -> body.optJSONObject("p_valoraciones")?.optJSONObject(student)?.opt(activity)
            activity == INDIVIDUAL_PROJECT_ID -> body.optJSONObject("p_proyecto_individual")?.opt(student)
            kind.isSocioemotional -> body.optJSONObject("p_observaciones")?.optJSONObject(partial.toString())
                ?.optJSONObject(student)?.opt(activity)
            else -> body.optJSONObject(if (improvement) "p_mejoras" else "p_notas")?.optJSONObject(student)?.opt(activity)
        }

    fun canSetGrade(body: JSONObject, student: String, item: CostaActivity, value: Int?) =
        grade(body, student, item.id, 1, improvement = true) == null || costaImprovementCap(item.type, value) != null

    fun withGrade(body: JSONObject, student: String, activity: String, partial: Int, value: Any?, improvement: Boolean = false): JSONObject {
        check(editable && students.any { it.id == student && it.editable })
        val next = JSONObject(body.toString())
        fun objectAt(parent: JSONObject, key: String): JSONObject = parent.optJSONObject(key) ?: JSONObject().also { parent.put(key, it) }
        fun putOrRemove(parent: JSONObject, key: String) {
            if (value == null) parent.remove(key) else parent.put(key, value)
        }
        if (activity == INDIVIDUAL_PROJECT_ID) {
            putOrRemove(objectAt(next, "p_proyecto_individual"), student)
            return next
        }
        val rows = when {
            kind == NotebookContract.DEVELOPMENT -> objectAt(next, "p_valoraciones")
            kind.isSocioemotional -> objectAt(objectAt(next, "p_observaciones"), partial.toString())
            else -> objectAt(next, if (improvement) "p_mejoras" else "p_notas")
        }
        val row = objectAt(rows, student)
        putOrRemove(row, activity)
        if (row.length() == 0) rows.remove(student)
        return next
    }

    fun courseProject(body: JSONObject, student: String): Int? {
        val consolidated = consolidatedProject?.optJSONObject(student)?.optInt("nota", -1)?.takeIf { it in 100..1000 }
        if (consolidated != null) return consolidated
        val earlier = activities(body).filter { it.type == "proyecto" }.mapNotNull {
            val base = grade(body, student, it.id, 1) as? Int ?: return@mapNotNull null
            val cap = costaImprovementCap(it.type, base)
            val extra = grade(body, student, it.id, 1, improvement = true) as? Int
            if (cap != null && extra != null) minOf(cap, (base + extra) / 2) else base
        }
        return if (earlier.isEmpty()) null else earlier.sum() / earlier.size
    }

    fun projectDeliveries(student: String) = consolidatedProject?.optJSONObject(student)
        ?.optInt("entregadas", -1)?.takeIf { it >= 0 }

    fun result(body: JSONObject, student: String, items: List<CostaActivity> = activities(body)): CostaGradeResult {
        val notes = items.mapNotNull { item ->
            val base = grade(body, student, item.id, 1) as? Int ?: return@mapNotNull null
            val cap = costaImprovementCap(item.type, base)
            val extra = grade(body, student, item.id, 1, improvement = true) as? Int
            item.id to if (cap != null && extra != null) minOf(cap, (base + extra) / 2) else base
        }.toMap()
        val project = consolidatedProject?.optJSONObject(student)?.optInt("nota", -1)?.takeIf { it in 100..1000 }
        return calculateCostaGrades(items.ifEmpty { fixedActivities }, notes, kind, projectWeight, project)
    }

    fun confirmedBehavior(student: String, selection: List<CostaActivity>): Double? {
        val first = behavior(initial, student, selection, 1) ?: return null
        val second = behavior(initial, student, selection, 2) ?: return null
        return (first + second) / 2.0
    }

    fun behavior(body: JSONObject, student: String, selection: List<CostaActivity>, partial: Int): Int? {
        val values = selection.map { grade(body, student, it.id, partial) as? Int }
        val expected = if (kind == NotebookContract.BEHAVIOR) 4 else 9
        return if (values.size == expected && values.all { it in setOf(100, 200, 300, 400) })
            values.filterNotNull().sum() / 100 else null
    }
}

internal data class CostaStudent(val id: String, val name: String, val editable: Boolean)

internal fun AcademicData.costaNotebook(
    assignment: String, term: Trimester, fixed: List<CostaActivity> = emptyList(),
): CostaNotebook? {
    if (!usesCostaNotebook(assignment)) return null
    val group = groupContext(assignment) ?: return null
    val termId = termId(term) ?: return null
    val period = period ?: return null
    val kind = contract(assignment)
    val sheet = sheet(assignment, term)
    val groupCourse = group.getString("curso_id")
    val parallel = group.getString("paralelo_id")
    val subject = group.getString("asignatura_id")
    val canonicalSubject = if (kind.isSocioemotional) CIVICS_SUBJECT else subject
    val target = "costa:${JSONArray(listOf(period.id, termId, groupCourse, parallel, canonicalSubject))}"
    val body = jsonObject("p_periodo" to period.id, "p_trimestre" to termId, "p_curso" to groupCourse,
        "p_paralelo" to parallel, "p_revision" to (sheet?.optInt("revision") ?: 0))
    val assets = when {
        fixed.isNotEmpty() -> fixed
        !kind.usesCostaPartials -> emptyList()
        else -> buildList {
            add(CostaActivity("aporte-1", "Aporte 1", partial = 1))
            if (kind.profile.isNumeric) {
                add(CostaActivity("proyecto-1", "Proyecto 1", "proyecto"))
                add(CostaActivity("evaluacion-1", "Evaluación 1", "evaluacion"))
            }
        }
    }
    val partials = sheet?.optJSONObject("parciales_formativos")
    val saved = sheet?.rows("insumos")
    val incompleteMapping = kind.usesCostaPartials && saved.orEmpty().any {
        it.text("tipo") == "aporte" && partials?.optInt(it.getString("id")) !in 1..2
    }
    if (!kind.isSocioemotional) body.put("p_asignatura", subject)
    val notes = sheet?.optJSONObject("notas") ?: JSONObject()
    if (kind == NotebookContract.DEVELOPMENT) {
        body.put("p_destrezas", sheet?.optJSONArray("insumos") ?: JSONArray())
        body.put("p_valoraciones", notes)
    } else {
        val activities = saved?.map { row ->
            JSONObject(row.toString()).apply {
                partials?.optInt(row.getString("id"))?.takeIf { it in 1..2 }?.let { put("parcial", it) }
            }
        } ?: assets.map(CostaActivity::toJson)
        body.put("p_insumos", JSONArray(activities))
        if (kind.isSocioemotional) body.put("p_observaciones", sheet?.optJSONObject("observaciones_parciales") ?: JSONObject())
        else body.put("p_notas", notes)
        if (kind.usesCostaPartials) {
            body.put("p_mejoras", sheet?.optJSONObject("mejoras") ?: JSONObject())
            body.put("p_proyecto_individual", sheet?.optJSONObject("proyecto_individual") ?: JSONObject())
        }
    }
    val students = raw.optJSONObject("rosters")?.rows(assignment).orEmpty().map {
        CostaStudent(it.getString("id"), it.getString("nombre"), it.optBoolean("editable"))
    }.sortedBy(CostaStudent::name)
    val project = raw.optJSONObject("projects")?.optJSONObject(assignment)?.optJSONObject(termId)
    val weight = raw.optJSONObject("period")?.opt("porcentaje_proyecto") as? Number
    val editable = period.admitsChanges && !incompleteMapping &&
        (!kind.isSocioemotional || group.optBoolean("civica_acceso"))
    return CostaNotebook(kind, target, groupCourse, students, body, assets,
        project?.optJSONObject("estudiantes"), weight?.toInt(), editable,
        project?.optJSONArray("asignaturas")?.length() ?: 0, project?.optBoolean("unavailable") == true)
}

internal data class CostaGradeResult(
    val partial1: Int?, val partial2: Int?, val formative: Int?, val formativeWeighted: Int?,
    val summativeWeighted: Int?, val term: Int?,
)

internal val costaLetters = listOf("E-", "E+", "D-", "D+", "C-", "C+", "B-", "B+", "A-", "A+")
internal fun costaLetter(value: Int) = costaLetters.getOrNull((value + 50) / 100 - 1)
internal fun costaEquivalence(value: Int) = when (value) {
    in 900..1000 -> "DA"
    in 700..899 -> "AA"
    in 401..699 -> "PA"
    in 100..400 -> "NA"
    else -> ""
}

internal fun costaImprovementCap(type: String, base: Int?): Int? = when {
    base == null -> null
    type == "aporte" -> 1000.takeIf { base < 700 }
    base < 700 -> 700
    base in 701..899 -> 900
    else -> null
}

internal fun calculateCostaGrades(
    activities: List<CostaActivity>, notes: Map<String, Int>, kind: NotebookContract,
    projectWeight: Int?, consolidated: Int?,
): CostaGradeResult {
    fun List<Int>.mean() = if (isEmpty()) null else sum() / size
    val formative = activities.filter { it.type == "aporte" }
    val values = formative.mapNotNull { notes[it.id] }
    val partial1 = formative.filter { it.partial == 1 }.mapNotNull { notes[it.id] }.mean()
    val partial2 = formative.filter { it.partial == 2 }.mapNotNull { notes[it.id] }.mean()
    val average = values.mean()
    if (!kind.profile.isNumeric) return CostaGradeResult(partial1, partial2, average, null, null, average)
    val projects = if (consolidated == null) activities.filter { it.type == "proyecto" }.map { notes[it.id] }
        else listOf(consolidated)
    val evaluations = activities.filter { it.type == "evaluacion" }.map { notes[it.id] }
    val formNumerator = 70L * values.sum()
    val formDenominator = values.size.takeIf { it > 0 && it == formative.size }
    val formWeighted = formDenominator?.let { (formNumerator / (100 * it)).toInt() }
    if (projects.isEmpty() || evaluations.isEmpty() || (projects + evaluations).any { it == null })
        return CostaGradeResult(partial1, partial2, average, formWeighted, null, null)
    val weight = projectWeight ?: 15.takeIf { consolidated != null }
    val projectSum = projects.filterNotNull().sum()
    val evaluationSum = evaluations.filterNotNull().sum()
    val sumDenominator = if (weight == null) projects.size + evaluations.size else projects.size * evaluations.size
    val sumNumerator = if (weight == null) 30L * (projectSum + evaluationSum)
        else weight.toLong() * projectSum * evaluations.size + (30L - weight) * evaluationSum * projects.size
    val term = formDenominator?.let {
        ((formNumerator * sumDenominator + sumNumerator * it) / (100L * it * sumDenominator)).toInt()
    }
    return CostaGradeResult(partial1, partial2, average, formWeighted, (sumNumerator / (100 * sumDenominator)).toInt(), term)
}

private val costaScorePattern = Regex("""\d{1,2}(?:[.,]\d{1,2})?""")
internal fun jsonScore(input: String): Int? {
    val value = input.trim()
    if (!value.matches(costaScorePattern)) return null
    val parts = value.replace(',', '.').split('.')
    val hundredths = parts.first().toInt() * 100 + parts.getOrElse(1) { "" }.padEnd(2, '0').toInt()
    return hundredths.takeIf { it in 100..1000 }
}


internal fun AcademicData.admitsAnnualClosure(assignment: String): Boolean {
    val group = groupContext(assignment) ?: return false
    return group.optString("curso_id") in setOf("CUR-001", "CUR-002", "CUR-003", "CUR-004", "CUR-005",
        "CUR-006", "CUR-007", "CUR-008", "CUR-009") &&
        Regex("^ASIG-(00[1-9]|01[0-3]|EPC)$").matches(group.optString("asignatura_id")) &&
        contract(assignment) in setOf(NotebookContract.NUMERIC, NotebookContract.PROJECT)
}
