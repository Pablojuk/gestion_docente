package com.example.data.remote

import org.json.JSONObject

internal enum class AnnualStatus(val label: String) {
    DRAFT("Cierre ordinario pendiente"),
    REMEDIAL("Supletorios abiertos"),
    CLOSED("Cierre definitivo"),
}

internal data class AnnualGrade(
    val id: String,
    val name: String,
    val trimester1: Int?,
    val trimester2: Int?,
    val trimester3: Int?,
    val average: Int?,
    val remedial: Int?,
    val absent: Boolean,
    val final: Int?,
) {
    val eligible get() = average != null && average in 401..699

    fun status(middleSchool: Boolean) = when {
        average == null -> "Cierre incompleto"
        average >= 700 -> "Aprobó directamente"
        !eligible -> if (middleSchool) "Revisión de Junta" else "Fuera del rango de supletorio"
        absent -> "No rindió"
        remedial == null -> "Pendiente de supletorio"
        remedial >= 700 -> "Aprobó en supletorio"
        middleSchool -> "No alcanzó el mínimo · Revisión de Junta"
        else -> "No alcanzó el mínimo"
    }
}

internal data class AnnualGradebook(
    val status: AnnualStatus,
    val revision: Int,
    val editable: Boolean,
    val middleSchool: Boolean,
    val qualitativeScale: Boolean,
    val grades: List<AnnualGrade>,
) {
    val allowsRemedial get() = editable && status == AnnualStatus.REMEDIAL
}

internal fun JSONObject.annualGradebook(course: String, qualitativeScale: Boolean): AnnualGradebook {
    val status = when (getString("estado")) {
        "borrador" -> AnnualStatus.DRAFT
        "supletorios" -> AnnualStatus.REMEDIAL
        "cerrado" -> AnnualStatus.CLOSED
        else -> error("Estado de cierre desconocido")
    }
    return AnnualGradebook(status, getInt("revision"), getBoolean("editable"), course in setOf("CUR-001", "CUR-002", "CUR-003"),
        qualitativeScale, getJSONArray("filas").objects().map { row ->
            fun score(key: String) = (row.opt(key) as? Number)?.toInt()
            AnnualGrade(row.getString("id"), row.getString("nombre"), score("t1"), score("t2"), score("t3"),
                score("promedio"), score("supletorio"), row.opt("supletorio") == "NR", score("definitiva"))
        })
}

private val remedialNumber = Regex("^(?:[0-9](?:[.,][0-9]{1,2})?|10(?:[.,]0{1,2})?)$")

internal fun validRemedial(text: String) =
    text.isBlank() || text == "NR" || remedialNumber.matches(text.trim())

internal fun remedialValue(text: String): Any {
    require(validRemedial(text))
    return when {
        text.isBlank() -> JSONObject.NULL
        text == "NR" -> text
        else -> text.trim().replace(',', '.').toBigDecimal().movePointRight(2).intValueExact()
    }
}
