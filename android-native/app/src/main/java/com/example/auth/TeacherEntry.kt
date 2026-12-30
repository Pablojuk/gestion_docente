package com.example.auth

import android.app.Application
import android.content.Intent
import android.net.Uri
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
)

internal class TeacherEntryModel(application: Application) : AndroidViewModel(application) {
    private val repository = (application as DocenteApplication).academic
    private val state = MutableStateFlow(EntryState())
    val entry = state.asStateFlow()

    val scoped = repository.auth.scoped
    private val initialization = start()

    fun beginOAuth(open: (Uri) -> Unit) = viewModelScope.launch {
        if (state.value.busy) return@launch
        state.value = EntryState(busy = true)
        try {
            open(repository.auth.beginOAuth())
            state.value = EntryState(busy = false)
        } catch (failure: CancellationException) {
            throw failure
        } catch (failure: Exception) {
            state.value = EntryState(busy = false, message = message(failure))
        }
    }

    fun completeOAuth(callback: Uri) = viewModelScope.launch {
        initialization.join()
        if (state.value.data != null || state.value.busy) return@launch
        state.value = EntryState(busy = true)
        try {
            val access = repository.completeOAuth(callback)
            val data = access?.let { loadAcademicData(it) }
            state.value = EntryState(busy = false, data = data)
            if (data != null) repository.schedule(data.owner)
        } catch (failure: CancellationException) {
            throw failure
        } catch (failure: Exception) {
            state.value = EntryState(busy = false, message = message(failure))
        }
    }

    private fun start() = viewModelScope.launch {
        try {
            val owner = repository.auth.savedOwner()
            if (owner == null) {
                state.value = EntryState(busy = false)
                return@launch
            }
            val data = try {
                val access = repository.auth.access(owner, recheck = true)
                access?.let { loadAcademicData(it) }
            } catch (_: IOException) {
                repository.cached(owner, qaSimulationPeriod)
            } catch (failure: SupabaseFailure) {
                if (failure.status < 500) throw failure
                repository.cached(owner, qaSimulationPeriod)
            }
            state.value = EntryState(busy = false, data = data, message = if (data == null)
                "Conéctate a internet para verificar tu cuenta docente y descargar los datos." else null)
            if (data != null) repository.schedule(data.owner)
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
                val data = loadAcademicData(access)
                state.value = EntryState(busy = false, data = data)
                repository.schedule(data.owner)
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
internal fun TeacherEntry(callback: Intent? = null, model: TeacherEntryModel = viewModel()) {
    LaunchedEffect(callback) {
        if (callback?.action == Intent.ACTION_VIEW) callback.data?.let(model::completeOAuth)
    }
    val state by model.entry.collectAsStateWithLifecycle()
    val data = state.data
    val context = LocalContext.current
    if (data == null) {
        TeacherLoginScreen(
            busy = state.busy,
            progress = state.progress,
            error = state.message,
            onSignIn = model::signIn,
            onBrowserSignIn = if (model.scoped) {
                { model.beginOAuth { uri -> context.startActivity(Intent(Intent.ACTION_VIEW, uri)) } }
            } else null,
            onRecover = documentLinkRoot?.let { root ->
                { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(root))) }
            },
        )
    } else {
        key(data.owner) {
            val academic: AcademicViewModel = viewModel(key = "academic-${data.owner}-${data.updatedAt}") { model.academicModel(data) }
            val current by academic.academicData.collectAsStateWithLifecycle()
            CompositionLocalProvider(LocalAcademicData provides current) {
                AcademicApp(viewModel = academic, sessionMessage = state.message)
            }
        }
    }
}
