package com.example.model

import androidx.compose.runtime.Immutable
import java.util.Locale

enum class GradebookProfileType(
    val shortLabel: String,
    val fullLabel: String,
    val description: String,
    val isNumeric: Boolean
) {
    QUANTITATIVE(
        shortLabel = "Numérico",
        fullLabel = "Cuaderno numérico",
        description = "Cuaderno numérico institucional.",
        isNumeric = true
    ),
    EGB_ELEMENTAL(
        shortLabel = "EGB Elem.",
        fullLabel = "EGB Elemental",
        description = "Valoración numérica referencial acompañada de equivalencia cualitativa.",
        isNumeric = true
    ),
    QUALITATIVE(
        shortLabel = "Cualitativo",
        fullLabel = "Registro cualitativo",
        description = "Selectores de desempeño por destreza (DA, AA, PA, NA) y observación.",
        isNumeric = false
    ),
    INITIAL_PREP(
        shortLabel = "Inicial/Prep.",
        fullLabel = "Inicial y Preparatoria",
        description = "Desarrollo y aprendizaje por ámbitos con escala I, EP, A, NE.",
        isNumeric = false
    ),
    SKILLS_DOMAINS(
        shortLabel = "Destrezas",
        fullLabel = "Destrezas y ámbitos",
        description = "Seguimiento cualitativo de destrezas con criterio de desempeño.",
        isNumeric = false
    ),
    READING_ANIMATION(
        shortLabel = "Lectura",
        fullLabel = "Animación a la lectura",
        description = "Registro de participación lectora, comprensión y hábito.",
        isNumeric = false
    ),
    CIVICS_ACCOMPANIMENT(
        shortLabel = "Cívica",
        fullLabel = "Cívica y acompañamiento",
        description = "Acompañamiento integral en el aula y valores ciudadanos.",
        isNumeric = false
    ),
    BEHAVIOR(
        shortLabel = "Comport.",
        fullLabel = "Comportamiento",
        description = "Evaluación actitudinal por escala alfabética A – E.",
        isNumeric = false
    ),
    OVP(
        shortLabel = "OVP",
        fullLabel = "Orientación Vocacional",
        description = "Observaciones e intereses del estudiante en OVP.",
        isNumeric = false
    ),
    INTERDISCIPLINARY_PROJECT(
        shortLabel = "Proyecto",
        fullLabel = "Proyecto interdisciplinar",
        description = "Avance, producto y rúbrica cualitativa del proyecto.",
        isNumeric = false
    )
}

enum class AssessmentCategory(val label: String, val shortLabel: String) {
    APORTE("Aporte", "Ap."),
    PROYECTO("Proyecto", "Proy."),
    EVALUACION("Evaluación", "Eval."),
    MEJORA("Mejora / Refuerzo", "Mej.")
}

@Immutable
data class GradeColumn(
    val id: String,
    val title: String,
    val shortTitle: String,
    val category: AssessmentCategory,
    val isProtected: Boolean = false
)

@Immutable
data class QualitativeOption(
    val code: String,
    val label: String
)

@Immutable
data class QualitativeEntry(
    val code: String = "",
    val skillNote: String = "",
    val observation: String = ""
)

@Immutable
data class StudentGradeSummary(
    val formativeAverage: Double?,
    val summativeAverage: Double?,
    val improvementScore: Double?,
    val trimesterAverage: Double?,
    val qualitativeLabel: String
)

object GradeCalculator {
    fun cellKey(studentId: String, columnId: String): String = "${studentId}__${columnId}"

    fun qualitativeLongDescription(code: String): String = when (code) {
        "DAR" -> "Domina los aprendizajes requeridos"
        "AAR" -> "Alcanza los aprendizajes requeridos"
        "PAR" -> "Próximo a alcanzar los aprendizajes"
        "NAR" -> "No alcanza los aprendizajes requeridos"
        "DA" -> "Destreza alcanzada"
        "AA" -> "Aprendizaje alcanzado"
        "PA" -> "En proceso de alcanzar"
        "NA" -> "No alcanzado"
        "A" -> "Lidera / Muy satisfactorio"
        "B" -> "Satisfactorio"
        "C" -> "Poco satisfactorio"
        "D" -> "Mejorable"
        "E" -> "Insatisfactorio"
        "I" -> "Iniciado"
        "EP" -> "En proceso"
        "NE" -> "No evaluado"
        else -> "Sin valoración"
    }

    fun formatScore(score: Double?): String {
        if (score == null) return "—"
        return String.format(Locale.US, "%.2f", score)
    }

    fun optionsForProfile(profile: GradebookProfileType): List<QualitativeOption> = when (profile) {
        GradebookProfileType.INITIAL_PREP -> listOf(
            QualitativeOption("I", "Iniciado"),
            QualitativeOption("EP", "En proceso"),
            QualitativeOption("A", "Adquirido"),
            QualitativeOption("NE", "No evaluado")
        )
        GradebookProfileType.BEHAVIOR -> listOf(
            QualitativeOption("A", "Muy satisfactorio"),
            QualitativeOption("B", "Satisfactorio"),
            QualitativeOption("C", "Poco satisfactorio"),
            QualitativeOption("D", "Mejorable"),
            QualitativeOption("E", "Insatisfactorio")
        )
        else -> listOf(
            QualitativeOption("DA", "Destreza alcanzada"),
            QualitativeOption("AA", "Aprendizaje alcanzado"),
            QualitativeOption("PA", "Próximo a alcanzar"),
            QualitativeOption("NA", "No alcanzado")
        )
    }
}
