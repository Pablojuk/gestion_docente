package com.example.update

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class AppReleaseTest {
    private val signer = "a".repeat(64)
    private val qaPackage = "ec.edu.ueeh.gestiondocente.pruebas"
    private val base = "https://github.com/Pablojuk/gestion_docente/releases/download"

    private fun manifest() = JSONObject()
        .put("schema", 1)
        .put("channel", "qa")
        .put("package", qaPackage)
        .put("certificateSha256", signer)
        .put("version", "0.1.14-qa")
        .put("versionCode", 16)
        .put("publishedAt", "2026-12-31T20:00:00Z")
        .put("notes", "Actualización de prueba.")
        .put("sha256", "b".repeat(64))
        .put("sourceSha", "c".repeat(40))
        .put("download", "$base/qa-v0.1.14/Gestion-Docente-QA.apk")
        .put("security", false)
        .put("minSdk", 26)

    @Test fun readsCanonicalVersion() {
        val release = readAppRelease(manifest().toString(), "qa", qaPackage, signer)
        assertEquals(16, release.code)
        assertEquals("0.1.14-qa", release.version)
        assertEquals("b".repeat(64), release.sha256)
    }

    @Test fun rejectsUntrustedUpdateMetadata() {
        val invalid = mapOf(
            "channel" to "stable",
            "package" to "ec.edu.ueeh.gestiondocente",
            "certificateSha256" to "d".repeat(64),
            "download" to "https://example.com/Gestion-Docente-QA.apk",
            "sha256" to "incomplete",
            "version" to "1.0.0",
            "versionCode" to 0,
            "minSdk" to 23,
        )
        invalid.forEach { (key, value) ->
            assertThrows(key, IllegalArgumentException::class.java) {
                readAppRelease(manifest().put(key, value).toString(), "qa", qaPackage, signer)
            }
        }
    }
}
