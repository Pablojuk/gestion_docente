package com.example.ui.screens

import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.LocalAcademicData
import com.example.model.SyncMode
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors

private data class DocumentRowItem(
    val title: String,
    val subtitle: String,
    @DrawableRes val iconRes: Int,
    val tag: String
)

private val documentRows = listOf(
    DocumentRowItem(
        title = "Detalle de notas",
        subtitle = "Comparte notas del trimestre por estudiante",
        iconRes = R.drawable.ic_doc_detail,
        tag = "doc_detalle_notas"
    ),
    DocumentRowItem(
        title = "Boletines PDF",
        subtitle = "Boletines trimestrales y anuales",
        iconRes = R.drawable.ic_doc_report,
        tag = "doc_boletines_pdf"
    ),
    DocumentRowItem("Certificados", "Consulta y emisión institucional", R.drawable.ic_doc_report, "doc_certificados"),
    DocumentRowItem("Informes de aprendizaje", "Parcial, trimestre y consolidado anual", R.drawable.ic_doc_report, "doc_informes"),
    DocumentRowItem("Reporte de notas", "Por estudiante, asignatura y corte", R.drawable.ic_doc_detail, "doc_reporte_notas"),
    DocumentRowItem(
        title = "Historial documental",
        subtitle = "Registro de documentos generados",
        iconRes = R.drawable.ic_doc_history,
        tag = "doc_historial"
    )
)

