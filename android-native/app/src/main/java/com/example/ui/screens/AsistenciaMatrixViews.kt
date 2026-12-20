package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.LocalAcademicData
import com.example.data.humanDate
import com.example.model.AttendanceRecord
import com.example.model.MatrixCellStatus
import com.example.model.ScheduleSlot
import com.example.model.Trimester
import com.example.ui.theme.academicColors

@Composable
fun AttendanceMonthlyMatrixView(
    slot: ScheduleSlot,
    trimester: Trimester,
    savedAttendance: Map<String, AttendanceRecord>,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val assignment = slot.assignment ?: return
    val students = academicData.studentsForCourse(assignment.courseId)
    val ac = MaterialTheme.academicColors
    val results = academicData.matrix(assignment.id, trimester, slot.date.take(7))
    val matrix = results.rows
    val dates = results.labels
    val horizontalScroll = rememberScrollState()

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item(key = "matrix_header_info") {
            Surface(
                color = MaterialTheme.colorScheme.secondaryContainer,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.16f))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = "Matriz mensual · ${slot.date.take(7)} (${trimester.fullLabel})",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSecondaryContainer
                    )
                    Text(
                        text = "El presente por defecto aplica desde la fecha de clase durante la vigencia confirmada.",
                        style = MaterialTheme.typography.bodySmall,
                        color = ac.textSecondary
                    )
                }
            }
        }

        item(key = "matrix_legend") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                MatrixLegendChip("P", "Presente", ac.successBg, ac.successText, ac.successBorder)
                MatrixLegendChip("AT", "Atraso", ac.pendingBg, ac.pendingText, ac.pendingBorder)
                MatrixLegendChip("FI", "Falta inj.", ac.conflictBg, ac.conflictText, ac.conflictBorder)
                MatrixLegendChip("FJ", "Falta just.", MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.onSecondaryContainer, ac.cardBorder)
                MatrixLegendChip("—", "Sin registrar", ac.freeSlotBg, ac.textTertiary, ac.freeSlotBorder)
                MatrixLegendChip("?", "Sin verificar", ac.pendingBg, ac.pendingText, ac.pendingBorder)
                MatrixLegendChip("NV", "Fuera vigencia", ac.recessBg, ac.recessText, ac.cardBorder)
            }
        }

        item(key = "matrix_table") {
            Surface(
                color = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, ac.cardBorder)
            ) {
                Row(modifier = Modifier.fillMaxWidth()) {
                    // Columna fija de estudiantes
                    Column(
                        modifier = Modifier
                            .width(154.dp)
                            .background(MaterialTheme.colorScheme.surface)
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(38.dp)
                                .background(MaterialTheme.colorScheme.secondaryContainer)
                                .padding(horizontal = 10.dp),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            Text(
                                text = "Estudiante",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = MaterialTheme.colorScheme.onSecondaryContainer
                            )
                        }
                        students.forEachIndexed { idx, student ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(38.dp)
                                    .padding(horizontal = 8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "${(idx + 1).toString().padStart(2, '0')} ",
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = ac.textTertiary
                                )
                                Text(
                                    text = student.fullName.substringBefore(","),
                                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                                    color = ac.textPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            if (idx < students.lastIndex) {
                                HorizontalDivider(color = ac.subtleDivider)
                            }
                        }
                    }

                    // Columnas desplazables por fecha
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .horizontalScroll(horizontalScroll)
                    ) {
                        Row(
                            modifier = Modifier
                                .height(38.dp)
                                .background(MaterialTheme.colorScheme.secondaryContainer),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            dates.forEach { dayNum ->
                                Box(
                                    modifier = Modifier.width(42.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = "$dayNum/12",
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 10.sp
                                        ),
                                        color = if (dayNum == "21") MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSecondaryContainer
                                    )
                                }
                            }
                        }

                        students.forEachIndexed { idx, student ->
                            val rowCells = matrix[student.id].orEmpty()
                            Row(
                                modifier = Modifier.height(38.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                rowCells.forEach { cell ->
                                    val (bg, fg) = matrixColors(cell)
                                    Box(
                                        modifier = Modifier
                                            .width(42.dp)
                                            .padding(horizontal = 3.dp, vertical = 4.dp)
                                            .height(28.dp)
                                            .clip(RoundedCornerShape(6.dp))
                                            .background(bg),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text(
                                            text = cell.code,
                                            style = MaterialTheme.typography.labelSmall.copy(
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 10.sp
                                            ),
                                            color = fg,
                                            textAlign = TextAlign.Center
                                        )
                                    }
                                }
                            }
                            if (idx < students.lastIndex) {
                                HorizontalDivider(color = ac.subtleDivider)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AttendanceTrimesterSummaryView(
    slot: ScheduleSlot,
    trimester: Trimester,
    savedAttendance: Map<String, AttendanceRecord>,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val assignment = slot.assignment ?: return
    val students = academicData.studentsForCourse(assignment.courseId)
    val ac = MaterialTheme.academicColors
    val results = academicData.matrix(assignment.id, trimester)
    val matrix = results.rows
    val confirmedSessions = results.confirmed

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item(key = "tri_summary_banner") {
            Surface(
                color = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, ac.cardBorder)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = "Consolidado ${trimester.fullLabel}",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = ac.textPrimary
                    )
                    Text(
                        text = "${assignment.subject.fullName} · ${assignment.courseDisplayName} · $confirmedSessions sesiones con marcas.",
                        style = MaterialTheme.typography.bodySmall,
                        color = ac.textSecondary
                    )
                }
            }
        }

        itemsIndexed(students, key = { _, s -> s.id }) { idx, student ->
            val cells = matrix[student.id].orEmpty()
                .filter { it != MatrixCellStatus.UNREGISTERED && it != MatrixCellStatus.UNVERIFIED && it != MatrixCellStatus.OUT_OF_ENROLLMENT }
            val p = cells.count { it == MatrixCellStatus.PRESENT }
            val at = cells.count { it == MatrixCellStatus.LATE }
            val fi = cells.count { it == MatrixCellStatus.UNJUSTIFIED_ABSENT }
            val fj = cells.count { it == MatrixCellStatus.JUSTIFIED_ABSENT }
            val pct = if (cells.isEmpty()) 0f else (p + at) / cells.size.toFloat()
            val percentage = if (cells.isEmpty()) "—" else {
                val hundredths = (20_000L * (p + at) + cells.size) / (2L * cells.size)
                java.text.NumberFormat.getNumberInstance(java.util.Locale.forLanguageTag("es-EC")).apply {
                    minimumFractionDigits = 2
                    maximumFractionDigits = 2
                }.format(hundredths / 100.0) + " %"
            }

            Surface(
                color = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, ac.cardBorder)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${(idx + 1).toString().padStart(2, '0')}. ${student.fullName}",
                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = ac.textPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = percentage,
                            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                            color = if (pct >= 0.85f) ac.successText else ac.pendingText
                        )
                    }
                    LinearProgressIndicator(
                        progress = { pct },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(6.dp)
                            .clip(RoundedCornerShape(50)),
                        color = if (pct >= 0.85f) ac.successDot else ac.pendingDot,
                        trackColor = ac.freeSlotBg
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("P: $p", style = MaterialTheme.typography.labelSmall, color = ac.successText)
                        Text("AT: $at", style = MaterialTheme.typography.labelSmall, color = ac.pendingText)
                        Text("FI: $fi", style = MaterialTheme.typography.labelSmall, color = ac.conflictText)
                        Text("FJ: $fj", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.secondary)
                    }
                }
            }
        }
    }
}

@Composable
private fun matrixColors(cell: MatrixCellStatus): Pair<Color, Color> {
    val ac = MaterialTheme.academicColors
    return when (cell) {
        MatrixCellStatus.PRESENT -> ac.successBg to ac.successText
        MatrixCellStatus.LATE -> ac.pendingBg to ac.pendingText
        MatrixCellStatus.UNJUSTIFIED_ABSENT -> ac.conflictBg to ac.conflictText
        MatrixCellStatus.JUSTIFIED_ABSENT -> MaterialTheme.colorScheme.secondaryContainer to MaterialTheme.colorScheme.onSecondaryContainer
        MatrixCellStatus.UNREGISTERED -> ac.freeSlotBg to ac.textTertiary
        MatrixCellStatus.UNVERIFIED -> ac.pendingBg to ac.pendingText
        MatrixCellStatus.OUT_OF_ENROLLMENT -> ac.recessBg to ac.recessText
    }
}

@Composable
private fun MatrixLegendChip(
    code: String,
    label: String,
    bg: Color,
    fg: Color,
    border: Color
) {
    Surface(
        color = bg,
        shape = RoundedCornerShape(50),
        border = BorderStroke(1.dp, border)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = code,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                color = fg
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = fg
            )
        }
    }
}
