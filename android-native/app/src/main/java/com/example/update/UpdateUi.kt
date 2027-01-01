package com.example.update

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.example.BuildConfig
import com.example.ui.components.InstitutionalDialog

@Composable
internal fun UpdateUi(model: AppUpdates, state: UpdateState, manual: Boolean, safe: Boolean, close: () -> Unit) {
    val release = state.release
    val compatible = release != null && model.compatible(release)
    if (!manual && (!safe || !compatible || state.dismissedCode == release?.code)) return
    val context = LocalContext.current
    val later = {
        if (release != null) model.dismiss(release.code)
        close()
    }
    InstitutionalDialog(onDismissRequest = later,
        title = { Text(if (manual) "Actualizar aplicación" else "Nueva versión disponible") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Versión instalada · ${BuildConfig.VERSION_NAME}")
                if (release != null) {
                    Text("Última versión disponible · ${release.version}")
                    Text("Publicación · ${release.published.take(10)}")
                    Text(release.notes, style = MaterialTheme.typography.bodySmall)
                }
                Text(if (state.checking) "Buscando actualizaciones…" else state.notice)
                if (!safe) Text("Guarda los borradores y resuelve los pendientes antes de actualizar.")
                if (manual) {
                    TextButton(onClick = { model.check(manual = true) }, enabled = !state.checking) {
                        Text("Buscar actualizaciones")
                    }
                    if (release != null) Text("SHA-256 · ${release.sha256}", style = MaterialTheme.typography.bodySmall)
                }
            }
        },
        confirmButton = {
            if (compatible && safe && !state.checking && release != null) {
                TextButton(onClick = {
                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(release.download))
                    try { context.startActivity(intent); later() }
                    catch (_: android.content.ActivityNotFoundException) { model.downloadUnavailable() }
                }) { Text(if (manual) "Actualizar aplicación" else "Actualizar ahora") }
            }
        },
        dismissButton = { TextButton(onClick = later) { Text(if (compatible) "Más tarde" else "Cerrar") } })
}
