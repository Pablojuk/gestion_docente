package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.LockReset
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.School
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.example.ui.components.InstitutionalDialog
import com.example.ui.components.PrimaryActionButton
import com.example.ui.components.InstitutionalCard
import com.example.data.LocalAcademicData
import com.example.model.PersonalPreferences
import com.example.model.SyncMode
import com.example.model.SyncOperationLog
import com.example.model.SyncOperationStatus
import com.example.ui.components.SemanticBadge
import com.example.ui.components.UeehShieldBadge
import com.example.ui.components.WorkloadSummaryList
import com.example.ui.theme.academicColors

@Composable
fun MisAsignaturasScreen(
    onOpenGrades: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    Box(modifier = modifier.fillMaxSize().background(MaterialTheme.colorScheme.background), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier.fillMaxSize().widthIn(max = 780.dp),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                Text("Asignaturas asignadas · ${academicData.teacherProfile.totalClassHours} h/sem", style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
            }
            items(academicData.assignments, key = { it.id }) { a ->
                Surface(
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable { onOpenGrades(a.id) },
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Row(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(modifier = Modifier.width(4.dp).height(42.dp).clip(RoundedCornerShape(50)).background(a.subject.accentColor))
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(a.subject.fullName, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = ac.textPrimary)
                            Text("${a.courseDisplayName} · ${a.room}", style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
                        }
                        SemanticBadge("${a.weeklyHours} h/sem", MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.onSecondaryContainer, ac.cardBorder)
                    }
                }
            }
        }
    }
}

@Composable
fun MisCursosScreen(
    onOpenCourseStudents: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    Box(modifier = modifier.fillMaxSize().background(MaterialTheme.colorScheme.background), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier.fillMaxSize().widthIn(max = 780.dp),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                Text("Cursos y paralelos asignados (solo consulta)", style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
            }
            items(academicData.courses, key = { it.id }) { c ->
                val subjects = academicData.assignments.filter { it.courseId == c.id }.joinToString(" · ") { it.subject.fullName }
                Surface(
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable { onOpenCourseStudents(c.id) },
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, ac.cardBorder)
                ) {
                    Row(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(c.displayName, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = ac.textPrimary)
                            Text(c.level, style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
                            Text(subjects, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                        }
                        SemanticBadge("${c.students.size} est.", MaterialTheme.colorScheme.primaryContainer, MaterialTheme.colorScheme.onPrimaryContainer, ac.cardBorder)
                    }
                }
            }
        }
    }
}

@Composable
fun PerfilDocenteScreen(
    modifier: Modifier = Modifier
) {
    val academicData = LocalAcademicData.current
    val profile = academicData.teacherProfile
    val ac = MaterialTheme.academicColors

    Box(modifier = modifier.fillMaxSize().background(MaterialTheme.colorScheme.background), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier.fillMaxSize().widthIn(max = 780.dp),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Surface(color = MaterialTheme.colorScheme.surface, shape = RoundedCornerShape(18.dp), border = BorderStroke(1.dp, ac.cardBorder)) {
                    Column(modifier = Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier.size(56.dp).clip(CircleShape).background(MaterialTheme.colorScheme.primaryContainer),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(profile.initials, style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold), color = MaterialTheme.colorScheme.onPrimaryContainer)
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(profile.fullName, style = MaterialTheme.typography.titleLarge, color = ac.textPrimary)
                                Text(profile.emailDemo, style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
                                Text("Rol en Android: ${profile.role.label} · ${profile.shift}", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                            }
                        }
                        HorizontalDivider(color = ac.subtleDivider)
                        Text("${profile.institution} (${profile.amie})", style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = ac.textPrimary)
                        Text(profile.location, style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
                    }
                }
            }
            item {
                Text("Distributivo docente · ${profile.totalClassHours} horas de clase", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = ac.textPrimary)
            }
            item { WorkloadSummaryList() }
        }
    }


}

