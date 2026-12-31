package com.example.data.local

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal class DeviceVault(context: Context, scope: StorageScope? = null) {
    private val isolated = scope?.takeUnless { it.ownsLegacy }
    private val root = isolated?.directory ?: context.noBackupFilesDir
    private val session = AtomicFile(File(root, "docente-session"))
    private val reauthentication = AtomicFile(File(root, "docente-reauthentication"))
    private val authorization = AtomicFile(File(root, "docente-authorization"))
    private val keys = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    fun seal(owner: String, purpose: String, text: String): ByteArray =
        sealBytes(owner, purpose, text.toByteArray(Charsets.UTF_8))

    @Synchronized
    fun sealBytes(owner: String, purpose: String, bytes: ByteArray): ByteArray {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key(owner, create = true))
        cipher.updateAAD(purpose.toByteArray(Charsets.UTF_8))
        check(cipher.iv.size == 12)
        return cipher.iv + cipher.doFinal(bytes)
    }

    fun open(owner: String, purpose: String, bytes: ByteArray): String =
        openBytes(owner, purpose, bytes).toString(Charsets.UTF_8)

    @Synchronized
    fun openBytes(owner: String, purpose: String, bytes: ByteArray): ByteArray {
        require(bytes.size >= 28)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(owner, create = false), GCMParameterSpec(128, bytes, 0, 12))
        cipher.updateAAD(purpose.toByteArray(Charsets.UTF_8))
        return cipher.doFinal(bytes, 12, bytes.size - 12)
    }

    fun saveSession(text: String) = save(session, "session", text)
    fun saveAuthorization(text: String) = save(authorization, "authorization", text)
    fun readAuthorization(): String? = read(authorization, "authorization")
    fun clearAuthorization() = authorization.delete()

    private fun save(file: AtomicFile, purpose: String, text: String) {
        val bytes = seal("auth", purpose, text)
        file.persist(bytes)
    }

    fun requireReauthentication(owner: String) = save(reauthentication, "reauthentication", owner)
    fun reauthenticationOwner() = read(reauthentication, "reauthentication")
    fun clearReauthentication() = reauthentication.delete()

    fun readSession(): String? = read(session, "session")

    private fun read(file: AtomicFile, purpose: String): String? =
        try {
            open("auth", purpose, file.readFully())
        } catch (_: java.io.FileNotFoundException) {
            null
        }

    fun clearSession() {
        session.delete()
    }

    @Synchronized
    fun forgetAccount(owner: String) = keys.deleteEntry(alias(owner))

    private fun key(owner: String, create: Boolean): SecretKey {
        val name = alias(owner)
        (keys.getKey(name, null) as? SecretKey)?.let { return it }
        check(create) { "Clave no disponible en Android Keystore." }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(name, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build())
            generateKey()
        }
    }

    private fun alias(owner: String): String {
        require(owner.matches(Regex("[A-Za-z0-9-]{1,80}")))
        return isolated?.let { "gestion-docente-${it.id}-$owner" } ?: "gestion-docente-$owner"
    }
}
