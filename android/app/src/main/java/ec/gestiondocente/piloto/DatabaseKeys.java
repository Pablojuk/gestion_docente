package ec.gestiondocente.piloto;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class DatabaseKeys {
    static final String PROVIDER = "AndroidKeyStore";
    static final String ALIAS = "gestion-docente.m21.wrap.v1";
    private static final int KEY_BYTES = 32;
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private DatabaseKeys() {}

    static synchronized byte[] loadOrCreate(File database) throws GeneralSecurityException, IOException {
        AtomicFile wrapped = new AtomicFile(new File(database.getPath() + ".wrapped"));
        File wrappedFile = wrapped.getBaseFile();
        boolean existing = wrappedFile.exists() || new File(wrappedFile.getPath() + ".bak").exists();
        if (!existing && database.exists()) {
            throw new GeneralSecurityException("Missing wrapped database key");
        }

        KeyStore keyStore = KeyStore.getInstance(PROVIDER);
        keyStore.load(null);
        SecretKey wrappingKey = (SecretKey) keyStore.getKey(ALIAS, null);
        if (wrappingKey == null) {
            if (existing) throw new GeneralSecurityException("Missing Keystore key");
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
            generator.init(new KeyGenParameterSpec.Builder(ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build());
            wrappingKey = generator.generateKey();
        }

        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        byte[] scope = database.getName().getBytes(StandardCharsets.UTF_8);
        if (existing) {
            byte[] payload = wrapped.readFully();
            if (payload.length != IV_BYTES + KEY_BYTES + TAG_BITS / 8) {
                throw new GeneralSecurityException("Invalid wrapped key");
            }
            cipher.init(Cipher.DECRYPT_MODE, wrappingKey, new GCMParameterSpec(TAG_BITS, payload, 0, IV_BYTES));
            cipher.updateAAD(scope);
            return cipher.doFinal(payload, IV_BYTES, payload.length - IV_BYTES);
        }

        byte[] password = new byte[KEY_BYTES];
        new SecureRandom().nextBytes(password);
        try {
            cipher.init(Cipher.ENCRYPT_MODE, wrappingKey);
            if (cipher.getIV().length != IV_BYTES) throw new GeneralSecurityException("Unexpected IV length");
            cipher.updateAAD(scope);
            byte[] sealed = cipher.doFinal(password);
            FileOutputStream output = wrapped.startWrite();
            try {
                output.write(cipher.getIV());
                output.write(sealed);
                wrapped.finishWrite(output);
            } catch (IOException | RuntimeException failure) {
                wrapped.failWrite(output);
                throw failure;
            }
            // AtomicFile reports a failed rename internally, so verify before creating the database.
            if (!wrappedFile.isFile()) throw new IOException("Wrapped key was not saved");
            return password;
        } catch (GeneralSecurityException | IOException | RuntimeException failure) {
            Arrays.fill(password, (byte) 0);
            throw failure;
        }
    }
}
