package ec.gestiondocente.piloto;

import android.content.Context;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import java.io.File;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

final class PilotUnlockKey {
    private static final String PROVIDER = "AndroidKeyStore";

    enum Mode {
        BIOMETRIC("gd-pilot-biometric-use-v1"), CREDENTIAL("gd-pilot-credential-use-v1");
        final String alias;
        Mode(String alias) { this.alias = alias; }
    }

    private PilotUnlockKey() {}

    static File enrollment(Context context, Mode mode) {
        return new File(context.getNoBackupFilesDir(), mode.alias);
    }

    static synchronized boolean exists(Context context, Mode mode) {
        try {
            KeyStore store = KeyStore.getInstance(PROVIDER);
            store.load(null);
            return enrollment(context, mode).isFile() && store.containsAlias(mode.alias);
        } catch (GeneralSecurityException | IOException failure) {
            return false;
        }
    }

    static synchronized Cipher operation(Context context, Mode mode, boolean enroll)
        throws GeneralSecurityException, IOException {
        File marker = enrollment(context, mode);
        KeyStore store = KeyStore.getInstance(PROVIDER);
        store.load(null);
        SecretKey key = (SecretKey) store.getKey(mode.alias, null);
        if (key == null) {
            // Neither a missing enrolled key nor a failed provision may trigger a silent replacement.
            if (!enroll || !marker.createNewFile()) throw new GeneralSecurityException("Clave de desbloqueo ausente");
            key = create(mode.alias, mode, KeyProperties.PURPOSE_ENCRYPT);
        } else if (!marker.isFile()) {
            throw new GeneralSecurityException("Inscripción de la clave ausente");
        }
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key);
        return cipher;
    }

    static SecretKey create(String alias, Mode mode, int purposes) throws GeneralSecurityException {
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
        KeyGenParameterSpec.Builder spec = new KeyGenParameterSpec.Builder(alias, purposes)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setUserAuthenticationRequired(true);
        if (Build.VERSION.SDK_INT >= 30) {
            spec.setUserAuthenticationParameters(0, mode == Mode.BIOMETRIC
                ? KeyProperties.AUTH_BIOMETRIC_STRONG : KeyProperties.AUTH_DEVICE_CREDENTIAL);
        } else {
            if (mode != Mode.BIOMETRIC) throw new GeneralSecurityException("Credencial criptográfica incompatible");
            spec.setUserAuthenticationValidityDurationSeconds(-1);
        }
        if (mode == Mode.BIOMETRIC) spec.setInvalidatedByBiometricEnrollment(true);
        generator.init(spec.build());
        return generator.generateKey();
    }

}
