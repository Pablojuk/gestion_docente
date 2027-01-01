package com.example.auth

import android.net.Uri
import com.example.BuildConfig
import com.example.data.local.DeviceVault
import com.example.data.remote.jsonObject
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal class TeacherOAuth(
    private val vault: DeviceVault,
    val client: String = BuildConfig.ANDROID_OAUTH_CLIENT_ID,
    private val portal: String = BuildConfig.ANDROID_AUTH_ORIGIN,
) {
    val enabled get() = client.isNotEmpty()
    val redirect = "${BuildConfig.APPLICATION_ID}://auth/callback"
    private val random = SecureRandom()

    suspend fun begin(): Uri = withContext(Dispatchers.IO) {
        check(enabled)
        val state = secret()
        val verifier = secret()
        vault.saveAuthorization(jsonObject(
            "state" to state, "verifier" to verifier, "issued" to System.currentTimeMillis(), "client" to client,
        ).toString())
        val challenge = base64(MessageDigest.getInstance("SHA-256").digest(verifier.toByteArray(Charsets.US_ASCII)))
        Uri.parse(portal).buildUpon().appendPath("start")
            .appendQueryParameter("redirect_uri", redirect)
            .appendQueryParameter("state", state)
            .appendQueryParameter("code_challenge", challenge)
            .build()
    }

    suspend fun consume(uri: Uri): Map<String, String>? = withContext(Dispatchers.IO) {
        if (!enabled || !uri.isHierarchical || uri.encodedFragment != null ||
            uri.scheme != BuildConfig.APPLICATION_ID || uri.encodedAuthority != "auth" ||
            uri.encodedPath != "/callback") return@withContext null
        val pending = vault.readAuthorization()?.let(::JSONObject) ?: return@withContext null
        val state = uri.getQueryParameters("state").singleOrNull()
        if (pending.optString("client") != client || pending.optString("state") != state) return@withContext null
        vault.clearAuthorization()
        if (System.currentTimeMillis() - pending.getLong("issued") !in 0L..600_000L)
            throw AccessDenied("El acceso expiró. Vuelve a iniciarlo.")
        val code = uri.getQueryParameters("code").singleOrNull()
        if ("error" in uri.queryParameterNames || code.isNullOrBlank() || code.length > 512)
            throw AccessDenied("Se canceló el acceso docente. Vuelve a intentarlo.")
        mapOf("grant_type" to "authorization_code", "client_id" to client,
            "redirect_uri" to redirect, "code" to code, "code_verifier" to pending.getString("verifier"))
    }

    private fun secret() = base64(ByteArray(32).also(random::nextBytes))
    private fun base64(bytes: ByteArray) = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
}
