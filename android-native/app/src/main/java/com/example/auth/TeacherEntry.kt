package com.example.auth

import android.app.Application
import com.example.update.AppUpdates
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import androidx.activity.compose.LocalActivity
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import com.example.ui.components.InstitutionalDialog
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.data.AcademicData
import com.example.data.DocenteApplication
import com.example.data.LocalAcademicData
import com.example.data.documentLinkRoot
import com.example.data.qaSimulationPeriod
import com.example.data.local.LegacyOriginRequired
import com.example.data.local.LocalStorageUnavailable
import com.example.data.remote.SupabaseFailure
import com.example.ui.AcademicApp
import com.example.ui.AcademicViewModel
import com.example.ui.screens.TeacherLoginScreen
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

internal data class EntryState(
    val busy: Boolean = true, val data: AcademicData? = null, val message: String? = null,
    val progress: String = "Verificando acceso…",
    val lockedOwner: String? = null,
    val biometricEnabled: Boolean = false,
    val offerBiometrics: Boolean = false,
    val biometricBusy: Boolean = false,
    val sessionEpoch: Int = 0,
)

internal class TeacherEntryModel(application: Application) : AndroidViewModel(application) {
    private val repository = (application as DocenteApplication).academic
    private val state = MutableStateFlow(EntryState())
    val entry = state.asStateFlow()

    val scoped = repository.auth.scoped
    private val biometrics = repository.biometrics
    private var backgroundAt: Long? = null
    private var invalidatedBiometricOwner: String? = null
    private var presentedOwner: String? = null
    private var sessionEpoch = 0
    private val initialization = start()

    init {
        viewModelScope.launch {
            repository.auth.reauthentication.collect { owner ->
                if (owner != null && (state.value.data?.owner == owner || state.value.lockedOwner == owner))
                    state.value = EntryState(busy = false, message = REAUTHENTICATE)
            }
        }
    }

    fun leavingForeground() { backgroundAt = SystemClock.elapsedRealtime() }

    fun returningToForeground() {
        val elapsed = backgroundAt?.let { SystemClock.elapsedRealtime() - it }
        backgroundAt = null
        val current = state.value
        val data = current.data ?: return
        if (current.biometricEnabled && elapsed != null && elapsed >= 60_000)
            state.value = EntryState(busy = false, lockedOwner = data.owner)
    }

    fun dismissBiometricOffer() {
        state.value.data?.owner?.let(biometrics::markOffered)
        state.value = state.value.copy(offerBiometrics = false)
    }

    fun setBiometrics(activity: FragmentActivity, enable: Boolean) {
        val snapshot = state.value
        val owner = snapshot.data?.owner ?: return
        if (snapshot.biometricBusy) return
        dismissBiometricOffer()
        if (!enable) {
            biometrics.disable(owner)
            state.value = state.value.copy(biometricEnabled = false)
            return
        }
        state.value = state.value.copy(biometricBusy = true)
        biometrics.request(activity, owner, enroll = true) { result ->
            if (state.value.data?.owner == owner) state.value = state.value.copy(
                biometricBusy = false, biometricEnabled = biometrics.enabled(owner), message = biometricMessage(result),
            )
        }
    }

    fun unlock(activity: FragmentActivity) {
        val snapshot = state.value
        val owner = snapshot.lockedOwner ?: return
        if (snapshot.busy || snapshot.biometricBusy) return
        state.value = snapshot.copy(biometricBusy = true, message = null)
        biometrics.request(activity, owner, enroll = false) { result ->
            if (state.value.lockedOwner == owner) {
                if (result == BiometricResult.Verified) viewModelScope.launch { restore(owner) }
                else {
                    if (result == BiometricResult.Invalidated) invalidatedBiometricOwner = owner
                    state.value = state.value.copy(biometricBusy = false, message = biometricMessage(result))
                }
            }
        }
    }

    private fun biometricMessage(result: BiometricResult) = when (result) {
        BiometricResult.Verified, BiometricResult.Cancelled -> null
        BiometricResult.Unavailable -> "La biometría no está disponible. Puedes ingresar con tu cuenta institucional."
        BiometricResult.Invalidated -> "La huella registrada cambió o su clave no está disponible. Ingresa con tu cuenta institucional."
    }

    private fun present(data: AcademicData, institutionalOAuth: Boolean = false) {
        if (presentedOwner != data.owner) sessionEpoch++
        presentedOwner = data.owner
        if (institutionalOAuth && invalidatedBiometricOwner == data.owner) {
            biometrics.disable(data.owner)
            invalidatedBiometricOwner = null
        }
        state.value = EntryState(busy = false, data = data, biometricEnabled = biometrics.enabled(data.owner),
            offerBiometrics = institutionalOAuth && !biometrics.enabled(data.owner) && !biometrics.offered(data.owner) && biometrics.available(),
            sessionEpoch = sessionEpoch)
        repository.schedule(data.owner)
    }

    fun beginOAuth(open: (Uri) -> Unit) = viewModelScope.launch {
        if (state.value.busy) return@launch
        state.value = state.value.copy(busy = true, message = null)
        try {
            open(repository.auth.beginOAuth())
            state.value = state.value.copy(busy = false)
        } catch (failure: CancellationException) {
            throw failure
        } catch (failure: Exception) {
            state.value = state.value.copy(busy = false, message = message(failure))
        }
    }

    fun completeOAuth(callback: Uri) = viewModelScope.launch {
        initialization.join()
        if (state.value.data != null || state.value.busy) return@launch
        state.value = state.value.copy(busy = true, message = null)
        try {
            val access = repository.completeOAuth(callback)
            if (access == null) state.value = state.value.copy(busy = false)
            else present(loadAcademicData(access), institutionalOAuth = true)
        } catch (failure: CancellationException) {
            throw failure
        } catch (failure: Exception) {
            state.value = state.value.copy(busy = false, message = message(failure))
        }
    }

