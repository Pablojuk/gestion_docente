package com.example.ui.screens

import android.app.DatePickerDialog
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.ui.components.PrimaryActionButton
import com.example.data.humanDate
import java.time.LocalDate

@Composable
internal fun AttendanceDateSelector(date: LocalDate, enabled: Boolean, onGo: (LocalDate) -> Unit) {
    val context = LocalContext.current
    var pending by rememberSaveable(date.toString()) { mutableStateOf(date.toString()) }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically) {
        OutlinedButton(enabled = enabled, onClick = {
            val selected = LocalDate.parse(pending)
            DatePickerDialog(context, { _, year, month, day ->
                pending = LocalDate.of(year, month + 1, day).toString()
            }, selected.year, selected.monthValue - 1, selected.dayOfMonth).show()
        }, shape = MaterialTheme.shapes.small,
            modifier = Modifier.weight(1f).heightIn(min = 48.dp).testTag("attendance_calendar")) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.CalendarMonth, contentDescription = null, modifier = Modifier.size(18.dp))
                Text("Fecha · ${humanDate(pending)}")
            }
        }
        PrimaryActionButton(enabled = enabled, onClick = { onGo(LocalDate.parse(pending)) },
            modifier = Modifier.heightIn(min = 48.dp).testTag("attendance_date_go")) { Text("Ir") }
    }
}

@Composable
internal fun AttendanceNotice(message: String, isError: Boolean = false) {
    val colors = MaterialTheme.colorScheme
    Surface(shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth(),
        color = if (isError) colors.errorContainer else colors.tertiaryContainer,
        contentColor = if (isError) colors.onErrorContainer else colors.onTertiaryContainer) {
        Text(message, Modifier.padding(12.dp), style = MaterialTheme.typography.bodyMedium)
    }
}
