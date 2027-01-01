package com.example.auth

import android.net.Uri
import com.example.data.local.DeviceVault
import com.example.data.remote.SupabaseApi
import com.example.data.remote.SupabaseFailure
import com.example.data.remote.jsonObject
import com.example.data.remote.objects
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

internal data class TeacherIdentity(val accountId: String, val teacherId: String, val email: String, val name: String)
internal data class TeacherAccess(val identity: TeacherIdentity, val token: String, val scoped: Boolean = false)
internal class AccessDenied(message: String) : Exception(message)

internal class TeacherAuth(private val api: SupabaseApi, private val vault: DeviceVault) {
    private val lock = Mutex()
    private val oauth = TeacherOAuth(vault)
    val scoped get() = oauth.enabled
    private data class Tokens(val access: String, val refresh: String, val user: String?, val expires: Long)
    private var session: Tokens? = null
    private var current: TeacherAccess? = null
    private val blocked = MutableStateFlow<String?>(null)
    val reauthentication = blocked.asStateFlow()

    suspend fun reauthenticationOwner(): String? = withContext(Dispatchers.IO) { vault.reauthenticationOwner() }

    suspend fun beginOAuth(): Uri = lock.withLock { oauth.begin() }

    suspend fun completeOAuth(uri: Uri, expectedOwner: String?): TeacherAccess? = lock.withLock {
        val fields = oauth.consume(uri) ?: return@withLock null
        accept(decode(api.oauth(fields)), expectedOwner)
    }

    suspend fun signIn(email: String, password: String, expectedOwner: String?): TeacherAccess = lock.withLock {
        check(!scoped)
        val next = decode(api.auth("token?grant_type=password", body = jsonObject("email" to email.trim(), "password" to password)))
        accept(next, expectedOwner)
    }

    private suspend fun accept(tokens: Tokens, expectedOwner: String?): TeacherAccess =
        try {
            authorize(tokens, expectedOwner)
        } catch (failure: AccessDenied) {
            revoke(tokens.access)
            throw failure
        }

    suspend fun savedOwner(): String? = withContext(Dispatchers.IO) {
        vault.readSession()?.let { JSONObject(it).getString("user") }
    }

    suspend fun access(expectedOwner: String? = null, recheck: Boolean = false): TeacherAccess? = lock.withLock {
        if (reauthenticationOwner() != null) throw AccessDenied(REAUTHENTICATE)
        val active = session
        if (active != null && active.expires - secondsNow() > 60) {
            if (expectedOwner != null && expectedOwner != active.user) return@withLock null
            return@withLock if (recheck) recheck(active) else current ?: recheck(active)
        }
        val text = withContext(Dispatchers.IO) { vault.readSession() } ?: return@withLock null
        val saved = JSONObject(text)
        val owner = saved.getString("user")
        if (saved.optString("client") != oauth.client || expectedOwner != null && expectedOwner != owner) return@withLock null
        val refresh = saved.getString("refresh")
        val refreshed = try {
            decode(if (scoped) api.oauth(mapOf(
                "grant_type" to "refresh_token", "client_id" to oauth.client, "refresh_token" to refresh,
            )) else api.auth("token?grant_type=refresh_token", body = jsonObject("refresh_token" to refresh)))
        } catch (failure: SupabaseFailure) {
            if (failure.status == 400 || failure.status == 401 || failure.status == 403) {
                invalidate(owner)
                throw AccessDenied(REAUTHENTICATE)
            }
            throw failure
        }
        if (scoped) save(refreshed, owner)
        try {
            accept(refreshed, owner)
        } catch (failure: AccessDenied) {
            invalidate(owner)
            throw failure
        }
    }

    suspend fun signOut() = lock.withLock {
        val token = session?.access
        invalidate()
        withContext(Dispatchers.IO) { vault.clearAuthorization() }
        if (token != null) revoke(token)
    }

    private suspend fun invalidate(owner: String? = null) {
        session = null
        current = null
        withContext(Dispatchers.IO) {
            if (owner != null) vault.requireReauthentication(owner)
            vault.clearSession()
        }
        blocked.value = owner
    }

