package com.example.data.remote

import com.example.auth.AccessDenied
import com.example.auth.TeacherAccess
import com.example.data.AcademicData
import com.example.data.AcademicPeriod
import com.example.data.AssessmentModel
import com.example.data.BEHAVIOR_SUBJECT
import com.example.data.CIVICS_SUBJECT
import com.example.data.NotebookContract
import com.example.data.monday
import com.example.data.qaSimulationPeriod
import com.example.data.rows
import java.time.LocalDate
import com.example.data.todayInEcuador
import com.example.model.Trimester
import org.json.JSONArray
import org.json.JSONObject
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit

internal class AcademicRemote(
    private val api: AcademicSnapshotApi,
    private val simulationPeriod: String? = qaSimulationPeriod,
) {
    private val requests = Semaphore(6)

    private suspend fun <T> fetch(read: suspend () -> T) = requests.withPermit { read() }

    suspend fun periods(token: String) = api.read("periodos_lectivos", token, mapOf(
        "select" to "id_periodo,anio_inicio,anio_fin,fecha_inicio,fecha_fin,estado,porcentaje_proyecto,modelo_evaluacion",
        "order" to "fecha_inicio.desc,id_periodo.asc",
    ))

    suspend fun snapshot(access: TeacherAccess, periodId: String? = null, focus: LocalDate? = null): JSONObject = coroutineScope {
        val token = access.token
        val identity = access.identity
        val catalog = async { fetch { periods(token) } }
        val institution = async {
            fetch {
                api.read("institucion", token, mapOf("select" to "nombre,codigo_amie,jornada,canton,parroquia,provincia",
                    "singleton" to "eq.true", "order" to "id_institucion.asc")).singleOrNull()
            }
        }
        val snapshot = jsonObject("identity" to jsonObject("owner" to identity.accountId, "teacher" to identity.teacherId,
            "email" to identity.email, "name" to identity.name), "updated" to System.currentTimeMillis())
        val options = catalog.await()
        snapshot.put("periods", JSONArray(options))
        val selected = selectSnapshotPeriod(options, periodId, simulationPeriod)
        if (selected == null) return@coroutineScope snapshot.put("institution", institution.await())
        val termPeriod = AcademicPeriod.from(selected)
        val selectedId = termPeriod.id
        val first = selected.text("fecha_inicio")?.let(LocalDate::parse)
        val last = selected.text("fecha_fin")?.let(LocalDate::parse)
        val anchor = focus ?: todayInEcuador()
        val monday = when {
            first != null && anchor < first -> first
            last != null && anchor > last -> last
            else -> anchor
        }.monday()
        val start = monday.minusWeeks(2)
        val end = monday.plusWeeks(2).minusDays(1)
        val costa = termPeriod.model == AssessmentModel.COSTA_2027
        val ownAssignments = async {
            fetch {
                api.read("asignaciones_docente", token, mapOf(
                    "select" to "id_asignacion,curso_id,paralelo_id,asignatura_id,periodo_id,curso:cursos(nombre,nivel),paralelo:paralelos(nombre),materia:asignaturas(nombre,codigo)",
                    "docente_id" to "eq.${identity.teacherId}", "periodo_id" to "eq.$selectedId", "activo" to "eq.true",
                    "order" to "id_asignacion.asc",
                ))
            }
        }
        val gradeAssignments = async {
            if (costa) {
                val tutors = fetch {
                    api.read("tutores_curso", token, mapOf(
                        "select" to "curso_id,paralelo_id,curso:cursos(nombre,nivel),paralelo:paralelos(nombre)",
                        "periodo_id" to "eq.$selectedId", "order" to "curso_id.asc,paralelo_id.asc"))
                }
                costaAssignments(selectedId, ownAssignments.await(), tutors)
            } else ownAssignments.await()
        }
        val trimesters = async {
            fetch { api.read("trimestres", token, mapOf("select" to "id_trimestre,numero,nombre,fecha_inicio,fecha_fin",
                "periodo_id" to "eq.$selectedId", "order" to "numero.asc,id_trimestre.asc")) }
        }
        val history = async {
            fetch { api.read("historial_documental", token, mapOf("select" to "id,creado_en,tipo,accion,documento",
                "usuario_id" to "eq.${identity.accountId}", "tipo" to "eq.boletin", "order" to "creado_en.desc,id.desc")) }
        }
        val weeks = async {
            val rpc = if (access.scoped) "consultar_agenda_android" else "consultar_horario"
            fetch { api.rpcRows(rpc, jsonObject("p_periodo" to selectedId, "p_desde" to start.toString(),
                "p_hasta" to end.toString()), token) }
        }
        val attendanceTutors = async {
            if (access.scoped) fetch { api.rpcRows("tutorias_asistencia_android", jsonObject("p_periodo" to selectedId), token) }
            else emptyList()
        }
        val rosters = async {
            val distinct = gradeAssignments.await().groupBy { row ->
                val context = AssignmentContext.from(row)
                if (row.optBoolean("solo_cuaderno")) context.copy(subject = null) else context
            }
            val rows = distinct.keys.map { context ->
                async {
                    val args = context.arguments(selectedId)
                    val roster = fetch {
                        if (context.subject == null) api.rpcRows("nomina_civica_costa", args, token).mapNotNull { student ->
                            val id = student.rows("matriculas").firstOrNull()?.text("id_matricula") ?: return@mapNotNull null
                            jsonObject("id" to id, "nombre" to "${student.getString("apellidos")}, ${student.getString("nombres")}",
                                "editable" to true)
                        } else api.rpcRows("listar_nomina_asistencia", args, token)
                    }
                    context to JSONArray(roster)
                }
            }.awaitAll().toMap()
            JSONObject().apply {
                distinct.forEach { (context, grouped) ->
                    grouped.forEach { put(it.getString("id_asignacion"), rows.getValue(context)) }
                }
            }
        }
        val stored = async {
            val contexts = ownAssignments.await().associate { it.getString("id_asignacion") to AssignmentContext.from(it) }
            loadByAssignment("sesiones_asistencia", token, selectedId, contexts,
                "id,fecha,hora,trimestre_id,revision,tema,marcas_asistencia(matricula_id,estado,observacion)", "fecha.asc,hora.asc,id.asc")
        }
        val sheets = async {
            val columns = "trimestre_id,insumos,notas,revision,mejoras,proyecto_individual" +
                if (costa) ",parciales_formativos,observaciones_parciales" else ""
            val contexts = gradeAssignments.await().mapNotNull { row ->
                val context = AssignmentContext.from(row)
                val behavior = costa && context.subject == BEHAVIOR_SUBJECT
                if (behavior && !row.optBoolean("civica_acceso")) null
                else row.getString("id_asignacion") to if (behavior) context.copy(subject = CIVICS_SUBJECT) else context
            }.toMap()
            loadByAssignment("cuadernos_por_insumos", token, selectedId, contexts, columns,
                "curso_id.asc,paralelo_id.asc,asignatura_id.asc,trimestre_id.asc")
        }
        val projects = async {
            if (!costa) return@async JSONObject()
            val terms = trimesters.await()
            val rows = gradeAssignments.await().filter { a ->
                NotebookContract.from(a.getString("curso_id"), a.getString("asignatura_id")) == NotebookContract.PROJECT
            }.map { a ->
                async {
                    val context = AssignmentContext.from(a)
                    val projectsByTerm = terms.map { term ->
                        async {
                            val termId = term.getString("id_trimestre")
                            val project = try {
                                fetch { api.rpc("consultar_proyecto_interdisciplinar",
                                    context.arguments(selectedId).put("p_trimestre", termId), token) }
                            } catch (failure: SupabaseFailure) {
                                if (failure.status == 401) throw failure
                                jsonObject("unavailable" to true)
                            }
                            termId to project
                        }
                    }.awaitAll().toMap()
                    a.getString("id_asignacion") to JSONObject(projectsByTerm)
                }
            }.awaitAll().toMap()
            JSONObject(rows)
        }
        snapshot.put("institution", institution.await()).put("period", selected).put("firstWeek", start.toString())
            .put("assignments", JSONArray(gradeAssignments.await()))
            .put("terms", JSONArray(trimesters.await())).put("classes", JSONArray(weeks.await()))
            .put("rosters", rosters.await()).put("attendance", stored.await()).put("sheets", sheets.await())
            .put("history", JSONArray(history.await())).put("projects", projects.await())
            .put("scopedAgenda", access.scoped).put("attendanceTutors", JSONArray(attendanceTutors.await()))
    }

    suspend fun changedNotebook(access: TeacherAccess, snapshot: AcademicData, assignment: String, term: Trimester): JSONObject? {
        val period = snapshot.periodId ?: return null
        val group = snapshot.groupContext(assignment) ?: return null
        val termId = snapshot.termId(term) ?: return null
        val context = AssignmentContext.from(group)
        val subject = if (context.subject == BEHAVIOR_SUBJECT) CIVICS_SUBJECT else context.subject
        val filters = mapOf("periodo_id" to "eq.$period", "curso_id" to "eq.${context.course}",
            "paralelo_id" to "eq.${context.parallel}", "asignatura_id" to "eq.$subject", "trimestre_id" to "eq.$termId")
        val token = access.token
        val stored = snapshot.sheet(assignment, term)
        val head = api.read("cuadernos_por_insumos", token, filters + ("select" to "revision")).singleOrNull()
        if (head?.optInt("revision") == stored?.optInt("revision")) return null
        val costa = snapshot.period?.model == AssessmentModel.COSTA_2027
        val columns = "trimestre_id,insumos,notas,revision,mejoras,proyecto_individual" +
            if (costa) ",parciales_formativos,observaciones_parciales" else ""
        val remote = if (head == null) null else api.read("cuadernos_por_insumos", token, filters + ("select" to columns)).singleOrNull()
        val next = JSONObject(snapshot.raw.toString())
        val sheets = next.getJSONObject("sheets")
        for (row in next.rows("assignments")) {
            val sibling = AssignmentContext.from(row)
            val subjectKey = if (sibling.subject == BEHAVIOR_SUBJECT) CIVICS_SUBJECT else sibling.subject
            if (sibling.course != context.course || sibling.parallel != context.parallel || subjectKey != subject) continue
            val key = row.getString("id_asignacion")
            val retained = sheets.rows(key).filter { it.text("trimestre_id") != termId }
            sheets.put(key, JSONArray(retained + listOfNotNull(remote)))
        }
        if (costa && NotebookContract.from(context.course, checkNotNull(subject)) == NotebookContract.PROJECT) {
            val project = try {
                api.rpc("consultar_proyecto_interdisciplinar", context.arguments(period).put("p_trimestre", termId), token)
            } catch (failure: SupabaseFailure) {
                if (failure.status != 403 && failure.status != 404) throw failure
                jsonObject("unavailable" to true)
            }
            next.optJSONObject("projects")?.optJSONObject(assignment)?.put(termId, project ?: JSONObject.NULL)
        }
        // A focused read does not renew the offline validity of the entire snapshot.
        return next
    }

    private suspend fun loadByAssignment(
        table: String, token: String, period: String, contexts: Map<String, AssignmentContext>,
        columns: String, order: String,
    ): JSONObject = coroutineScope {
        val rows = contexts.values.distinct().chunked(12).map { batch ->
            async {
                fetch {
                    api.read(table, token, mapOf(
                        "select" to "curso_id,paralelo_id,asignatura_id,$columns", "periodo_id" to "eq.$period",
                        "or" to batch.joinToString(",", "(", ")") { it.filter() }, "order" to order,
                    ))
                }
            }
        }.awaitAll().flatten().groupBy(AssignmentContext::from)
        JSONObject().apply {
            contexts.forEach { (id, context) -> put(id, JSONArray(rows[context].orEmpty())) }
        }
    }

    private data class AssignmentContext(val course: String, val parallel: String, val subject: String?) {
        fun arguments(period: String) = jsonObject("p_periodo" to period, "p_curso" to course, "p_paralelo" to parallel).apply {
            subject?.let { put("p_asignatura", it) }
        }

        fun filter() = "and(curso_id.eq.${literal(course)},paralelo_id.eq.${literal(parallel)},asignatura_id.eq.${literal(checkNotNull(subject))})"

        private fun literal(value: String) = "\"${value.replace("\\", "\\\\").replace("\"", "\\\"")}\""

        companion object {
            fun from(row: JSONObject) = AssignmentContext(row.getString("curso_id"), row.getString("paralelo_id"),
                row.getString("asignatura_id"))
        }
    }

    private fun costaAssignments(period: String, assignments: List<JSONObject>, tutorRows: List<JSONObject>): List<JSONObject> {
        val tutors = tutorRows.filter { it.optJSONObject("curso") != null && it.optJSONObject("paralelo") != null }
        fun group(a: JSONObject) = a.getString("curso_id") to a.getString("paralelo_id")
        val civics = (assignments.filter { it.text("asignatura_id") == CIVICS_SUBJECT } + tutors).distinctBy(::group)
        val allowed = civics.map(::group).toSet()
        val existing = assignments.map { group(it) to it.getString("asignatura_id") }.toSet()
        val gradeOnly = civics.flatMap { row ->
            val (course, parallel) = group(row)
            listOf(CIVICS_SUBJECT to "Cívica y Acompañamiento Integral en el Aula", BEHAVIOR_SUBJECT to "Comportamiento")
                .filter { (subject, _) -> group(row) to subject !in existing }
                .map { (subject, title) ->
                    jsonObject("id_asignacion" to "cuaderno:$course/$parallel/$subject", "curso_id" to course,
                        "paralelo_id" to parallel, "asignatura_id" to subject, "periodo_id" to period, "curso" to row.getJSONObject("curso"),
                        "paralelo" to row.getJSONObject("paralelo"), "materia" to jsonObject("nombre" to title, "codigo" to title.take(3)),
                        "solo_cuaderno" to true, "civica_acceso" to true)
                }
        }
        return assignments.map { row ->
            JSONObject(row.toString()).put("civica_acceso", group(row) in allowed)
        } + gradeOnly
    }
}

internal fun defaultAcademicPeriod(options: List<JSONObject>): JSONObject? =
    options.firstOrNull { it.text("estado") == "activo" } ?: options.firstOrNull()


internal fun selectSnapshotPeriod(options: List<JSONObject>, requested: String?, simulation: String?): JSONObject? {
    if (requested != null) return options.singleOrNull { it.text("id_periodo") == requested }
        ?: throw AccessDenied("El período seleccionado no está disponible para esta sesión.")
    return if (simulation == null) defaultAcademicPeriod(options) else options.singleOrNull {
        it.text("id_periodo") == simulation && it.text("modelo_evaluacion") == AssessmentModel.COSTA_2027.wire
    }
}
