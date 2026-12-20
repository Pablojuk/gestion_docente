package com.example.data.remote

import com.example.data.rows
import org.json.JSONArray
import org.json.JSONObject

internal fun attendanceWasSaved(owner: String, write: JSONObject, row: JSONObject): Boolean {
    if (!sameRevisionAndAuthor(owner, write, row) || write.text("p_id") != row.text("id") ||
        write.text("p_fecha") != row.text("fecha")) return false
    val expected = write.getJSONObject("p_marcas")
    val marks = row.rows("marcas_asistencia").associateBy { it.getString("matricula_id") }
    return expected.length() > 0 && expected.keys().asSequence().all { student ->
        val stored = marks[student] ?: return@all false
        val mark = expected.getJSONObject(student)
        stored.text("estado") == mark.text("estado") && stored.text("observacion") == mark.text("observacion")
    }
}

internal fun notebookWasSaved(owner: String, write: JSONObject, row: JSONObject): Boolean {
    if (!sameRevisionAndAuthor(owner, write, row)) return false
    return listOf("insumos", "notas", "mejoras", "proyecto_individual").all { column ->
        val parameter = "p_$column"
        !write.has(parameter) || equalJson(write.opt(parameter), row.opt(column))
    }
}

private fun sameRevisionAndAuthor(owner: String, write: JSONObject, row: JSONObject): Boolean =
    row.text("actualizado_por") == owner && row.optInt("revision", -1) == write.getInt("p_revision") + 1

private fun equalJson(left: Any?, right: Any?): Boolean = when {
    left is JSONObject && right is JSONObject -> left.length() == right.length() &&
        left.keys().asSequence().all { key -> right.has(key) && equalJson(left.opt(key), right.opt(key)) }
    left is JSONArray && right is JSONArray -> left.length() == right.length() &&
        (0 until left.length()).all { index -> equalJson(left.opt(index), right.opt(index)) }
    left is Number && right is Number -> left.toString().toBigDecimal().compareTo(right.toString().toBigDecimal()) == 0
    else -> left == right
}
