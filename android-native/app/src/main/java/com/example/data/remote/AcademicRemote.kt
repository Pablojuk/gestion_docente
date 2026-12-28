package com.example.data.remote

import com.example.auth.AccessDenied
import com.example.auth.TeacherAccess
import com.example.data.AcademicPeriod
import com.example.data.AssessmentModel
import com.example.data.BEHAVIOR_SUBJECT
import com.example.data.CIVICS_SUBJECT
import com.example.data.NotebookContract
import com.example.data.monday
import com.example.data.rows
import java.time.LocalDate
import com.example.data.todayInEcuador
import org.json.JSONArray
import org.json.JSONObject
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope

internal class AcademicRemote(private val api: SupabaseApi) {
    suspend fun periods(token: String) = api.read("periodos_lectivos", token, mapOf(
        "select" to "id_periodo,anio_inicio,anio_fin,fecha_inicio,fecha_fin,estado,porcentaje_proyecto,modelo_evaluacion",
        "order" to "fecha_inicio.desc,id_periodo.asc",
    ))

    suspend fun snapshot(access: TeacherAccess, periodId: String? = null, focus: LocalDate? = null): JSONObject = coroutineScope {
        val token = access.token
        val identity = access.identity
        val catalog = async { periods(token) }
        val institution = async {
            api.read("institucion", token, mapOf("select" to "nombre,codigo_amie,jornada,canton,parroquia,provincia",
                "singleton" to "eq.true", "order" to "id_institucion.asc")).singleOrNull()
        }
        val snapshot = jsonObject("identity" to jsonObject("owner" to identity.accountId, "teacher" to identity.teacherId,
            "email" to identity.email, "name" to identity.name), "institution" to institution.await(),
            "updated" to System.currentTimeMillis())
        val options = catalog.await()
        snapshot.put("periods", JSONArray(options))
        val selected = if (periodId == null) defaultAcademicPeriod(options) else {
            options.singleOrNull { it.text("id_periodo") == periodId }
                ?: throw AccessDenied("El período seleccionado no está disponible para esta sesión.")
        }
        if (selected == null) return@coroutineScope snapshot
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
        val assignments = api.read("asignaciones_docente", token, mapOf(
            "select" to "id_asignacion,curso_id,paralelo_id,asignatura_id,periodo_id,curso:cursos(nombre,nivel),paralelo:paralelos(nombre),materia:asignaturas(nombre,codigo)",
            "docente_id" to "eq.${identity.teacherId}", "periodo_id" to "eq.$selectedId", "activo" to "eq.true", "order" to "id_asignacion.asc",
        ))
        val costa = termPeriod.model == AssessmentModel.COSTA_2027
        val gradeAssignments = if (costa) costaAssignments(token, selectedId, assignments) else assignments
        val trimesters = async { api.read("trimestres", token, mapOf("select" to "id_trimestre,numero,nombre,fecha_inicio,fecha_fin",
            "periodo_id" to "eq.$selectedId", "order" to "numero.asc,id_trimestre.asc")) }
        val history = async { api.read("historial_documental", token, mapOf("select" to "id,creado_en,tipo,accion,documento",
            "usuario_id" to "eq.${identity.accountId}", "tipo" to "eq.boletin", "order" to "creado_en.desc,id.desc")) }
        val weeks = async {
            val rpc = if (access.scoped) "consultar_agenda_android" else "consultar_horario"
            api.rpcRows(rpc, jsonObject("p_periodo" to selectedId, "p_desde" to start.toString(),
                "p_hasta" to end.toString()), token)
        }
        val attendanceTutors = async {
            if (access.scoped) api.rpcRows("tutorias_asistencia_android", jsonObject("p_periodo" to selectedId), token)
            else emptyList()
        }
        val rosters = async {
            val result = JSONObject()
            val civics = mutableMapOf<Pair<String, String>, List<JSONObject>>()
            gradeAssignments.forEach { a ->
                val course = a.getString("curso_id")
                val parallel = a.getString("paralelo_id")
                val subject = a.getString("asignatura_id")
                val args = jsonObject("p_periodo" to selectedId, "p_curso" to course, "p_paralelo" to parallel)
                val rows = if (a.optBoolean("solo_cuaderno")) {
                    civics.getOrPut(course to parallel) {
                        api.rpcRows("nomina_civica_costa", args, token).mapNotNull { student ->
                            val id = student.rows("matriculas").firstOrNull()?.text("id_matricula") ?: return@mapNotNull null
                            jsonObject("id" to id, "nombre" to "${student.getString("apellidos")}, ${student.getString("nombres")}",
                                "editable" to true)
                        }
                    }
                } else api.rpcRows("listar_nomina_asistencia", args.put("p_asignatura", subject), token)
                result.put(a.getString("id_asignacion"), JSONArray(rows))
            }
            result
        }
        val stored = async {
            val result = JSONObject()
            assignments.forEach { a ->
                val context = mapOf("periodo_id" to "eq.$selectedId", "curso_id" to "eq.${a.getString("curso_id")}",
                    "paralelo_id" to "eq.${a.getString("paralelo_id")}", "asignatura_id" to "eq.${a.getString("asignatura_id")}")
                result.put(a.getString("id_asignacion"), JSONArray(api.read("sesiones_asistencia", token, context + mapOf(
                    "select" to "id,fecha,hora,trimestre_id,revision,tema,marcas_asistencia(matricula_id,estado,observacion)",
                    "order" to "fecha.asc,hora.asc,id.asc",
                ))))
            }
            result
        }
        val sheets = async {
            val result = JSONObject()
            val columns = "trimestre_id,insumos,notas,revision,mejoras,proyecto_individual" +
                if (termPeriod.model == AssessmentModel.COSTA_2027) ",parciales_formativos,observaciones_parciales" else ""
            val byContext = mutableMapOf<List<String>, List<JSONObject>>()
            gradeAssignments.forEach { a ->
                val subject = a.getString("asignatura_id")
                val course = a.getString("curso_id")
                val parallel = a.getString("paralelo_id")
                if (costa && subject == BEHAVIOR_SUBJECT && !a.optBoolean("civica_acceso")) return@forEach
                val canonicalSubject = if (costa && subject == BEHAVIOR_SUBJECT) CIVICS_SUBJECT else subject
                val rows = byContext.getOrPut(listOf(course, parallel, canonicalSubject)) {
                    api.read("cuadernos_por_insumos", token, mapOf(
                        "select" to columns, "periodo_id" to "eq.$selectedId",
                        "curso_id" to "eq.$course", "paralelo_id" to "eq.$parallel",
                        "asignatura_id" to "eq.$canonicalSubject", "order" to "trimestre_id.asc",
                    ))
                }
                result.put(a.getString("id_asignacion"), JSONArray(rows))
            }
            result
        }
        val projects = async {
            val result = JSONObject()
            if (costa) for (a in gradeAssignments) {
                val course = a.getString("curso_id")
                val subject = a.getString("asignatura_id")
                if (NotebookContract.from(course, subject) != NotebookContract.PROJECT) continue
                val byTerm = JSONObject()
                for (term in trimesters.await()) {
                    val termId = term.getString("id_trimestre")
                    try {
                        byTerm.put(termId, api.rpc("consultar_proyecto_interdisciplinar", jsonObject(
                            "p_periodo" to selectedId, "p_trimestre" to termId, "p_curso" to course,
                            "p_paralelo" to a.getString("paralelo_id"), "p_asignatura" to subject), token))
                    } catch (failure: SupabaseFailure) {
                        if (failure.status == 401) throw failure
                        byTerm.put(termId, jsonObject("unavailable" to true))
                    }
                }
                result.put(a.getString("id_asignacion"), byTerm)
            }
            result
        }
        snapshot.put("period", selected).put("firstWeek", start.toString()).put("assignments", JSONArray(gradeAssignments))
            .put("terms", JSONArray(trimesters.await())).put("classes", JSONArray(weeks.await()))
            .put("rosters", rosters.await()).put("attendance", stored.await()).put("sheets", sheets.await())
            .put("history", JSONArray(history.await())).put("projects", projects.await())
            .put("scopedAgenda", access.scoped).put("attendanceTutors", JSONArray(attendanceTutors.await()))
    }

    private suspend fun costaAssignments(token: String, period: String, assignments: List<JSONObject>): List<JSONObject> {
        val tutors = api.read("tutores_curso", token, mapOf("select" to "curso_id,paralelo_id,curso:cursos(nombre,nivel),paralelo:paralelos(nombre)",
            "periodo_id" to "eq.$period", "order" to "curso_id.asc,paralelo_id.asc")).filter {
            it.optJSONObject("curso") != null && it.optJSONObject("paralelo") != null
        }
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
