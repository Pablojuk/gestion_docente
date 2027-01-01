package com.example.data.local

import android.util.AtomicFile
import java.io.File
import java.io.FileNotFoundException
import java.net.URI
import java.security.MessageDigest
import java.util.Locale

internal class StorageScope private constructor(
    val id: String,
    val directory: File,
    val ownsLegacy: Boolean,
    val legacyUnbound: Boolean,
) {
    companion object {
        @Synchronized
        fun open(root: File, origin: String, legacyOrigin: String?): StorageScope {
            val id = originKey(origin)
            val legacyBinding = AtomicFile(File(root, "academic-legacy-origin"))
            val bound = try {
                legacyBinding.readFully().toString(Charsets.UTF_8).also {
                    check(it.matches(Regex("[0-9a-f]{64}"))) { "El origen del almacén anterior no es válido." }
                }
            } catch (_: FileNotFoundException) {
                if (legacyOrigin != null && originKey(legacyOrigin) == id) {
                    legacyBinding.persist(id.toByteArray(Charsets.UTF_8))
                    id
                } else null
            }
            val directory = File(root, "academic-$id")
            check(directory.isDirectory || directory.mkdirs())
            return StorageScope(id, directory, bound == id, bound == null)
        }

        private fun originKey(value: String): String {
            val uri = URI(value)
            require(uri.scheme == "https" && uri.host != null && uri.userInfo == null &&
                uri.query == null && uri.fragment == null && uri.path.orEmpty().trimEnd('/').isEmpty())
            val port = if (uri.port == -1 || uri.port == 443) "" else ":${uri.port}"
            return MessageDigest.getInstance("SHA-256")
                .digest("https://${uri.host.lowercase(Locale.ROOT)}$port".toByteArray(Charsets.UTF_8))
                .joinToString("") { "%02x".format(it) }
        }
    }
}

internal fun AtomicFile.persist(bytes: ByteArray) {
    val output = startWrite()
    try {
        output.write(bytes)
        finishWrite(output)
    } catch (failure: Exception) {
        failWrite(output)
        throw failure
    }
    check(readFully().contentEquals(bytes)) { "No se pudo conservar el estado del almacén local." }
}