@Composable
fun CentroSincronizacionScreen(
    syncMode: SyncMode,
    lastSyncLabel: String,
    pendingCount: Int,
    operations: List<SyncOperationLog>,
    onResolveConflict: (String) -> Unit,
    onRetrySync: () -> Unit,
    modifier: Modifier = Modifier
) {
    val ac = MaterialTheme.academicColors
    val pendingOps = operations.count { it.status == SyncOperationStatus.PENDING }
    val conflictOps = operations.count { it.status == SyncOperationStatus.CONFLICT }

    Box(modifier = modifier.fillMaxSize().background(MaterialTheme.colorScheme.background), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier.fillMaxSize().widthIn(max = 780.dp),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Surface(color = MaterialTheme.colorScheme.surface, shape = RoundedCornerShape(16.dp), border = BorderStroke(1.dp, ac.cardBorder)) {
                    Column(modifier = Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(syncMode.sheetTitle, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = ac.textPrimary)
                        Text("Cola local cifrada", style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.secondary)
                        Text("Última sincronización: ${lastSyncLabel.ifBlank { "Sin registro" }}", style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.fillMaxWidth()) {
                            SemanticBadge("Pendientes: $pendingOps", ac.pendingBg, ac.pendingText, ac.pendingBorder)
                            SemanticBadge("Conflicto: $conflictOps", ac.conflictBg, ac.conflictText, ac.conflictBorder)
                        }
                        PrimaryActionButton(
                            onClick = onRetrySync,
                            enabled = syncMode != SyncMode.SYNCING,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                        ) {
                            if (syncMode == SyncMode.SYNCING) {
                                CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.onPrimary)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Sincronizando…")
                            } else {
                                Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Reintentar sincronización")
                            }
                        }
                    }
                }
            }
            item { Text("Operaciones pendientes ($pendingCount)", style = MaterialTheme.typography.titleSmall, color = ac.textPrimary) }
            if (operations.isEmpty()) item {
                InstitutionalCard { Text("No hay operaciones pendientes en el dispositivo.") }
            }
            items(operations, key = { it.id }) { op ->
                val (bg, fg, border) = when (op.status) {
                    SyncOperationStatus.SYNCED -> Triple(ac.successBg, ac.successText, ac.successBorder)
                    SyncOperationStatus.PENDING -> Triple(ac.pendingBg, ac.pendingText, ac.pendingBorder)
                    SyncOperationStatus.CONFLICT -> Triple(ac.conflictBg, ac.conflictText, ac.conflictBorder)
                }
                Surface(color = bg, shape = MaterialTheme.shapes.medium, border = BorderStroke(1.dp, border)) {
                    Row(modifier = Modifier.fillMaxWidth().padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(op.module, style = MaterialTheme.typography.labelSmall, color = ac.textSecondary)
                            Text(op.summary, style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = ac.textPrimary)
                            if (op.timestampLabel.isNotBlank()) Text(op.timestampLabel,
                                style = MaterialTheme.typography.labelSmall, color = ac.textSecondary)
                            if (op.status == SyncOperationStatus.CONFLICT) {
                                var confirm by remember { mutableStateOf(false) }
                                TextButton(onClick = { confirm = true }) { Text("Conservar versión remota") }
                                if (confirm) InstitutionalDialog(
                                    onDismissRequest = { confirm = false },
                                    title = { Text("¿Descartar este cambio en el dispositivo?") },
                                    text = { Text("Se actualizará el registro con la versión del servidor.") },
                                    confirmButton = { TextButton(onClick = { confirm = false; onResolveConflict(op.id) }) { Text("Confirmar") } },
                                    dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancelar") } },
                                )
                            }
                        }
                        SemanticBadge(op.status.label, bg, fg, border)
                    }
                }
            }
        }
    }
}

@Composable
fun ConfiguracionPersonalScreen(
    prefs: PersonalPreferences,
    onUpdatePrefs: ((PersonalPreferences) -> PersonalPreferences) -> Unit,
    modifier: Modifier = Modifier,
    biometricEnabled: Boolean = false,
    onBiometricChange: ((Boolean) -> Unit)? = null,
    onCheckUpdates: (() -> Unit)? = null,
    profilePhoto: (@Composable () -> Unit)? = null,
) {
    val ac = MaterialTheme.academicColors
    Box(modifier = modifier.fillMaxSize().background(MaterialTheme.colorScheme.background), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier.fillMaxSize().widthIn(max = 780.dp),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                Text("Preferencias personales del docente (sin ajustes institucionales)", style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
            }
            item {
                Surface(color = MaterialTheme.colorScheme.surface, shape = RoundedCornerShape(16.dp), border = BorderStroke(1.dp, ac.cardBorder)) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        if (profilePhoto != null) {
                            profilePhoto()
                            HorizontalDivider(color = ac.subtleDivider)
                        }
                        PrefRow("Tablas compactas", "Reduce márgenes en cuadrículas de notas y horario", prefs.compactTables) {
                            onUpdatePrefs { p -> p.copy(compactTables = it) }
                        }
                        HorizontalDivider(color = ac.subtleDivider)
                        PrefRow("Mostrar dos decimales", "Ejemplo: 8,50 en lugar de 8,5", prefs.showDecimals) {
                            onUpdatePrefs { p -> p.copy(showDecimals = it) }
                        }
                        HorizontalDivider(color = ac.subtleDivider)
                        PrefRow("Confirmar al salir con borrador", "Aviso si existen calificaciones sin guardar", prefs.confirmBeforeExit) {
                            onUpdatePrefs { p -> p.copy(confirmBeforeExit = it) }
                        }
                        if (onBiometricChange != null) {
                            HorizontalDivider(color = ac.subtleDivider)
                            PrefRow("Acceso con huella digital", "Desbloquea tu sesión en este dispositivo", biometricEnabled, onBiometricChange)
                        }
                        if (onCheckUpdates != null) {
                            HorizontalDivider(color = ac.subtleDivider)
                            androidx.compose.material3.TextButton(onClick = onCheckUpdates, modifier = Modifier.padding(horizontal = 12.dp)) {
                                Text("Actualizar aplicación")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PrefRow(title: String, subtitle: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    val ac = MaterialTheme.academicColors
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = ac.textPrimary)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
        }
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

@Composable
fun AcercaDeScreen(modifier: Modifier = Modifier) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    val profile = academicData.teacherProfile
    Box(modifier = modifier.fillMaxSize().background(MaterialTheme.colorScheme.background), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier.fillMaxSize().widthIn(max = 780.dp),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Surface(color = MaterialTheme.colorScheme.surface, shape = RoundedCornerShape(18.dp), border = BorderStroke(1.dp, ac.cardBorder)) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        UeehShieldBadge(size = 56.dp)
                        Text("Gestión Académica Docente", style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold), color = ac.textPrimary)
                        Text("Gestión Docente · ${com.example.BuildConfig.VERSION_NAME}", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                        HorizontalDivider(color = ac.subtleDivider)
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.School, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                            Text(profile.institution, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = ac.textPrimary)
                        }
                        Text("${profile.amie} · ${profile.location}", style = MaterialTheme.typography.bodySmall, color = ac.textSecondary)
                        Text(
                            text = "Aplicación institucional con almacenamiento local cifrado y sincronización con el sistema académico.",
                            style = MaterialTheme.typography.bodySmall,
                            color = ac.textSecondary
                        )
                    }
                }
            }
        }
    }
}