    private suspend fun revoke(token: String) {
        try {
            if (scoped) api.rpc("revocar_sesion_android", JSONObject(), token)
            else api.auth("logout?scope=local", token, JSONObject())
        } catch (_: IOException) {
            // La sesión local se elimina incluso si el servidor no responde.
        } catch (_: SupabaseFailure) {
            // Supabase puede haber revocado esta sesión previamente.
        }
    }

    private suspend fun save(tokens: Tokens, owner: String) = withContext(Dispatchers.IO) {
        vault.saveSession(jsonObject("user" to owner, "refresh" to tokens.refresh, "client" to oauth.client).toString())
    }

    private suspend fun authorize(tokens: Tokens, expectedOwner: String?): TeacherAccess {
        val access = verify(tokens)
        val owner = access.identity.accountId
        if (expectedOwner != null && owner != expectedOwner)
            throw AccessDenied("Inicia sesión con la cuenta que tiene cambios pendientes.")
        save(tokens, owner)
        session = tokens.copy(user = owner)
        current = access
        withContext(Dispatchers.IO) { vault.clearReauthentication() }
        blocked.value = null
        return access
    }

    private suspend fun recheck(tokens: Tokens): TeacherAccess = try {
        verify(tokens).also {
            if (it.identity.accountId != tokens.user) throw AccessDenied("La sesión guardada pertenece a otra cuenta.")
            current = it
        }
    } catch (failure: AccessDenied) {
        invalidate(tokens.user)
        throw failure
    }

    private suspend fun verify(tokens: Tokens): TeacherAccess {
        try {
            val identity = if (scoped) {
                val teacher = api.rpc("identificar_sesion_android", JSONObject(), tokens.access) as JSONObject
                TeacherIdentity(teacher.getString("id"), teacher.getString("teacher_id"),
                    teacher.getString("email"), teacher.getString("name"))
            } else {
                val user = api.auth("user", token = tokens.access) as JSONObject
                check(user.getString("id") == tokens.user)
                val roles = (api.rpc("roles_de_sesion", JSONObject(), tokens.access) as JSONArray).objects()
                    .map { it.getString("role") }.toSet()
                if (roles != setOf("docente")) {
                    throw AccessDenied(if ("docente" in roles) "El acceso docente para esta cuenta requiere activación institucional."
                        else "La cuenta no tiene un rol docente activo en Gestión Docente.")
                }
                val teacher = api.read("docentes", tokens.access, mapOf(
                    "select" to "id_docente,nombres,apellidos,user_id", "user_id" to "eq.${tokens.user}", "activo" to "eq.true",
                    "order" to "id_docente.asc",
                )).singleOrNull() ?: throw AccessDenied("La cuenta no está vinculada a un perfil docente activo.")
                TeacherIdentity(user.getString("id"), teacher.getString("id_docente"), user.getString("email"),
                    "${teacher.getString("nombres")} ${teacher.getString("apellidos")}")
            }
            require(java.util.UUID.fromString(identity.accountId).toString() == identity.accountId)
            return TeacherAccess(identity, tokens.access, scoped)
        } catch (failure: SupabaseFailure) {
            if (failure.status != 401 && failure.status != 403) throw failure
            throw AccessDenied("La sesión ya no tiene acceso al sistema académico.")
        }
    }

    private fun decode(payload: Any?): Tokens {
        val data = payload as JSONObject
        val owner = if (scoped) null else data.getJSONObject("user").getString("id").also {
            require(java.util.UUID.fromString(it).toString() == it)
        }
        return Tokens(data.getString("access_token"), data.getString("refresh_token"), owner,
            if (data.has("expires_at")) data.getLong("expires_at") else secondsNow() + data.getLong("expires_in"))
    }

    private fun secondsNow() = System.currentTimeMillis() / 1_000
}

internal const val REAUTHENTICATE = "Vuelve a ingresar con tu cuenta institucional. Los cambios pendientes se conservan en este dispositivo."
