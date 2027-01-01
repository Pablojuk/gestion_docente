package com.example.update

import android.app.Application
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.BuildConfig
import java.net.URI
import java.security.MessageDigest
import java.time.Instant
import javax.net.ssl.HttpsURLConnection
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

private const val RELEASES = "https://github.com/Pablojuk/gestion_docente/releases"
private const val CHECK_INTERVAL = 30 * 60 * 1000L

internal data class AppRelease(
    val version: String, val code: Int, val published: String, val notes: String,
    val sha256: String, val download: String, val security: Boolean, val minSdk: Int,
)

internal fun readAppRelease(text: String, channel: String, packageName: String, signer: String): AppRelease {
    val data = JSONObject(text)
    require(data.getInt("schema") == 1 && data.getString("channel") == channel)
    require(data.getString("package") == packageName && data.getString("certificateSha256") == signer)
    val code = data.getInt("versionCode").also { require(it > 0) }
    val version = data.getString("version")
    val pattern = if (channel == "stable") "[0-9]+\\.[0-9]+\\.[0-9]+" else "[0-9]+\\.[0-9]+\\.[0-9]+-qa"
    require(version.matches(Regex(pattern)))
    val tag = if (channel == "stable") "v$version" else "qa-v${version.removeSuffix("-qa")}"
    val file = if (channel == "stable") "Gestion-Docente.apk" else "Gestion-Docente-QA.apk"
    val download = data.getString("download")
    require(download == "$RELEASES/download/$tag/$file")
    val hash = data.getString("sha256").also { require(it.matches(Regex("[a-f0-9]{64}"))) }
    val notes = data.getString("notes").also { require(it.isNotBlank() && it.length <= 2500) }
    require(data.getString("sourceSha").matches(Regex("[a-f0-9]{40}")))
    val published = Instant.parse(data.getString("publishedAt")).toString()
    return AppRelease(version, code, published, notes, hash, download,
        data.getBoolean("security"), data.getInt("minSdk").also { require(it >= 26) })
}

internal data class UpdateState(
    val checking: Boolean = false,
    val release: AppRelease? = null,
    val notice: String = "Aún no se han comprobado las actualizaciones.",
    val dismissedCode: Int? = null,
)

internal class AppUpdates(application: Application) : AndroidViewModel(application) {
    private val mutable = MutableStateFlow(UpdateState())
    val state = mutable.asStateFlow()
    private val connectivity = application.getSystemService(ConnectivityManager::class.java)
    private var lastAttempt: Long? = null
    private var lastManual: Long? = null
    private var wasOnline = false
    private val callback = object : ConnectivityManager.NetworkCallback() {
        override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
            val validated = capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
            viewModelScope.launch {
                val reconnected = validated && !wasOnline
                wasOnline = validated
                if (reconnected) check()
            }
        }
        override fun onLost(network: Network) { viewModelScope.launch {
            if (!online()) wasOnline = false
        } }
    }

    fun start() {
        wasOnline = online()
        connectivity?.registerDefaultNetworkCallback(callback)
        check()
    }

    fun stop() { connectivity?.unregisterNetworkCallback(callback) }

    fun downloadUnavailable() { mutable.value = mutable.value.copy(notice = "No hay una aplicación disponible para abrir la descarga.") }

    fun dismiss(code: Int) { mutable.value = mutable.value.copy(dismissedCode = code) }

    fun check(manual: Boolean = false) {
        val now = SystemClock.elapsedRealtime()
        val interval = if (mutable.value.release == null) 60_000L else CHECK_INTERVAL
        if (mutable.value.checking || (!manual && lastAttempt?.let { now - it < interval } == true) ||
            (manual && lastManual?.let { now - it < 10_000 } == true)) return
        if (manual) lastManual = now
        if (!online()) {
            mutable.value = mutable.value.copy(notice = "Sin conexión. Puedes seguir usando Gestión Docente.")
            return
        }
        lastAttempt = now
        mutable.value = mutable.value.copy(checking = true)
        viewModelScope.launch {
            val result = try { withContext(Dispatchers.IO) { fetchRelease() } }
            catch (failure: kotlinx.coroutines.CancellationException) { throw failure }
            catch (_: Exception) { null }
            mutable.value = mutable.value.copy(checking = false, release = result, notice = when {
                result == null -> "No se pudo comprobar el canal de actualizaciones."
                result.code <= BuildConfig.VERSION_CODE -> "La aplicación está actualizada."
                result.minSdk > Build.VERSION.SDK_INT -> "La nueva versión requiere otro nivel de Android."
                result.security -> "Actualización de seguridad. Guarda y sincroniza antes de instalar."
                else -> "Hay una actualización opcional."
            })
        }
    }

    fun compatible(release: AppRelease) =
        release.code > BuildConfig.VERSION_CODE && release.minSdk <= Build.VERSION.SDK_INT

    private fun online() = connectivity?.getNetworkCapabilities(connectivity.activeNetwork)
        ?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true

    @Suppress("DEPRECATION")
    private fun fetchRelease(): AppRelease {
        val app = getApplication<Application>()
        val manager = app.packageManager
        val signatures = if (Build.VERSION.SDK_INT >= 28) {
            manager.getPackageInfo(app.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
                .signingInfo?.apkContentsSigners.orEmpty()
        } else manager.getPackageInfo(app.packageName, PackageManager.GET_SIGNATURES).signatures.orEmpty()
        val signer = MessageDigest.getInstance("SHA-256").digest(signatures.single().toByteArray())
            .joinToString("") { "%02x".format(it) }
        val channel = if (BuildConfig.DEBUG) "qa" else "stable"
        var target = URI(if (channel == "stable") "$RELEASES/latest/download/android-update.json"
            else "$RELEASES/download/qa-update-channel/android-update-qa.json")
        repeat(4) {
            require(target.scheme == "https" && target.userInfo == null && target.port == -1 &&
                target.host in setOf("github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"))
            val request = target.toURL().openConnection() as HttpsURLConnection
            try {
                request.instanceFollowRedirects = false
                request.connectTimeout = 8000
                request.readTimeout = 8000
                val status = request.responseCode
                if (status in setOf(301, 302, 303, 307, 308)) {
                    target = target.resolve(checkNotNull(request.getHeaderField("Location")))
                } else {
                    check(status == 200)
                    val bytes = request.inputStream.use { input ->
                        val output = java.io.ByteArrayOutputStream()
                        val buffer = ByteArray(2048)
                        while (output.size() <= 12_000) {
                            val count = input.read(buffer)
                            if (count < 0) break
                            output.write(buffer, 0, count)
                        }
                        output.toByteArray()
                    }
                    require(bytes.size <= 12_000)
                    return readAppRelease(bytes.toString(Charsets.UTF_8), channel, app.packageName, signer)
                }
            } finally { request.disconnect() }
        }
        error("Redirecciones de actualización no válidas.")
    }
}