@Composable
fun InicioScreen(
    isCurrentAttendanceSaved: Boolean,
    isDocumentsExpanded: Boolean,
    syncMode: SyncMode,
    pendingOfflineCount: Int,
    onOpenSchedule: () -> Unit,
    onOpenAttendance: () -> Unit,
    onOpenGrades: () -> Unit,
    onOpenStudents: () -> Unit,
    onToggleDocuments: () -> Unit,
    onOpenDocument: (String, String) -> Unit,
    onOpenSyncSheet: () -> Unit,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val chevronRotation by animateFloatAsState(
        targetValue = if (isDocumentsExpanded) 180f else 0f,
        animationSpec = spring(),
        label = "doc_chevron"
    )

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 780.dp),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 18.dp),
            verticalArrangement = Arrangement.spacedBy(22.dp)
        ) {
            // Banner discreto solo cuando se simula Offline o Conflicto
            if (syncMode != SyncMode.SYNCED) {
                item(key = "sync_banner") {
                    SimulatedSyncBanner(
                        syncMode = syncMode,
                        pendingOfflineCount = pendingOfflineCount,
                        onClick = onOpenSyncSheet
                    )
                }
            }

            // Sección 1: Uso diario (cuadrícula 2×2)
            item(key = "uso_diario_section") {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = "Uso diario",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = ac.textPrimary,
                        modifier = Modifier.padding(horizontal = 2.dp)
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        DailyModuleCard(
                            title = "Horario de clases",
                            subtitle = "${academicData.dayClasses.size} clases hoy",
                            iconRes = R.drawable.ic_nav_schedule,
                            iconTint = ac.moduleScheduleIcon,
                            iconContainerColor = ac.moduleScheduleBg,
                            iconBorderColor = ac.moduleScheduleBorder,
                            badgeText = null,
                            badgeBg = Color.Transparent,
                            badgeFg = Color.Transparent,
                            badgeBorder = Color.Transparent,
                            testTag = "module_horario_card",
                            onClick = onOpenSchedule,
                            modifier = Modifier.weight(1f)
                        )
                        DailyModuleCard(
                            title = "Asistencia",
                            subtitle = if (isCurrentAttendanceSaved) "Al día hoy" else "${academicData.pendingToday} pendientes hoy",
                            subtitleColor = if (isCurrentAttendanceSaved) ac.successText else ac.pendingText,
                            iconRes = R.drawable.ic_nav_attendance,
                            iconTint = if (isCurrentAttendanceSaved) ac.successText else ac.moduleAttendanceIcon,
                            iconContainerColor = if (isCurrentAttendanceSaved) ac.successBg else ac.moduleAttendanceBg,
                            iconBorderColor = if (isCurrentAttendanceSaved) ac.successBorder else ac.moduleAttendanceBorder,
                            badgeText = if (isCurrentAttendanceSaved) "Registrada" else "Pendiente",
                            badgeBg = if (isCurrentAttendanceSaved) ac.successBg else ac.pendingBg,
                            badgeFg = if (isCurrentAttendanceSaved) ac.successText else ac.pendingText,
                            badgeBorder = if (isCurrentAttendanceSaved) ac.successBorder else ac.pendingBorder,
                            testTag = "module_asistencia_card",
                            onClick = onOpenAttendance,
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        DailyModuleCard(
                            title = "Calificaciones",
                            subtitle = "${academicData.courses.size} cursos · ${academicData.assignments.map { it.subject }.distinct().size} materias",
                            iconRes = R.drawable.ic_nav_grades,
                            iconTint = ac.moduleGradesIcon,
                            iconContainerColor = ac.moduleGradesBg,
                            iconBorderColor = ac.moduleGradesBorder,
                            badgeText = null,
                            badgeBg = Color.Transparent,
                            badgeFg = Color.Transparent,
                            badgeBorder = Color.Transparent,
                            testTag = "module_calificaciones_card",
                            onClick = onOpenGrades,
                            modifier = Modifier.weight(1f)
                        )
                        DailyModuleCard(
                            title = "Estudiantes",
                            subtitle = "${academicData.courses.sumOf { it.students.count { student -> student.enrolled } }} matrículas vigentes",
                            iconRes = R.drawable.ic_module_students,
                            iconTint = ac.moduleStudentsIcon,
                            iconContainerColor = ac.moduleStudentsBg,
                            iconBorderColor = ac.moduleStudentsBorder,
                            badgeText = null,
                            badgeBg = Color.Transparent,
                            badgeFg = Color.Transparent,
                            badgeBorder = Color.Transparent,
                            testTag = "module_estudiantes_card",
                            onClick = onOpenStudents,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            // Sección 2: Documentos (colapsable, expandido por defecto)
            item(key = "documentos_section") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .clickable(onClick = onToggleDocuments)
                            .testTag("documentos_header_toggle"),
                        color = Color.Transparent
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 2.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Documentos",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = ac.textPrimary
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Surface(
                                color = ac.docIconBg,
                                shape = RoundedCornerShape(50),
                                border = BorderStroke(1.dp, ac.infoChipBorder)
                            ) {
                                Text(
                                    text = "${documentRows.size}",
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                )
                            }
                            Spacer(modifier = Modifier.weight(1f))
                            Icon(
                                imageVector = Icons.Rounded.ExpandMore,
                                contentDescription = if (isDocumentsExpanded) "Contraer documentos" else "Expandir documentos",
                                tint = ac.chevron,
                                modifier = Modifier
                                    .size(22.dp)
                                    .rotate(chevronRotation)
                            )
                        }
                    }

                    AnimatedVisibility(
                        visible = isDocumentsExpanded,
                        enter = expandVertically(animationSpec = spring()) + fadeIn(),
                        exit = shrinkVertically(animationSpec = spring()) + fadeOut()
                    ) {
                        OutlinedCard(
                            modifier = Modifier.shadow(
                                elevation = 2.dp,
                                shape = RoundedCornerShape(18.dp),
                                ambientColor = ac.shadowAmbient,
                                spotColor = ac.shadowSpot
                            ),
                            shape = RoundedCornerShape(18.dp),
                            colors = CardDefaults.outlinedCardColors(
                                containerColor = MaterialTheme.colorScheme.surface
                            ),
                            border = BorderStroke(1.dp, ac.cardBorder),
                            elevation = CardDefaults.outlinedCardElevation(defaultElevation = 0.dp)
                        ) {
                            Column(modifier = Modifier.fillMaxWidth()) {
                                documentRows.forEachIndexed { index, doc ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clickable { onOpenDocument(doc.title, doc.subtitle) }
                                            .padding(horizontal = 16.dp, vertical = 13.dp)
                                            .testTag(doc.tag),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(44.dp)
                                                .clip(RoundedCornerShape(12.dp))
                                                .background(ac.docIconBg)
                                                .border(1.dp, ac.docIconBorder, RoundedCornerShape(12.dp)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                painter = painterResource(id = doc.iconRes),
                                                contentDescription = null,
                                                tint = MaterialTheme.colorScheme.primary,
                                                modifier = Modifier.size(23.dp)
                                            )
                                        }
                                        Spacer(modifier = Modifier.width(12.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = doc.title,
                                                style = MaterialTheme.typography.titleSmall,
                                                color = ac.textPrimary,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                            Spacer(modifier = Modifier.height(2.dp))
                                            Text(
                                                text = doc.subtitle,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = ac.textSecondary,
                                                maxLines = 2,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Icon(
                                            imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                                            contentDescription = null,
                                            tint = ac.chevron,
                                            modifier = Modifier.size(22.dp)
                                        )
                                    }
                                    if (index < documentRows.lastIndex) {
                                        HorizontalDivider(
                                            modifier = Modifier.padding(start = 72.dp, end = 16.dp),
                                            color = ac.subtleDivider
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DailyModuleCard(
    title: String,
    subtitle: String,
    @DrawableRes iconRes: Int,
    iconTint: Color,
    iconContainerColor: Color,
    iconBorderColor: Color,
    badgeText: String?,
    badgeBg: Color,
    badgeFg: Color,
    badgeBorder: Color,
    testTag: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    subtitleColor: Color = MaterialTheme.academicColors.textSecondary
) {
    val ac = MaterialTheme.academicColors
    val cardShape = RoundedCornerShape(18.dp)
    OutlinedCard(
        modifier = modifier
            .height(150.dp)
            .shadow(
                elevation = 2.dp,
                shape = cardShape,
                ambientColor = ac.shadowAmbient,
                spotColor = ac.shadowSpot
            )
            .clip(cardShape)
            .clickable(onClick = onClick)
            .testTag(testTag),
        shape = cardShape,
        colors = CardDefaults.outlinedCardColors(
            containerColor = MaterialTheme.colorScheme.surface
        ),
        border = BorderStroke(1.dp, ac.cardBorder),
        elevation = CardDefaults.outlinedCardElevation(defaultElevation = 0.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(14.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(iconContainerColor)
                        .border(1.dp, iconBorderColor, RoundedCornerShape(14.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        painter = painterResource(id = iconRes),
                        contentDescription = null,
                        tint = iconTint,
                        modifier = Modifier.size(27.dp)
                    )
                }
                if (badgeText != null) {
                    SemanticBadge(
                        text = badgeText,
                        backgroundColor = badgeBg,
                        contentColor = badgeFg,
                        borderColor = badgeBorder
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = ac.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                    color = subtitleColor,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun SimulatedSyncBanner(
    syncMode: SyncMode,
    pendingOfflineCount: Int,
    onClick: () -> Unit
) {
    val ac = MaterialTheme.academicColors
    val isPendingLike = syncMode == SyncMode.OFFLINE || syncMode == SyncMode.PENDING_CHANGES
    val isSyncing = syncMode == SyncMode.SYNCING
    val bg = when {
        isSyncing -> MaterialTheme.colorScheme.primaryContainer
        isPendingLike -> ac.pendingBg
        else -> ac.conflictBg
    }
    val fg = when {
        isSyncing -> MaterialTheme.colorScheme.onPrimaryContainer
        isPendingLike -> ac.pendingText
        else -> ac.conflictText
    }
    val border = when {
        isSyncing -> MaterialTheme.colorScheme.primary.copy(alpha = 0.25f)
        isPendingLike -> ac.pendingBorder
        else -> ac.conflictBorder
    }
    val icon = if (syncMode == SyncMode.OFFLINE) Icons.Rounded.CloudOff else Icons.Rounded.WarningAmber
    val title = when (syncMode) {
        SyncMode.OFFLINE -> if (pendingOfflineCount > 0) "Simulación sin conexión · $pendingOfflineCount registro(s) en memoria" else "Simulación sin conexión activa (cola local en memoria)"
        SyncMode.PENDING_CHANGES -> "Cambios pendientes en memoria ($pendingOfflineCount)"
        SyncMode.SYNCING -> "Sincronizando operaciones…"
        SyncMode.CONFLICT -> "Hay registros pendientes de revisión"
        SyncMode.ERROR -> "Error de sincronización · toca para reintentar"
        SyncMode.SYNCED -> "Sincronizado"
    }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick),
        color = bg,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, border)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = fg,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = title,
                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                color = fg,
                modifier = Modifier.weight(1f)
            )
            Text(
                text = "Cambiar",
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                color = fg
            )
        }
    }
}
