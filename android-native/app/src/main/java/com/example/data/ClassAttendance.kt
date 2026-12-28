package com.example.data

import com.example.auth.AccessDenied
import com.example.data.remote.jsonObject
import com.example.data.remote.text
import com.example.model.PrototypeAttendanceStatus
import com.example.model.ScheduleSlot
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

// The outbox retains the historical RPC name so existing encrypted edits keep their identity.
internal const val CLASS_ATTENDANCE_RPC = "guardar_asistencia_horario"

internal fun AcademicData.classAttendanceIdentity(slot: ScheduleSlot): String {
    val group = slot.assignment?.courseId
    val subject = slot.assignment?.id?.let(::groupContext)?.text("asignatura_id")
    return JSONArray(listOf(periodId, group, subject, slot.date, slot.periodNumber)).toString()
}

internal fun AcademicData.classAttendanceWrite(
    slot: ScheduleSlot,
    statuses: Map<String, PrototypeAttendanceStatus>,
    notes: Map<String, String>,
    newId: () -> String = { UUID.randomUUID().toString() },
): JSONObject {
    if (!slot.enabled || !slot.ownClass || slot.blockId == null) throw AccessDenied("Esta clase está disponible para consulta.")
    val session = session(slot)
    if (slot.sessionId != null && session == null) throw AccessDenied("Actualiza la asistencia para confirmar la revisión de esta sesión.")
    val previous = session?.rows("marcas_asistencia")?.associateBy { it.getString("matricula_id") }.orEmpty()
    val eligible = studentsForSlot(slot).filter { it.enrolled }.map { it.id }.toSet()
    val marks = JSONObject()
    statuses.filterKeys { it in eligible }.forEach { (id, status) ->
        val note = notes[id].orEmpty().trim()
        require(note.codePointCount(0, note.length) <= 160) { "La observación admite hasta 160 caracteres." }
        val saved = previous[id]
        if (saved?.text("estado") != status.code || saved?.text("observacion").orEmpty() != note)
            marks.put(id, jsonObject("estado" to status.code, "observacion" to note))
    }
    if (marks.length() == 0) throw AccessDenied("No hay marcas nuevas para guardar en esta clase.")
    return jsonObject("p_bloque" to slot.blockId, "p_fecha" to slot.date,
        "p_id" to (session?.text("id") ?: newId()), "p_accion" to if (session == null) "crear" else "marcar",
        "p_revision" to (session?.getInt("revision") ?: 0), "p_marcas" to marks)
}
