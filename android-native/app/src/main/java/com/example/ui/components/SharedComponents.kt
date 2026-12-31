package com.example.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.LocalAcademicData
import com.example.model.SyncMode
import com.example.ui.theme.academicColors

@Composable
fun UeehShieldBadge(
    modifier: Modifier = Modifier,
    size: Dp = 36.dp
) {
    Image(
        painter = painterResource(id = R.drawable.escudo_ueeh),
        contentDescription = "Escudo Unidad Educativa Emiliano Hinostroza",
        modifier = modifier.size(size)
    )
}

@Composable
fun AcademicTopBar(
    title: String,
    subtitle: String,
    syncMode: SyncMode,
    pendingOfflineCount: Int,
    onSyncChipClick: () -> Unit,
    onProfileClick: () -> Unit,
    modifier: Modifier = Modifier,
    onBackClick: (() -> Unit)? = null,
) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface)
            .windowInsetsPadding(WindowInsets.statusBars)
    ) {
        BoxWithConstraints {
        val compactStatus = maxWidth < 390.dp || LocalDensity.current.fontScale >= 1.3f
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 64.dp)
                .padding(start = 12.dp, end = 8.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (onBackClick != null) {
                IconButton(onClick = onBackClick, modifier = Modifier.testTag("academic_navigate_up")) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Volver")
                }
            } else {
                Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = MaterialTheme.shapes.small) {
                    UeehShieldBadge(modifier = Modifier.padding(7.dp), size = 30.dp)
                }
                Spacer(modifier = Modifier.width(8.dp))
            }
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.Center
            ) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleLarge,
                    color = ac.textPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.labelSmall,
                    color = ac.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(modifier = Modifier.width(4.dp))
            SyncStatusChip(
                syncMode = syncMode,
                pendingOfflineCount = pendingOfflineCount,
                onClick = onSyncChipClick,
                compact = compactStatus,
            )
            Box(
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .clip(CircleShape)
                    .clickable(onClick = onProfileClick)
                    .testTag("profile_avatar_button")
                    .semantics {
                        val name = academicData.teacherProfile.fullName
                        contentDescription = if (name.isBlank()) "Abrir perfil docente" else "Abrir perfil docente de $name"
                    },
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.primary),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = academicData.teacherProfile.initials,
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.onPrimary
                    )
                }
            }
        }
        }
        HorizontalDivider(thickness = 1.dp, color = ac.barDivider)
    }
}

@Composable
fun SyncStatusChip(
    syncMode: SyncMode,
    pendingOfflineCount: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    compact: Boolean = false,
) {
    val ac = MaterialTheme.academicColors
    val bg: Color
    val fg: Color
    val border: Color
    val icon = when (syncMode) {
        SyncMode.SYNCED -> {
            bg = ac.successBg
            fg = ac.successText
            border = ac.successBorder
            Icons.Rounded.CheckCircle
        }
        SyncMode.OFFLINE -> {
            bg = ac.pendingBg
            fg = ac.pendingText
            border = ac.pendingBorder
            Icons.Rounded.CloudOff
        }
        SyncMode.PENDING_CHANGES -> {
            bg = ac.pendingBg
            fg = ac.pendingText
            border = ac.pendingBorder
            Icons.Rounded.WarningAmber
        }
        SyncMode.SYNCING -> {
            bg = MaterialTheme.colorScheme.primaryContainer
            fg = MaterialTheme.colorScheme.onPrimaryContainer
            border = MaterialTheme.colorScheme.primary.copy(alpha = 0.25f)
            Icons.Rounded.CheckCircle
        }
        SyncMode.CONFLICT, SyncMode.ERROR -> {
            bg = ac.conflictBg
            fg = ac.conflictText
            border = ac.conflictBorder
            Icons.Rounded.WarningAmber
        }
    }
    val label = when {
        (syncMode == SyncMode.OFFLINE || syncMode == SyncMode.PENDING_CHANGES) && pendingOfflineCount > 0 ->
            "${syncMode.chipLabel} ($pendingOfflineCount)"
        else -> syncMode.chipLabel
    }

    Box(
        modifier = modifier
            .minimumInteractiveComponentSize()
            .clip(RoundedCornerShape(50))
            .clickable(onClick = onClick)
            .testTag("sync_status_chip")
            .semantics { contentDescription = "Estado de sincronización: $label. Ver detalles." },
        contentAlignment = Alignment.Center
    ) {
        Surface(
            color = bg,
            shape = RoundedCornerShape(50),
            border = BorderStroke(1.dp, border)
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = fg,
                    modifier = Modifier.size(14.dp)
                )
                if (!compact) Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                    color = fg,
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
fun SemanticBadge(
    text: String,
    backgroundColor: Color,
    contentColor: Color,
    borderColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        color = backgroundColor,
        shape = RoundedCornerShape(50),
        border = BorderStroke(1.dp, borderColor)
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
            color = contentColor,
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
            maxLines = 1
        )
    }
}

@Composable
fun ShimmerBox(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 14.dp
) {
    val ac = MaterialTheme.academicColors
    val transition = rememberInfiniteTransition(label = "shimmer")
    val translate by transition.animateFloat(
        initialValue = -200f,
        targetValue = 900f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmer_translate"
    )
    val brush = Brush.linearGradient(
        colors = listOf(ac.shimmerBase, ac.shimmerHighlight, ac.shimmerBase),
        start = Offset(translate, 0f),
        end = Offset(translate + 260f, 120f)
    )
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(cornerRadius))
            .background(brush)
    )
}

@Composable
fun WorkloadSummaryList(modifier: Modifier = Modifier) {
    val academicData = LocalAcademicData.current
    val ac = MaterialTheme.academicColors
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        academicData.assignments.forEach { assignment ->
            Surface(
                color = ac.freeSlotBg,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, ac.subtleDivider)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .width(4.dp)
                            .height(34.dp)
                            .clip(RoundedCornerShape(50))
                            .background(assignment.subject.accentColor)
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = assignment.subject.fullName,
                            style = MaterialTheme.typography.titleSmall,
                            color = ac.textPrimary
                        )
                        Text(
                            text = "${assignment.courseDisplayName} · ${assignment.room}",
                            style = MaterialTheme.typography.bodySmall,
                            color = ac.textSecondary
                        )
                    }
                    Surface(
                        color = MaterialTheme.colorScheme.secondaryContainer,
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Text(
                            text = "${assignment.weeklyHours} h/sem",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                            color = MaterialTheme.colorScheme.onSecondaryContainer,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                }
            }
        }
    }
}
