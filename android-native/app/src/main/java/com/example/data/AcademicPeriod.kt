package com.example.data

import com.example.BuildConfig
import com.example.data.remote.text
import org.json.JSONObject

internal val qaSimulationPeriod = BuildConfig.QA_SIMULATION_PERIOD.ifBlank { null }

internal fun List<AcademicPeriod>.selectablePeriods(only: String? = qaSimulationPeriod, includeAttendanceQa: Boolean = false) =
    if (only == null) this else filter {
        (it.id == only && it.model == AssessmentModel.COSTA_2027) ||
            (includeAttendanceQa && it.id == "PER-2026-2027" && it.status == "activo")
    }

internal enum class AssessmentModel(val wire: String?, val label: String) {
    TRADITIONAL("vigente", "Modelo anterior"),
    COSTA_2027("costa_2027", "Modelo Costa 2027"),
    UNKNOWN(null, "Modelo sin confirmar");

    companion object {
        fun from(wire: String?) = entries.firstOrNull { it.wire == wire } ?: UNKNOWN
    }
}

internal data class AcademicPeriod(
    val id: String,
    val startYear: Int,
    val endYear: Int,
    val status: String?,
    val model: AssessmentModel,
) {
    val schoolYear get() = "$startYear – $endYear"
    private val statusLabel get() = when (status) {
        "activo" -> "Activo"
        "planificado" -> "Planificado"
        "cerrado" -> "Cerrado"
        else -> "Estado sin confirmar"
    }
    val label get() = "$schoolYear · ${model.label} · $statusLabel"
    val admitsChanges get() = status == "activo" || status == "planificado"

    fun allowsLegacyGradeWrite(contract: NotebookContract) = admitsChanges && contract.rpc != null && when (model) {
        AssessmentModel.TRADITIONAL -> true
        AssessmentModel.COSTA_2027 -> contract != NotebookContract.CIVICS && !contract.usesCostaPartials
        AssessmentModel.UNKNOWN -> false
    }

    companion object {
        fun from(row: JSONObject) = AcademicPeriod(row.getString("id_periodo"), row.getInt("anio_inicio"),
            row.getInt("anio_fin"), row.text("estado"), AssessmentModel.from(row.text("modelo_evaluacion")))
    }
}