    private fun start() = viewModelScope.launch {
        try {
            val blocked = repository.auth.reauthenticationOwner()
            val owner = repository.auth.savedOwner()
            when {
                blocked != null -> state.value = EntryState(busy = false, message = REAUTHENTICATE)
                owner == null -> state.value = EntryState(busy = false)
                biometrics.enabled(owner) -> state.value = EntryState(busy = false, lockedOwner = owner)
                else -> restore(owner)
            }
        } catch (failure: CancellationException) {
            throw failure
        } catch (failure: Exception) {
            state.value = EntryState(busy = false, message = message(failure))
        }
    }

    private suspend fun restore(owner: String) {
        state.value = state.value.copy(busy = true, biometricBusy = false)
        try {
            val data = try {
                repository.auth.access(owner, recheck = true)?.let { loadAcademicData(it) }
            } catch (_: IOException) {
                repository.cached(owner, qaSimulationPeriod)
            } catch (failure: SupabaseFailure) {
                if (failure.status < 500) throw failure
                repository.cached(owner, qaSimulationPeriod)
            }
            if (data == null) state.value = state.value.copy(busy = false,
                message = "Conéctate a internet para verificar tu cuenta docente y descargar los datos.")
            else present(data)
        } catch (failure: CancellationException) {
            throw failure
        } catch (failure: Exception) {
            state.value = EntryState(busy = false, message = message(failure))
        }
    }

    fun signIn(email: String, password: String) {
        if (state.value.busy) return
        state.value = EntryState(busy = true)
        viewModelScope.launch {
            try {
                val access = repository.signIn(email, password)
                present(loadAcademicData(access))
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: Exception) {
                state.value = EntryState(busy = false, message = message(failure))
            }
        }
    }

    private suspend fun loadAcademicData(access: TeacherAccess): AcademicData {
        state.value = state.value.copy(progress = "Cargando horario, estudiantes y calificaciones…")
        return repository.refresh(access)
    }

    fun signOut(owner: String) {
        if (state.value.busy) return
        state.value = state.value.copy(busy = true)
        viewModelScope.launch {
            try {
                repository.signOut(owner)
                presentedOwner = null
                state.value = EntryState(busy = false)
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: Exception) {
                state.value = state.value.copy(busy = false, message = message(failure))
            }
        }
    }

    fun academicModel(data: AcademicData) = AcademicViewModel(data, repository, onSignOut = { signOut(data.owner) },
        onAccessLost = { state.value = EntryState(busy = false, message = it) })

    private fun message(failure: Exception) = when (failure) {
        is AccessDenied -> failure.message
        is LegacyOriginRequired -> "Confirma el entorno de origen antes de importar los datos de la instalación anterior."
        is LocalStorageUnavailable -> "No se pudo abrir el almacén cifrado. Los registros se conservaron. Inténtalo otra vez."
        is IOException -> "No se pudo conectar con el sistema. Comprueba tu conexión e inténtalo otra vez."
        is SupabaseFailure -> if (failure.status == 400 && failure.code == "invalid_credentials")
            "El correo o la contraseña no coinciden." else "El sistema académico no pudo completar el acceso."
        else -> "No se pudo preparar la sesión docente."
    }
}

@Composable
internal fun TeacherEntry(callback: Intent? = null, model: TeacherEntryModel = viewModel(), updates: AppUpdates? = null) {
    LaunchedEffect(callback) {
        if (callback?.action == Intent.ACTION_VIEW) callback.data?.let(model::completeOAuth)
    }
    val state by model.entry.collectAsStateWithLifecycle()
    val data = state.data
    val context = LocalContext.current
    val activity = LocalActivity.current as? FragmentActivity
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { model.leavingForeground() }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { model.returningToForeground() }
    if (data == null) {
        TeacherLoginScreen(
            busy = state.busy,
            progress = state.progress,
            error = state.message,
            onSignIn = model::signIn,
            onBiometricUnlock = activity?.takeIf { state.lockedOwner != null }?.let { host -> { model.unlock(host) } },
            biometricBusy = state.biometricBusy,
            onBrowserSignIn = if (model.scoped) {
                { model.beginOAuth { uri -> context.startActivity(Intent(Intent.ACTION_VIEW, uri)) } }
            } else null,
            onRecover = documentLinkRoot?.let { root ->
                { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(root))) }
            },
        )
    } else {
        key(data.owner) {
            val academic: AcademicViewModel = viewModel(key = "academic-${data.owner}-${state.sessionEpoch}") { model.academicModel(data) }
            LaunchedEffect(data.updatedAt) { academic.resumeWith(data) }
            val current by academic.academicData.collectAsStateWithLifecycle()
            CompositionLocalProvider(LocalAcademicData provides current) {
                AcademicApp(viewModel = academic, sessionMessage = state.message,
                    biometricEnabled = state.biometricEnabled, updates = updates,
                    onBiometricChange = activity?.let { host -> { enabled -> model.setBiometrics(host, enabled) } })
            }
        }
    }
    if (state.offerBiometrics && activity != null) {
        InstitutionalDialog(onDismissRequest = model::dismissBiometricOffer,
            title = { Text("¿Deseas activar el acceso con huella digital?") },
            text = { Text("Desbloquea Gestión Docente con la biometría configurada en este dispositivo.") },
            confirmButton = { TextButton(onClick = { model.setBiometrics(activity, true) }) { Text("Activar huella digital") } },
            dismissButton = { TextButton(onClick = model::dismissBiometricOffer) { Text("Ahora no") } })
    }
}
