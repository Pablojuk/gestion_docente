package com.example.auth

import android.app.Application
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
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
import com.example.data.remote.SupabaseFailure
import com.example.ui.AcademicApp
import com.example.ui.AcademicViewModel
import com.example.ui.screens.TeacherLoginScreen
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

internal data class EntryState(val busy: Boolean = true, val data: AcademicData? = null, val message: String? = null)

internal class TeacherEntryModel(application: Application) : AndroidViewModel(application) {
    private val repository = (application as DocenteApplication).academic
    private val state = MutableStateFlow(EntryState())
    val entry = state.asStateFlow()

    init { start() }

    private fun start() = viewModelScope.launch {
        try {
            val owner = repository.auth.savedOwner()
            if (owner == null) {
                state.value = EntryState(busy = false)
                return@launch
            }
            val data = try {
                val access = repository.auth.access(owner, recheck = true)
                access?.let { repository.refresh(it) }
            } catch (_: IOException) {
                repository.cached(owner)
            } catch (failure: SupabaseFailure) {
                if (failure.status < 500) throw failure
                repository.cached(owner)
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
                val data = repository.refresh(access)
                state.value = EntryState(busy = false, data = data)
                repository.schedule(data.owner)
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: Exception) {
                state.value = EntryState(busy = false, message = message(failure))
            }
        }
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
        is IOException -> "No se pudo conectar con el sistema. Comprueba tu conexión e inténtalo otra vez."
        is SupabaseFailure -> if (failure.status == 400 && failure.code == "invalid_credentials")
            "El correo o la contraseña no coinciden." else "El sistema académico no pudo completar el acceso."
        else -> "No se pudo preparar la sesión docente."
    }
}

@Composable
internal fun TeacherEntry(model: TeacherEntryModel = viewModel()) {
    val state by model.entry.collectAsStateWithLifecycle()
    val data = state.data
    val context = LocalContext.current
    if (data == null) {
        TeacherLoginScreen(
            busy = state.busy,
            error = state.message,
            onSignIn = model::signIn,
            onRecover = {
                val web = Intent(Intent.ACTION_VIEW, Uri.parse("https://pablojuk.github.io/gestion_docente/"))
                context.startActivity(web)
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
