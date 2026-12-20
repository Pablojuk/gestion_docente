package com.example.model

import androidx.compose.runtime.Immutable

enum class ReportType(val label: String, val isQualitative: Boolean = false) {
    BOLETIN_TRIMESTRAL("Boletín trimestral de calificaciones"),
    BOLETIN_ANUAL("Boletín anual de calificaciones"),
    ASISTENCIA_TRIMESTRAL("Reporte de asistencia trimestral"),
    ASISTENCIA_ANUAL("Reporte de asistencia anual"),
    REPORTE_CUALITATIVO("Reporte cualitativo", isQualitative = true),
    INFORME_DESARROLLO("Informe de desarrollo y aprendizaje", isQualitative = true),
    INFORME_CONSOLIDADO("Informe consolidado de desarrollo", isQualitative = true)
}

enum class HistoryFilter(val label: String) {
    ALL("Todos"),
    BOLETINES("Boletines"),
    CERTIFICADOS("Certificados")
}

@Immutable
data class ShareLinkState(
    val isActive: Boolean = false,
    val url: String = "",
    val createdAtLabel: String = "",
)

@Immutable
data class GeneratedDocumentRecord(
    val id: String,
    val title: String,
    val typeLabel: String,
    val isCertificateQuery: Boolean,
    val dateLabel: String,
    val targetLabel: String,
    val periodLabel: String,
    val actionLabel: String,
    val courseId: String,
    val studentId: String? = null,
    val reportType: ReportType = ReportType.BOLETIN_TRIMESTRAL,
    val reportPeriod: ReportPeriod = ReportPeriod.T1,
    val pdfFilePath: String? = null
)
