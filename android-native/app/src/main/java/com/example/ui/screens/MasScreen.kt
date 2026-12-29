package com.example.ui.screens

import androidx.annotation.DrawableRes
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
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Class
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.MenuBook
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedCard
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.model.AppScreen
import com.example.model.SyncMode
import com.example.ui.theme.academicColors

private data class MenuItemData(
    val title: String,
    val subtitle: String,
    val icon: ImageVector? = null,
    @DrawableRes val iconRes: Int? = null,
    val tag: String,
    val isDestructive: Boolean = false,
    val onClick: () -> Unit
)

@Composable
fun MasScreen(
    syncMode: SyncMode,
    pendingCount: Int,
    onNavigate: (AppScreen) -> Unit,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier
) {
    val ac = MaterialTheme.academicColors

    val academicItems = listOf(
        MenuItemData("Estudiantes", "Consulta de nómina y resumen por curso", iconRes = R.drawable.ic_module_students, tag = "mas_estudiantes") {
            onNavigate(AppScreen.ESTUDIANTES)
        },
        MenuItemData("Mis asignaturas", "Matemática, Física y Razonamiento Lógico", icon = Icons.Rounded.MenuBook, tag = "mas_asignaturas") {
            onNavigate(AppScreen.MIS_ASIGNATURAS)
        },
        MenuItemData("Mis cursos", "5 paralelos asignados · solo consulta", icon = Icons.Rounded.Class, tag = "mas_cursos") {
            onNavigate(AppScreen.MIS_CURSOS)
        }
    )

    val documentItems = listOf(
        MenuItemData("Detalle de notas", "Vista para representantes y enlace temporal", iconRes = R.drawable.ic_doc_detail, tag = "mas_detalle_notas") {
            onNavigate(AppScreen.DETALLE_NOTAS)
        },
        MenuItemData("Boletines PDF", "Calificaciones, desarrollo y asistencia", iconRes = R.drawable.ic_doc_report, tag = "mas_boletines") {
            onNavigate(AppScreen.BOLETINES_PDF)
        },
        MenuItemData("Certificados", "Consulta y emisión institucional", iconRes = R.drawable.ic_doc_report, tag = "mas_certificados") {
            onNavigate(AppScreen.CERTIFICADOS)
        },
        MenuItemData("Informes de aprendizaje", "Parcial, trimestre y consolidado anual", iconRes = R.drawable.ic_doc_report, tag = "mas_informes") {
            onNavigate(AppScreen.INFORMES_APRENDIZAJE)
        },
        MenuItemData("Reporte de notas", "Por estudiante, asignatura y corte", iconRes = R.drawable.ic_doc_detail, tag = "mas_reporte_notas") {
            onNavigate(AppScreen.REPORTE_NOTAS)
        },
        MenuItemData("Consulta local de boletines", "Resumen de los datos descargados", iconRes = R.drawable.ic_doc_report, tag = "mas_boletin_local") {
            onNavigate(AppScreen.CONSULTA_BOLETIN_LOCAL)
        },
        MenuItemData("Historial documental", "Documentos generados", iconRes = R.drawable.ic_doc_history, tag = "mas_historial") {
            onNavigate(AppScreen.HISTORIAL_DOCUMENTAL)
        }
    )

    val syncSubtitle = if (pendingCount > 0) "${syncMode.sheetTitle} ($pendingCount pendientes)" else syncMode.sheetTitle
    val accountItems = listOf(
        MenuItemData("Perfil docente", "Cuenta institucional", icon = Icons.Rounded.Person, tag = "mas_perfil") {
            onNavigate(AppScreen.PERFIL_DOCENTE)
        },
        MenuItemData("Estado de sincronización", syncSubtitle, icon = Icons.Rounded.Sync, tag = "mas_sync") {
            onNavigate(AppScreen.CENTRO_SINCRONIZACION)
        },
        MenuItemData("Configuración personal", "Preferencias visuales y de interfaz", icon = Icons.Rounded.Settings, tag = "mas_config") {
            onNavigate(AppScreen.CONFIGURACION_PERSONAL)
        },
        MenuItemData("Acerca de la aplicación", "Prototipo nativo U.E. Emiliano Hinostroza", icon = Icons.Rounded.Info, tag = "mas_acerca") {
            onNavigate(AppScreen.ACERCA_DE)
        },
        MenuItemData("Cerrar sesión", "Salir de Gestión Docente", icon = Icons.AutoMirrored.Rounded.Logout, tag = "mas_logout", isDestructive = true) {
            onSignOut()
        }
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
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            item(key = "sec_gestion") {
                MenuSectionCard(title = "Gestión académica", items = academicItems)
            }
            item(key = "sec_docs") {
                MenuSectionCard(title = "Documentos", items = documentItems)
            }
            item(key = "sec_cuenta") {
                MenuSectionCard(title = "Mi cuenta", items = accountItems)
            }
        }
    }
}

@Composable
private fun MenuSectionCard(
    title: String,
    items: List<MenuItemData>
) {
    val ac = MaterialTheme.academicColors
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
            color = ac.textSecondary,
            modifier = Modifier.padding(horizontal = 4.dp)
        )
        OutlinedCard(
            modifier = Modifier.shadow(
                elevation = 2.dp,
                shape = RoundedCornerShape(18.dp),
                ambientColor = ac.shadowAmbient,
                spotColor = ac.shadowSpot
            ),
            shape = RoundedCornerShape(18.dp),
            colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface),
            border = BorderStroke(1.dp, ac.cardBorder),
            elevation = CardDefaults.outlinedCardElevation(defaultElevation = 0.dp)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                items.forEachIndexed { idx, item ->
                    val tint: Color = if (item.isDestructive) ac.conflictText else MaterialTheme.colorScheme.primary
                    val iconBg: Color = if (item.isDestructive) ac.conflictBg else ac.docIconBg
                    val iconBorder: Color = if (item.isDestructive) ac.conflictBorder else ac.docIconBorder
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(onClick = item.onClick)
                            .padding(horizontal = 16.dp, vertical = 13.dp)
                            .testTag(item.tag),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(44.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(iconBg)
                                .border(1.dp, iconBorder, RoundedCornerShape(12.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            when {
                                item.iconRes != null -> Icon(
                                    painter = painterResource(id = item.iconRes),
                                    contentDescription = null,
                                    tint = tint,
                                    modifier = Modifier.size(23.dp)
                                )
                                item.icon != null -> Icon(
                                    imageVector = item.icon,
                                    contentDescription = null,
                                    tint = tint,
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = item.title,
                                style = MaterialTheme.typography.titleSmall,
                                color = if (item.isDestructive) ac.conflictText else ac.textPrimary
                            )
                            Spacer(modifier = Modifier.height(1.dp))
                            Text(
                                text = item.subtitle,
                                style = MaterialTheme.typography.bodySmall,
                                color = ac.textSecondary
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
                    if (idx < items.lastIndex) {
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
