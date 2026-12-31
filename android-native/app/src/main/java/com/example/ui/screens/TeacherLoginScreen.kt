package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Login
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.ui.components.PrimaryActionButton
import com.example.ui.components.UeehShieldBadge
import com.example.ui.theme.academicColors

@Composable
internal fun TeacherLoginScreen(
    busy: Boolean,
    error: String?,
    onSignIn: (String, String) -> Unit,
    onRecover: (() -> Unit)?,
    modifier: Modifier = Modifier,
    onBrowserSignIn: (() -> Unit)? = null,
    progress: String = "Verificando acceso…",
    onBiometricUnlock: (() -> Unit)? = null,
    biometricBusy: Boolean = false,
) {
    val ac = MaterialTheme.academicColors
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .verticalScroll(rememberScrollState()),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(Modifier.widthIn(max = 480.dp).fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            val colors = MaterialTheme.colorScheme
            Column(
                modifier = Modifier.fillMaxWidth()
                    .background(Brush.linearGradient(listOf(colors.primary, colors.secondary)))
                    .padding(start = 20.dp, top = 32.dp, end = 20.dp, bottom = 28.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Surface(color = colors.surface, shape = MaterialTheme.shapes.medium) {
                    UeehShieldBadge(modifier = Modifier.padding(10.dp), size = 48.dp)
                }
                Text("Acceso institucional", color = colors.onPrimary,
                    style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center)
            }
            Surface(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                color = colors.surface,
                shape = MaterialTheme.shapes.large,
                border = BorderStroke(1.dp, ac.cardBorder),
            ) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Gestión Docente",
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                    color = ac.textPrimary,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = "Unidad Educativa Emiliano Hinostroza\nAMIE 01H01289",
                    style = MaterialTheme.typography.bodySmall,
                    color = ac.textSecondary,
                    textAlign = TextAlign.Center
                )

                if (error != null) {
                    Surface(shape = MaterialTheme.shapes.small, color = colors.errorContainer,
                        contentColor = colors.onErrorContainer) {
                        Text(error, style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.fillMaxWidth().padding(12.dp).testTag("login_error"))
                    }
                }

                if (onBrowserSignIn == null) {
                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = { Text("Correo institucional") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                        enabled = !busy,
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = MaterialTheme.shapes.small,
                    )
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("Contraseña") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                        enabled = !busy,
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = MaterialTheme.shapes.small,
                    )
                }

                if (onBiometricUnlock != null) {
                    PrimaryActionButton(onClick = onBiometricUnlock, enabled = !busy && !biometricBusy,
                        shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp)
                            .testTag("teacher_biometric_unlock")) {
                        Text("Desbloquear con huella digital")
                    }
                }
                PrimaryActionButton(
                    onClick = {
                        if (onBrowserSignIn != null) onBrowserSignIn()
                        else {
                            onSignIn(email, password)
                            password = ""
                        }
                    },
                    enabled = !busy && !biometricBusy && (onBrowserSignIn != null || email.isNotBlank() && password.isNotEmpty()),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().heightIn(min = 50.dp).testTag("teacher_login_button")
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Login, contentDescription = null, modifier = Modifier.size(18.dp))
                        Text(if (onBrowserSignIn != null) "Ingresar con cuenta institucional" else "Ingresar",
                            textAlign = TextAlign.Center, style = MaterialTheme.typography.labelLarge)
                    }
                }
                if (busy) {
                    LinearProgressIndicator(Modifier.fillMaxWidth())
                    Text(progress, style = MaterialTheme.typography.bodySmall, color = ac.textPrimary,
                        modifier = Modifier.testTag("login_progress"))
                }

                if (onRecover != null) OutlinedButton(
                    onClick = onRecover,
                    enabled = !busy,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, ac.cardBorder),
                    modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                ) {
                    Text("Recuperar contraseña", color = MaterialTheme.colorScheme.primary)
                }
                Surface(color = colors.surfaceContainer, contentColor = colors.onSurfaceVariant,
                    shape = MaterialTheme.shapes.small) {
                    Row(Modifier.fillMaxWidth().padding(12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.Lock, contentDescription = null, modifier = Modifier.size(18.dp))
                        Text("Los registros sin conexión se guardan cifrados en el dispositivo.",
                            style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
            }
            Spacer(Modifier.height(20.dp))
            Text("San Salvador de Cañaribamba, Santa Isabel, Azuay",
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
                style = MaterialTheme.typography.labelSmall, color = ac.textTertiary, textAlign = TextAlign.Center)
        }
    }

}
