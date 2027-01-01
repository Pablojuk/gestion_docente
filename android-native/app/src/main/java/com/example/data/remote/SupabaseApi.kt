package com.example.data.remote

import com.example.data.DocumentLogo
import java.io.ByteArrayOutputStream
import java.net.URLEncoder
import java.net.URL
import java.nio.charset.StandardCharsets
import javax.net.ssl.HttpsURLConnection
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener

internal data class ProfilePhotoResponse(val bytes: ByteArray?, val etag: String?, val unchanged: Boolean = false)

internal class SupabaseFailure(val status: Int, val code: String) : Exception("Supabase HTTP $status ($code)")
internal fun jsonObject(vararg fields: Pair<String, Any?>) = JSONObject().apply {
    fields.forEach { (name, value) -> put(name, value ?: JSONObject.NULL) }
}
internal fun JSONArray.objects(): List<JSONObject> = List(length(), ::getJSONObject)
internal fun JSONObject.text(name: String): String? = if (isNull(name)) null else getString(name)

internal interface AcademicSnapshotApi {
    suspend fun read(table: String, token: String, parameters: Map<String, String>): List<JSONObject>
    suspend fun rpcRows(name: String, body: JSONObject, token: String): List<JSONObject>
    suspend fun rpc(name: String, body: JSONObject, token: String): Any?
}

/** Cliente de Auth y PostgREST con una sola conexión de origen y sin redirecciones. */
internal class SupabaseApi(baseUrl: String, private val key: String) : AcademicSnapshotApi {
    private val endpoint = URL(baseUrl.trimEnd('/')).also {
        require(it.protocol == "https" && it.userInfo == null && it.query == null && it.ref == null)
        require(it.path.isEmpty() || it.path == "/")
    }.toString().trimEnd('/')

    suspend fun auth(path: String, token: String? = null, body: JSONObject? = null): Any? =
        request("/auth/v1/$path", emptyMap(), body, token)

    suspend fun oauth(fields: Map<String, String>): Any? =
        request("/auth/v1/oauth/token", emptyMap(), null, null, fields)

    override suspend fun rpc(name: String, body: JSONObject, token: String): Any? =
        request("/rest/v1/rpc/$name", emptyMap(), body, token)

    override suspend fun rpcRows(name: String, body: JSONObject, token: String): List<JSONObject> =
        pages { page -> request("/rest/v1/rpc/$name", page, body, token) }

    override suspend fun read(table: String, token: String, parameters: Map<String, String>): List<JSONObject> =
        pages { page -> request("/rest/v1/$table", parameters + page, null, token) }

