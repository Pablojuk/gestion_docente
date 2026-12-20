package com.example.auth

import com.example.data.local.DeviceVault
import com.example.data.remote.SupabaseApi
import com.example.data.remote.SupabaseFailure
import com.example.data.remote.jsonObject
import com.example.data.remote.objects
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

internal data class TeacherIdentity(val accountId: String, val teacherId: String, val email: String, val name: String)
internal data class TeacherAccess(val identity: TeacherIdentity, val token: String)
internal class AccessDenied(message: String) : Exception(message)

internal class TeacherAuth(private val api: SupabaseApi, private val vault: DeviceVault) {
    private val lock = Mutex()
    private data class Tokens(val access: String, val refresh: String, val user: String, val expires: Long)
    private var session: Tokens? = null
    private var current: TeacherAccess? = null

    suspend fun signIn(email: String, password: String, expectedOwner: String?): TeacherAccess = lock.withLock {
        val next = decode(api.auth("token?grant_type=password", body = jsonObject("email" to email.trim(), "password" to password)))
        try {
            if (expectedOwner != null && next.user != expectedOwner) {
                throw AccessDenied("Inicia sesión con la cuenta que tiene cambios pendientes.")
            }
            authorize(next)
        } catch (failure: AccessDenied) {
            revoke(next.access)
            throw failure
        }
    }

    suspend fun savedOwner(): String? = withContext(Dispatchers.IO) {
        vault.readSession()?.let { JSONObject(it).getString("user") }
    }

    suspend fun access(expectedOwner: String? = null, recheck: Boolean = false): TeacherAccess? = lock.withLock {
        val active = session
        if (active != null && active.expires - secondsNow() > 60) {
            if (expectedOwner != null && expectedOwner != active.user) return@withLock null
            return@withLock if (recheck) verify(active) else current ?: verify(active)
        }
        val text = withContext(Dispatchers.IO) { vault.readSession() } ?: return@withLock null
        val saved = JSONObject(text)
        val owner = saved.getString("user")
        if (expectedOwner != null && expectedOwner != owner) return@withLock null
        val refreshed = try {
            decode(api.auth("token?grant_type=refresh_token", body = jsonObject("refresh_token" to saved.getString("refresh"))))
        } catch (failure: SupabaseFailure) {
            if (failure.status == 400 || failure.status == 401 || failure.status == 403) {
                invalidate()
                throw AccessDenied("La sesión venció. Ingresa nuevamente con tu cuenta institucional.")
            }
            throw failure
        }
        if (refreshed.user != owner) {
            invalidate()
            throw AccessDenied("La sesión guardada pertenece a otra cuenta.")
        }
        authorize(refreshed)
    }

    suspend fun signOut() = lock.withLock {
        val token = session?.access
        invalidate()
        if (token != null) revoke(token)
    }

    private suspend fun invalidate() {
        session = null
        current = null
        withContext(Dispatchers.IO) { vault.clearSession() }
    }

    private suspend fun revoke(token: String) {
        try {
            api.auth("logout?scope=local", token, JSONObject())
        } catch (_: java.io.IOException) {
            // La sesión local se elimina incluso si el servidor no responde.
        } catch (_: SupabaseFailure) {
            // Supabase puede haber revocado esta sesión previamente.
        }
    }

    private suspend fun authorize(tokens: Tokens): TeacherAccess {
        val access = verify(tokens)
        withContext(Dispatchers.IO) {
            vault.saveSession(jsonObject("user" to tokens.user, "refresh" to tokens.refresh).toString())
        }
        session = tokens
        current = access
        return access
    }

    private suspend fun verify(tokens: Tokens): TeacherAccess {
        try {
            val user = api.auth("user", token = tokens.access) as JSONObject
            check(user.getString("id") == tokens.user)
            val roles = (api.rpc("roles_de_sesion", JSONObject(), tokens.access) as JSONArray).objects()
                .map { it.getString("role") }.toSet()
            if (roles != setOf("docente")) {
                throw AccessDenied(if ("docente" in roles) "Esta cuenta requiere un acceso docente separado."
                    else "La cuenta no tiene un rol docente activo en Gestión Docente.")
            }
            val teacher = api.read("docentes", tokens.access, mapOf(
                "select" to "id_docente,nombres,apellidos,user_id", "user_id" to "eq.${tokens.user}", "activo" to "eq.true",
                "order" to "id_docente.asc",
            )).singleOrNull() ?: throw AccessDenied("La cuenta no está vinculada a un perfil docente activo.")
            return TeacherAccess(TeacherIdentity(
                tokens.user, teacher.getString("id_docente"), user.getString("email"),
                "${teacher.getString("nombres")} ${teacher.getString("apellidos")}",
            ), tokens.access)
        } catch (failure: AccessDenied) {
            invalidate()
            throw failure
        } catch (failure: SupabaseFailure) {
            if (failure.status != 401 && failure.status != 403) throw failure
            invalidate()
            throw AccessDenied("La sesión ya no tiene acceso al sistema académico.")
        }
    }

    private fun decode(payload: Any?): Tokens {
        val data = payload as JSONObject
        val owner = data.getJSONObject("user").getString("id")
        require(runCatching { java.util.UUID.fromString(owner).toString() == owner }.getOrDefault(false))
        return Tokens(data.getString("access_token"), data.getString("refresh_token"), owner,
            data.optLong("expires_at", secondsNow() + data.getLong("expires_in")))
    }

    private fun secondsNow() = System.currentTimeMillis() / 1_000
}
