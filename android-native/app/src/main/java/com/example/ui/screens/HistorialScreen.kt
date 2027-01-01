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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.model.GeneratedDocumentRecord
import com.example.model.HistoryFilter
import com.example.ui.components.InstitutionalChipRow
import com.example.ui.components.InstitutionalSearchField
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors

@Composable
fun HistorialScreen(
    records: List<GeneratedDocumentRecord>,
    searchQuery: String,
    filter: HistoryFilter,
    onSearchChange: (String) -> Unit,
    onFilterChange: (HistoryFilter) -> Unit,
    onReopenRecord: (GeneratedDocumentRecord) -> Unit,
    modifier: Modifier = Modifier
) {
    val ac = MaterialTheme.academicColors
    val filtered = remember(records, searchQuery, filter) {
        records.filter { rec ->
            val matchesFilter = when (filter) {
                HistoryFilter.ALL -> true
                HistoryFilter.BOLETINES -> !rec.isCertificateQuery
                HistoryFilter.CERTIFICADOS -> rec.isCertificateQuery
            }
            val q = searchQuery.trim()
            val matchesSearch = q.isEmpty() ||
                rec.title.contains(q, true) ||
                rec.targetLabel.contains(q, true) ||
                rec.typeLabel.contains(q, true)
            matchesFilter && matchesSearch
        }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 820.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surface)
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Historial documental docente",
                    style = MaterialTheme.typography.bodySmall,
                    color = ac.textSecondary
                )
                InstitutionalSearchField(
                    query = searchQuery,
                    onQueryChange = onSearchChange,
                    placeholder = "Buscar por documento, curso o estudiante…"
                )
                InstitutionalChipRow(
                    items = HistoryFilter.entries,
                    selectedItem = filter,
                    labelProvider = { it.label },
                    onSelect = onFilterChange,
                    keyPrefix = "hist_filter"
                )
            }
            HorizontalDivider(color = ac.cardBorder)

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (filtered.isEmpty()) {
                    item(key = "empty") {
                        Surface(
                            color = MaterialTheme.colorScheme.surface,
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, ac.cardBorder)
                        ) {
                            Text(
                                text = "No hay documentos que coincidan con el filtro.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = ac.textSecondary,
                                modifier = Modifier.fillMaxWidth().padding(20.dp)
                            )
                        }
                    }
                } else {
                    items(filtered, key = { it.id }) { rec ->
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .clickable { onReopenRecord(rec) },
                            color = MaterialTheme.colorScheme.surface,
                            shape = RoundedCornerShape(14.dp),
                            border = BorderStroke(1.dp, ac.cardBorder)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                val colors = MaterialTheme.colorScheme
                                val tint = if (rec.isCertificateQuery) colors.secondary else colors.primary
                                Box(
                                    modifier = Modifier
                                        .size(42.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (rec.isCertificateQuery) colors.secondaryContainer else colors.primaryContainer),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = if (rec.isCertificateQuery) Icons.Rounded.Description else Icons.Rounded.PictureAsPdf,
                                        contentDescription = null,
                                        tint = tint,
                                        modifier = Modifier.size(22.dp)
                                    )
                                }
                                Spacer(modifier = Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        text = rec.title,
                                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                        color = ac.textPrimary,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${rec.targetLabel} · ${rec.periodLabel}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = ac.textSecondary,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Text(rec.dateLabel, style = MaterialTheme.typography.labelSmall, color = ac.textTertiary)
                                        SemanticBadge(
                                            text = rec.actionLabel,
                                            backgroundColor = MaterialTheme.colorScheme.secondaryContainer,
                                            contentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                                            borderColor = ac.cardBorder
                                        )
                                    }
                                }
                                Icon(Icons.Rounded.OpenInNew, contentDescription = "Abrir vista previa", tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                            }
                        }
                    }
                }
            }
        }
    }
}
