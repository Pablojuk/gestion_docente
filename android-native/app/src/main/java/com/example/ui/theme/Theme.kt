package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

@Immutable
data class AcademicColors(
    val cardBorder: Color = AcademicCardBorder,
    val barDivider: Color = AcademicTopBottomBorder,
    val subtleDivider: Color = AcademicSubtleDivider,
    val chevron: Color = AcademicChevron,
    val navInactive: Color = NavInactiveIcon,
    val currentCardBg: Color = CurrentCardBg,
    val currentCardBorder: Color = CurrentCardBorder,
    val sheetMetaBg: Color = SheetMetaBg,
    val sheetMetaBorder: Color = SheetMetaBorder,
    val buttonOutlineBlue: Color = ButtonOutlineBlue,
    val infoChipBorder: Color = InfoChipBorder,
    val shadowAmbient: Color = CardShadowAmbient,
    val shadowSpot: Color = CardShadowSpot,
    val moduleScheduleBg: Color = ModuleScheduleBg,
    val moduleScheduleBorder: Color = ModuleScheduleBorder,
    val moduleScheduleIcon: Color = ModuleScheduleIcon,
    val moduleAttendanceBg: Color = ModuleAttendanceBg,
    val moduleAttendanceBorder: Color = ModuleAttendanceBorder,
    val moduleAttendanceIcon: Color = ModuleAttendanceIcon,
    val moduleGradesBg: Color = ModuleGradesBg,
    val moduleGradesBorder: Color = ModuleGradesBorder,
    val moduleGradesIcon: Color = ModuleGradesIcon,
    val moduleStudentsBg: Color = ModuleStudentsBg,
    val moduleStudentsBorder: Color = ModuleStudentsBorder,
    val moduleStudentsIcon: Color = ModuleStudentsIcon,
    val docIconBg: Color = DocIconContainerBg,
    val docIconBorder: Color = DocIconContainerBorder,
    val recessBg: Color = RecessBackground,
    val recessBorder: Color = RecessBorder,
    val recessText: Color = RecessText,
    val freeSlotBg: Color = FreeSlotBackground,
    val freeSlotBorder: Color = FreeSlotBorder,
    val textPrimary: Color = TextPrimary,
    val textSecondary: Color = TextSecondary,
    val textTertiary: Color = TextTertiary,
    val successBg: Color = StatusSuccessBg,
    val successText: Color = StatusSuccessText,
    val successBorder: Color = StatusSuccessBorder,
    val successDot: Color = StatusSuccessDot,
    val pendingBg: Color = StatusPendingBg,
    val pendingText: Color = StatusPendingText,
    val pendingBorder: Color = StatusPendingBorder,
    val pendingDot: Color = StatusPendingDot,
    val conflictBg: Color = StatusConflictBg,
    val conflictText: Color = StatusConflictText,
    val conflictBorder: Color = StatusConflictBorder,
    val conflictDot: Color = StatusConflictDot,
    val absentRowTint: Color = AbsentRowTint,
    val upcomingBg: Color = StatusUpcomingBg,
    val upcomingText: Color = StatusUpcomingText,
    val upcomingBorder: Color = StatusUpcomingBorder,
    val upcomingDot: Color = StatusUpcomingDot,
    val shimmerBase: Color = ShimmerBase,
    val shimmerHighlight: Color = ShimmerHighlight
)

val LocalAcademicColors = staticCompositionLocalOf { AcademicColors() }

private val UeehLightColorScheme = lightColorScheme(
    primary = InstitutionalBlue,
    onPrimary = OnInstitutionalBlue,
    primaryContainer = InstitutionalBluePastel,
    onPrimaryContainer = OnInstitutionalBluePastel,
    secondary = InstitutionalTeal,
    onSecondary = OnInstitutionalTeal,
    secondaryContainer = InstitutionalTealPastel,
    onSecondaryContainer = OnInstitutionalTealPastel,
    tertiary = StatusUpcomingDot,
    onTertiary = Color.White,
    tertiaryContainer = StatusUpcomingBg,
    onTertiaryContainer = StatusUpcomingText,
    background = AcademicBackground,
    onBackground = TextPrimary,
    surface = AcademicSurface,
    onSurface = TextPrimary,
    surfaceVariant = AcademicSurfaceVariant,
    onSurfaceVariant = TextSecondary,
    surfaceContainerLowest = Color.White,
    surfaceContainerLow = SheetMetaBg,
    surfaceContainer = AcademicSurfaceVariant,
    surfaceContainerHigh = AcademicSurfaceVariant,
    surfaceContainerHighest = AcademicTopBottomBorder,
    outline = AcademicCardBorder,
    outlineVariant = AcademicSubtleDivider,
    error = StatusConflictDot,
    onError = Color.White,
    errorContainer = StatusConflictBg,
    onErrorContainer = StatusConflictText
)

val AcademicShapes = Shapes(
    extraSmall = RoundedCornerShape(10.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp)
)

@Composable
fun GestionDocenteTheme(
    content: @Composable () -> Unit
) {
    val academicColors = AcademicColors()
    CompositionLocalProvider(LocalAcademicColors provides academicColors) {
        MaterialTheme(
            colorScheme = UeehLightColorScheme,
            typography = AppTypography,
            shapes = AcademicShapes,
            content = content
        )
    }
}

val MaterialTheme.academicColors: AcademicColors
    @Composable
    get() = LocalAcademicColors.current
