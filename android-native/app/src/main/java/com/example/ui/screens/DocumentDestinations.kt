package com.example.ui.screens

import androidx.annotation.DrawableRes
import com.example.R
import com.example.model.AppScreen

internal data class DocumentDestination(
    val screen: AppScreen,
    val title: String,
    val description: String,
    @DrawableRes val icon: Int,
    val homeTag: String,
    val moreTag: String,
)

internal val documentDestinations = listOf(
    DocumentDestination(AppScreen.BOLETINES_PDF, "Boletines PDF", "Boletines trimestrales y anuales",
        R.drawable.ic_doc_report, "doc_boletines_pdf", "mas_boletines"),
    DocumentDestination(AppScreen.CERTIFICADOS, "Certificados", "Consulta y emisión institucional",
        R.drawable.ic_doc_report, "doc_certificados", "mas_certificados"),
    DocumentDestination(AppScreen.REPORTE_NOTAS, "Reporte de notas", "Por estudiante, asignatura y corte",
        R.drawable.ic_doc_detail, "doc_reporte_notas", "mas_reporte_notas"),
    DocumentDestination(AppScreen.HISTORIAL_DOCUMENTAL, "Historial documental", "Registro de documentos generados",
        R.drawable.ic_doc_history, "doc_historial", "mas_historial"),
)
