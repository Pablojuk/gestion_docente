package com.example.data.remote

import com.example.auth.AccessDenied
import com.example.auth.TeacherAccess
import com.example.data.AcademicPeriod
import com.example.data.AssessmentModel
import com.example.data.todayInEcuador
import java.time.temporal.TemporalAdjusters
import java.time.DayOfWeek
import org.json.JSONArray
import org.json.JSONObject
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope

internal class AcademicRemote(private val api: SupabaseApi) {
    suspend fun periods(token: String) = api.read("periodos_lectivos", token, mapOf(
        "select" to "id_periodo,anio_inicio,anio_fin,fecha_inicio,fecha_fin,estado,porcentaje_proyecto,modelo_evaluacion",
        "order" to "fecha_inicio.desc,id_periodo.asc",
    ))

    suspend fun snapshot(access: TeacherAccess, periodId: String? = null): JSONObject = coroutineScope {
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
        val today = todayInEcuador()
        val monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
        val start = monday.minusWeeks(2)
        val end = monday.plusWeeks(2).minusDays(1)
        val assignments = api.read("asignaciones_docente", token, mapOf(
            "select" to "id_asignacion,curso_id,paralelo_id,asignatura_id,periodo_id,curso:cursos(nombre,nivel),paralelo:paralelos(nombre),materia:asignaturas(nombre,codigo)",
            "docente_id" to "eq.${identity.teacherId}", "periodo_id" to "eq.$selectedId", "activo" to "eq.true", "order" to "id_asignacion.asc",
        ))
        val trimesters = async { api.read("trimestres", token, mapOf("select" to "id_trimestre,numero,nombre,fecha_inicio,fecha_fin",
            "periodo_id" to "eq.$selectedId", "order" to "numero.asc,id_trimestre.asc")) }
        val history = async { api.read("historial_documental", token, mapOf("select" to "id,creado_en,tipo,accion,documento",
            "usuario_id" to "eq.${identity.accountId}", "tipo" to "eq.boletin", "order" to "creado_en.desc,id.desc")) }
        val weeks = async {
            if (assignments.isEmpty()) emptyList() else api.rpcRows("consultar_horario",
                jsonObject("p_periodo" to selectedId, "p_desde" to start.toString(), "p_hasta" to end.toString()), token)
        }
        val rosters = async {
            val result = JSONObject()
            assignments.forEach { assignment ->
                result.put(assignment.getString("id_asignacion"), JSONArray(api.rpcRows("listar_nomina_asistencia", jsonObject(
                    "p_periodo" to selectedId, "p_curso" to assignment.getString("curso_id"),
                    "p_paralelo" to assignment.getString("paralelo_id"), "p_asignatura" to assignment.getString("asignatura_id"),
                ), token)))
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
            assignments.forEach { a ->
                result.put(a.getString("id_asignacion"), JSONArray(api.read("cuadernos_por_insumos", token, mapOf(
                    "select" to columns, "periodo_id" to "eq.$selectedId",
                    "curso_id" to "eq.${a.getString("curso_id")}", "paralelo_id" to "eq.${a.getString("paralelo_id")}",
                    "asignatura_id" to "eq.${a.getString("asignatura_id")}", "order" to "trimestre_id.asc",
                ))))
            }
            result
        }
        snapshot.put("period", selected).put("firstWeek", start.toString()).put("assignments", JSONArray(assignments))
            .put("terms", JSONArray(trimesters.await())).put("classes", JSONArray(weeks.await()))
            .put("rosters", rosters.await()).put("attendance", stored.await()).put("sheets", sheets.await())
            .put("history", JSONArray(history.await()))
    }
}

internal fun defaultAcademicPeriod(options: List<JSONObject>): JSONObject? =
    options.firstOrNull { it.text("estado") == "activo" } ?: options.firstOrNull()
