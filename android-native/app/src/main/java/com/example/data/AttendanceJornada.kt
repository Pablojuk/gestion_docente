package com.example.data

import com.example.data.remote.jsonObject
import com.example.data.remote.text
import com.example.model.PrototypeAttendanceStatus
import java.time.LocalDate
import org.json.JSONObject

internal data class AttendanceGroup(val course: String, val parallel: String, val label: String, val tutor: Boolean) {
    val key get() = "$course/$parallel"
}

internal data class DayAbsenceSelection(
    val group: AttendanceGroup, val enrollment: String, val date: LocalDate,
) {
    fun arguments(action: String) = jsonObject(
        "p_matricula" to enrollment, "p_fecha" to date.toString(), "p_accion" to action,
    )
}

internal data class DayAttendanceMark(val code: String, val note: String) {
    val label get() = PrototypeAttendanceStatus.entries.firstOrNull { it.code == code }?.label ?: code
}

internal data class DayAttendanceSession(val id: String, val ordinal: Int, val subject: String, val previous: DayAttendanceMark?)

internal data class DayAbsenceEvent(val id: String, val role: String, val registered: String, val reverted: Boolean, val sessions: Int) {
    companion object {
        fun from(row: JSONObject) = DayAbsenceEvent(row.getString("id"), row.getString("rol"), row.getString("registrada_en"),
            row.text("revertida_en") != null, row.getInt("sesiones"))
    }
}

internal data class DayAbsencePreview(
    val selection: DayAbsenceSelection, val revision: String, val scope: String, val sessions: List<DayAttendanceSession>,
) {
    fun replacements(mark: DayAttendanceMark) = sessions.count { it.previous != null && it.previous != mark }
    fun changes(mark: DayAttendanceMark) = sessions.any { it.previous != mark }

    fun confirmation(mark: DayAttendanceMark, replace: Boolean): JSONObject {
        require(mark.code in setOf("FI", "FJ") && mark.note.codePointCount(0, mark.note.length) <= 160)
        require(changes(mark) && (replacements(mark) == 0 || replace))
        return selection.arguments("registrar").put("p_revision", revision).put("p_estado", mark.code)
            .put("p_observacion", mark.note).put("p_confirmar", replace)
    }

    companion object {
        fun from(selection: DayAbsenceSelection, row: JSONObject) = DayAbsencePreview(
            selection, row.getString("revision"), row.getString("alcance"), row.rows("sesiones").map {
                DayAttendanceSession(it.getString("sesion"), it.getInt("hora"), it.getString("asignatura"),
                    it.optJSONObject("anterior")?.let { mark -> DayAttendanceMark(mark.getString("estado"), mark.optString("observacion")) })
            },
        )
    }
}

internal data class DayAbsenceDetails(val preview: DayAbsencePreview, val history: List<DayAbsenceEvent>)
