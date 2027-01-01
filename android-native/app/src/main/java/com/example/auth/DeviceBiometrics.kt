package com.example.auth

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.example.data.local.persist
import java.io.File
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Uses the per-operation Keystore protection of the institutional pilot for a local UI grant. */
internal class DeviceBiometrics(private val context: Context, private val origin: String) {
    private val preferences = context.getSharedPreferences("docente-biometric-choice", Context.MODE_PRIVATE)
    private val random = SecureRandom()

    fun available() = BiometricManager.from(context).canAuthenticate(BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS
    fun offered(owner: String) = preferences.getBoolean(binding(owner), false)
    fun markOffered(owner: String) { preferences.edit().putBoolean(binding(owner), true).apply() }
    fun enabled(owner: String) = proof(owner).baseFile.let { it.isFile || File(it.path + ".bak").isFile }

    fun disable(owner: String) {
        // Removing the marker first makes locally requested opt-out effective even if Keystore is busy.
        proof(owner).delete()
        runCatching { keys().deleteEntry(binding(owner)) }
    }

    fun request(activity: FragmentActivity, owner: String, enroll: Boolean, result: (BiometricResult) -> Unit) {
        if (!available()) {
            result(BiometricResult.Unavailable)
            return
        }
        val stored: ByteArray?
        val operation: Cipher
        try {
            stored = if (enroll) null else proof(owner).readFully().also { require(it.size == 60) }
            val key = if (enroll) newKey(owner) else keys().getKey(binding(owner), null) as SecretKey
            operation = Cipher.getInstance("AES/GCM/NoPadding")
            if (stored == null) operation.init(Cipher.ENCRYPT_MODE, key)
            else operation.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, stored, 0, 12))
        } catch (_: Exception) {
            result(BiometricResult.Invalidated)
            return
        }
        val prompt = BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(auth: BiometricPrompt.AuthenticationResult) {
                val verified = runCatching {
                    val cipher = checkNotNull(auth.cryptoObject?.cipher)
                    check(cipher === operation)
                    cipher.updateAAD(binding(owner).toByteArray(Charsets.UTF_8))
                    if (stored == null) {
                        val challenge = ByteArray(32).also(random::nextBytes)
                        try { proof(owner).persist(cipher.iv + cipher.doFinal(challenge)) }
                        finally { challenge.fill(0) }
                    } else {
                        val challenge = cipher.doFinal(stored, 12, stored.size - 12)
                        try { check(challenge.size == 32) }
                        finally { challenge.fill(0) }
                    }
                }.isSuccess
                result(if (verified) BiometricResult.Verified else BiometricResult.Invalidated)
            }

            override fun onAuthenticationError(code: Int, message: CharSequence) {
                val cancelled = code == BiometricPrompt.ERROR_NEGATIVE_BUTTON || code == BiometricPrompt.ERROR_USER_CANCELED ||
                    code == BiometricPrompt.ERROR_CANCELED
                result(if (cancelled) BiometricResult.Cancelled else BiometricResult.Unavailable)
            }
        })
        val info = BiometricPrompt.PromptInfo.Builder()
            .setTitle(if (enroll) "Activar huella digital" else "Desbloquear Gestión Docente")
            .setAllowedAuthenticators(BIOMETRIC_STRONG).setNegativeButtonText("Cancelar").build()
        try { prompt.authenticate(info, BiometricPrompt.CryptoObject(operation)) }
        catch (_: IllegalStateException) { result(BiometricResult.Unavailable) }
    }

    private fun newKey(owner: String): SecretKey {
        check(!enabled(owner))
        val spec = KeyGenParameterSpec.Builder(binding(owner), KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true)
        if (Build.VERSION.SDK_INT >= 30) spec.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
        else @Suppress("DEPRECATION") spec.setUserAuthenticationValidityDurationSeconds(-1)
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(spec.build())
            generateKey()
        }
    }

    private fun keys() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    private fun binding(owner: String) = "gd-biometric-v1-$origin-${java.util.UUID.fromString(owner)}"
    private fun proof(owner: String) = AtomicFile(File(context.noBackupFilesDir, binding(owner)))
}

internal enum class BiometricResult { Verified, Cancelled, Unavailable, Invalidated }