    suspend fun documentLogo(path: String): DocumentLogo? = withContext(Dispatchers.IO) {
        val allowed = Regex("(institucional|mineduc)/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\\.png")
        if (!allowed.matches(path)) return@withContext null
        val connection = URL("$endpoint/storage/v1/object/public/identidad-grafica/$path").openConnection() as HttpsURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 5_000
            connection.readTimeout = 5_000
            val max = 5 * 1024 * 1024
            if (connection.responseCode != 200 || connection.contentLengthLong > max) return@withContext null
            val mime = connection.contentType?.substringBefore(';')
            if (mime !in setOf("image/png", "image/jpeg", "image/webp")) return@withContext null
            connection.inputStream.use { input ->
                val out = ByteArrayOutputStream()
                val buffer = ByteArray(8192)
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    if (out.size() + count > max) return@withContext null
                    out.write(buffer, 0, count)
                }
                val bytes = out.toByteArray()
                if (bytes.isEmpty()) null else DocumentLogo(checkNotNull(mime), bytes)
            }
        } catch (_: java.io.IOException) {
            null
        } finally {
            connection.disconnect()
        }
    }

    suspend fun profilePhoto(owner: String, token: String, etag: String?): ProfilePhotoResponse {
        require(owner.matches(Regex("[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}")))
        return photoRequest("GET", "/object/authenticated/fotografias-perfil/$owner/avatar.jpg?v=${System.currentTimeMillis()}", token) { connection ->
            connection.setRequestProperty("Cache-Control", "no-cache")
            etag?.let { connection.setRequestProperty("If-None-Match", it) }
            when (val status = connection.responseCode) {
                200 -> ProfilePhotoResponse(photoBytes(connection), connection.getHeaderField("ETag"))
                304 -> ProfilePhotoResponse(null, etag, unchanged = true)
                404 -> ProfilePhotoResponse(null, null)
                400 -> {
                    val error = connection.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                    val code = runCatching { JSONObject(error).optString("statusCode") }.getOrNull()
                    if (code == "404") ProfilePhotoResponse(null, null) else throw SupabaseFailure(status, "profile_photo")
                }
                else -> throw SupabaseFailure(status, "profile_photo")
            }
        }
    }

    suspend fun setProfilePhoto(owner: String, token: String, bytes: ByteArray?) {
        require(owner.matches(Regex("[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}")))
        val folder = "/object/fotografias-perfil"
        val path = "$owner/avatar.jpg"
        val payload = bytes ?: jsonObject("prefixes" to JSONArray(listOf(path))).toString().toByteArray()
        require(payload.isNotEmpty() && payload.size <= 256 * 1024)
        photoRequest(if (bytes == null) "DELETE" else "POST", if (bytes == null) folder else "$folder/$path", token) { connection ->
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", if (bytes == null) "application/json" else "image/jpeg")
            if (bytes != null) {
                connection.setRequestProperty("x-upsert", "true")
                connection.setRequestProperty("Cache-Control", "max-age=0")
            }
            connection.setFixedLengthStreamingMode(payload.size)
            connection.outputStream.use { it.write(payload) }
            val status = connection.responseCode
            if (status !in 200..299) throw SupabaseFailure(status, "profile_photo")
        }
    }

    private fun photoBytes(connection: HttpsURLConnection): ByteArray {
        val limit = 256 * 1024
        check(connection.contentType?.substringBefore(';') == "image/jpeg" && connection.contentLengthLong <= limit)
        return connection.inputStream.use { input ->
            val bytes = ByteArrayOutputStream()
            val buffer = ByteArray(8192)
            while (true) {
                val read = input.read(buffer)
                if (read < 0) break
                check(bytes.size() + read <= limit)
                bytes.write(buffer, 0, read)
            }
            bytes.toByteArray()
        }
    }

    private suspend fun <T> photoRequest(
        method: String, path: String, token: String, execute: (HttpsURLConnection) -> T,
    ): T = withContext(Dispatchers.IO) {
        val connection = URL("$endpoint/storage/v1$path").openConnection() as HttpsURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.useCaches = false
            connection.connectTimeout = 8_000
            connection.readTimeout = 12_000
            connection.requestMethod = method
            connection.setRequestProperty("apikey", key)
            connection.setRequestProperty("Authorization", "Bearer $token")
            execute(connection)
        } finally {
            connection.disconnect()
        }
    }

    private suspend fun pages(fetch: suspend (Map<String, String>) -> Any?): List<JSONObject> {
        val rows = mutableListOf<JSONObject>()
        val size = 250
        while (true) {
            val page = fetch(mapOf("limit" to size.toString(), "offset" to rows.size.toString())) as JSONArray
            rows.addAll(page.objects())
            if (page.length() < size) return rows
        }
    }

    private suspend fun request(
        path: String, params: Map<String, String>, body: JSONObject?, token: String?,
        form: Map<String, String>? = null,
    ): Any? =
        withContext(Dispatchers.IO) {
            check(key.isNotBlank()) { "Configura la clave publicable de Gestión Docente." }
            val query = params.entries.joinToString("&") { (name, value) -> "${encode(name)}=${encode(value)}" }
            val connection = URL(endpoint + path + if (query.isEmpty()) "" else "?$query").openConnection() as HttpsURLConnection
            try {
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 12_000
                connection.readTimeout = 20_000
                connection.setRequestProperty("apikey", key)
                connection.setRequestProperty("Accept", "application/json")
                if (token != null) connection.setRequestProperty("Authorization", "Bearer $token")
                if (body != null || form != null) {
                    val payload = form?.entries?.joinToString("&") { (name, value) -> "${encode(name)}=${encode(value)}" }
                        ?: body.toString()
                    connection.requestMethod = "POST"
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type", if (form == null)
                        "application/json; charset=utf-8" else "application/x-www-form-urlencoded")
                    connection.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
                }
                val status = connection.responseCode
                val ok = status in 200..299
                val raw = (if (ok) connection.inputStream else connection.errorStream)?.use { input ->
                    val bytes = ByteArrayOutputStream()
                    val buffer = ByteArray(8192)
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        check(bytes.size() + count <= 8 * 1024 * 1024)
                        bytes.write(buffer, 0, count)
                    }
                    bytes.toString("UTF-8")
                }.orEmpty()
                if (!ok) {
                    val code = runCatching { JSONObject(raw).optString("code").ifBlank { JSONObject(raw).optString("error_code").ifBlank { JSONObject(raw).optString("error") } } }
                        .getOrDefault("").takeIf { it.matches(Regex("[A-Za-z0-9_]{1,60}")) }.orEmpty()
                    throw SupabaseFailure(status, code)
                }
                if (raw.isBlank()) null else JSONTokener(raw).nextValue()
            } finally {
                connection.disconnect()
            }
        }

    private fun encode(value: String) = URLEncoder.encode(value, StandardCharsets.UTF_8.name())
}
