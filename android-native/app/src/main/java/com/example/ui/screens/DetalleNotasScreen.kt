package com.example.ui.screens

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.LinkOff
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import com.example.ui.components.PrimaryActionButton
import com.example.data.remote.GradeReport
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.LocalAcademicData
import com.example.data.NotebookKeys
import com.example.model.AssessmentCategory
import com.example.model.GradeCalculator
import com.example.model.GradeColumn
import com.example.model.ShareLinkState
import com.example.model.Trimester
import com.example.ui.components.InstitutionalChipRow
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors

@Composable
internal fun DetalleNotasScreen(
    schoolYear: String,
    assignmentId: String,
    trimester: Trimester,
    selectedStudentId: String?,
    report: GradeReport?,
    onLoadReport: (String, String, Trimester) -> Unit,
    shareLinkState: ShareLinkState,
    onSelectAssignment: (String) -> Unit,
    onSelectTrimester: (Trimester) -> Unit,
    onSelectStudent: (String) -> Unit,
    onGenerateShareLink: (String, String, Trimester) -> Unit,
    onMarkLinkCopied: () -> Unit,
    onDeactivateShareLink: (String, String, Trimester) -> Unit,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current

    val assignment = academicData.assignments.firstOrNull { it.id == assignmentId }
        ?: academicData.assignments.first()
    val students = academicData.studentsForCourse(assignment.courseId)
    val student = students.firstOrNull { it.id == selectedStudentId } ?: students.firstOrNull()
    LaunchedEffect(assignment.id, student?.id, trimester) {
        onLoadReport(assignment.id, student?.id.orEmpty(), trimester)
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 820.dp),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Filtros de reunión con representantes
            item(key = "detalle_filters") {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Año lectivo $schoolYear · Vista para representante",
                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                            color = MaterialTheme.colorScheme.primary
                        )
                        InstitutionalChipRow(
                            items = academicData.assignments,
                            selectedItem = assignment,
                            labelProvider = { "${it.courseShortCode} · ${it.gridCode}" },
                            onSelect = { onSelectAssignment(it.id) },
                            keyPrefix = "det_assign"
                        )
                        InstitutionalChipRow(
                            items = Trimester.entries,
                            selectedItem = trimester,
                            labelProvider = { it.fullLabel },
                            onSelect = onSelectTrimester,
                            keyPrefix = "det_tri"
                        )
                        if (student != null) InstitutionalChipRow(
                            items = students,
                            selectedItem = student,
                            labelProvider = { it.fullName.substringBefore(",") },
                            onSelect = { onSelectStudent(it.id) },
                            keyPrefix = "det_student"
                        )
                    }
                }
            }

            // Tarjeta principal del estudiante
            if (student != null) item(key = "detalle_report_card") {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(18.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.Top
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = student.fullName,
                                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                                    color = ac.textPrimary
                                )
                                Text(
                                    text = "${assignment.subject.fullName} · ${assignment.courseDisplayName} · ${trimester.fullLabel}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = ac.textSecondary
                                )
                            }
                            report?.valuation?.let { SemanticBadge(it, ac.successBg, ac.successText, ac.successBorder) }
                        }

                        HorizontalDivider(color = ac.subtleDivider)

                        if (report == null) Text("Consultando la vista autorizada del estudiante…", color = ac.textSecondary)
                        report?.values?.forEach { (title, value) ->
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(title, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium, color = ac.textPrimary)
                                Text(value, style = MaterialTheme.typography.titleSmall, color = ac.textPrimary)
                            }
                        }
                    }
                }
            }

            // Compartir con el representante (enlace temporal de 7 días SIMULADO)
            if (student != null && report != null) item(key = "detalle_share_card") {
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(16.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "Compartir con el representante",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = ac.textPrimary
                        )
                        Surface(
                            color = ac.pendingBg,
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(1.dp, ac.pendingBorder)
                        ) {
                            Text(
                                text = "El enlace da acceso a este detalle. Compártelo únicamente con el representante autorizado.",
                                style = MaterialTheme.typography.bodySmall,
                                color = ac.pendingText,
                                modifier = Modifier.fillMaxWidth().padding(10.dp)
                            )
                        }

                        if (!shareLinkState.isActive) {
                            PrimaryActionButton(
                                onClick = { onGenerateShareLink(assignment.id, student.id, trimester) },
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp).testTag("generate_share_link_button")
                            ) {
                                Icon(Icons.Rounded.Link, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Compartir con el representante")
                            }
                            if (report.expires != null) TextButton(onClick = { onDeactivateShareLink(assignment.id, student.id, trimester) }) {
                                Text("Revocar el enlace existente")
                            }
                        } else {
                            Surface(
                                color = ac.freeSlotBg,
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, ac.cardBorder)
                            ) {
                                Column(
                                    modifier = Modifier.fillMaxWidth().padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Text(
                                        text = shareLinkState.url,
                                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                    Text(
                                        text = shareLinkState.createdAtLabel,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = ac.textSecondary
                                    )
                                }
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                OutlinedButton(
                                    onClick = {
                                        clipboard.setText(AnnotatedString(shareLinkState.url))
                                        onMarkLinkCopied()
                                    },
                                    shape = RoundedCornerShape(10.dp),
                                    modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                                ) {
                                    Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Copiar")
                                }
                                PrimaryActionButton(
                                    onClick = {
                                        val shareText = shareLinkState.url
                                        val intent = Intent(Intent.ACTION_SEND).apply {
                                            type = "text/plain"
                                            putExtra(Intent.EXTRA_TEXT, shareText)
                                        }
                                        context.startActivity(Intent.createChooser(intent, "Compartir detalle de notas"))
                                    },
                                    shape = RoundedCornerShape(10.dp),
                                    modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                                ) {
                                    Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Compartir")
                                }
                            }
                            OutlinedButton(
                                onClick = { onDeactivateShareLink(assignment.id, student.id, trimester) },
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, ac.conflictBorder),
                                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Rounded.LinkOff, contentDescription = null, tint = ac.conflictText, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Revocar enlace", color = ac.conflictText)
                            }
                        }
                    }
                }
            }
        }
    }
}
