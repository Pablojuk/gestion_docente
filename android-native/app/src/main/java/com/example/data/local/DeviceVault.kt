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

internal class DeviceVault(context: Context) {
    private val root = context.noBackupFilesDir
    private val session = AtomicFile(File(root, "docente-session"))
    private val authorization = AtomicFile(File(root, "docente-authorization"))
    private val keys = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    @Synchronized
    fun seal(owner: String, purpose: String, text: String): ByteArray {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key(owner, create = true))
        cipher.updateAAD(purpose.toByteArray(Charsets.UTF_8))
        check(cipher.iv.size == 12)
        return cipher.iv + cipher.doFinal(text.toByteArray(Charsets.UTF_8))
    }

    @Synchronized
    fun open(owner: String, purpose: String, bytes: ByteArray): String {
        require(bytes.size >= 28)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(owner, create = false), GCMParameterSpec(128, bytes, 0, 12))
        cipher.updateAAD(purpose.toByteArray(Charsets.UTF_8))
        return cipher.doFinal(bytes, 12, bytes.size - 12).toString(Charsets.UTF_8)
    }

    fun saveSession(text: String) = save(session, "session", text)
    fun saveAuthorization(text: String) = save(authorization, "authorization", text)
    fun readAuthorization(): String? = read(authorization, "authorization")
    fun clearAuthorization() = authorization.delete()

    private fun save(file: AtomicFile, purpose: String, text: String) {
        val bytes = seal("auth", purpose, text)
        val stream = file.startWrite()
        try {
            stream.write(bytes)
            file.finishWrite(stream)
        } catch (failure: Exception) {
            file.failWrite(stream)
            throw failure
        }
    }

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
        return "gestion-docente-$owner"
    }
}
