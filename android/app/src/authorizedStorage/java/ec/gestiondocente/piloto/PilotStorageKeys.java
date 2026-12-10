package ec.gestiondocente.piloto;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.UUID;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** The Keystore commit alias is the active generation index. No filesystem rollback can select v1. */
final class PilotStorageKeys {
    private static final int MAGIC = 0x47444532;
    private static final int HEADER = 4 + 1 + 16;
    private static final int IV = 12;
    private static final int PASSWORD = 32;
    private static final int TAG = 16;
    private final String scope;
    private final File database;
    private final AtomicFile file;
    private final String committedPrefix;

    record Envelope(UUID generation, PilotUnlockKey.Mode mode, byte[] iv, byte[] sealed) {}

    PilotStorageKeys(Context context, PilotOfflinePermit.Access permit) throws GeneralSecurityException {
        scope = PilotOfflinePermit.fingerprint((permit.institution() + "\0" + permit.user())
            .getBytes(StandardCharsets.UTF_8));
        database = new File(context.getNoBackupFilesDir(), "m23-" + scope + ".db");
        file = new AtomicFile(new File(database.getPath() + ".protected-v2"));
        committedPrefix = "gd-e-commit-" + scope + "-";
    }

    File database() { return database; }

    Envelope envelope() throws GeneralSecurityException, IOException {
        UUID active = committed(keys());
        if (!exists(file.getBaseFile())) {
            if (active != null) throw denied();
            return null;
        }
        byte[] bytes;
        try (var input = file.openRead()) {
            bytes = new byte[HEADER + IV + PASSWORD + TAG];
            int offset = 0;
            while (offset < bytes.length) {
                int count = input.read(bytes, offset, bytes.length - offset);
                if (count < 0) throw denied();
                offset += count;
            }
            if (input.read() != -1) throw denied();
        }
        ByteBuffer data = ByteBuffer.wrap(bytes);
        if (data.getInt() != MAGIC) throw denied();
        PilotUnlockKey.Mode mode = switch (data.get()) {
            case 1 -> PilotUnlockKey.Mode.BIOMETRIC;
            case 2 -> PilotUnlockKey.Mode.CREDENTIAL;
            default -> throw denied();
        };
        UUID generation = new UUID(data.getLong(), data.getLong());
        if (active != null && !active.equals(generation)) throw denied();
        byte[] iv = new byte[IV];
        byte[] ciphertext = new byte[PASSWORD + TAG];
        data.get(iv).get(ciphertext);
        return new Envelope(generation, mode, iv, ciphertext);
    }

    Cipher prepare(PilotUnlockKey.Mode mode) throws GeneralSecurityException, IOException {
        if (envelope() != null) throw denied();
        KeyStore store = keys();
        String alias = wrappingAlias(mode);
        SecretKey key = (SecretKey) store.getKey(alias, null);
        if (key == null) {
            key = PilotUnlockKey.create(alias, mode, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT);
        }
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key);
        return cipher;
    }

    void stage(PilotUnlockKey.Mode mode, Cipher authorizedCipher) throws GeneralSecurityException, IOException {
        if (envelope() != null) throw denied();
        UUID generation = UUID.randomUUID();
        byte[] iv = authorizedCipher.getIV();
        if (iv == null || iv.length != IV) throw denied();
        byte[] secret = legacyOrFresh();
        byte[] ciphertext;
        try {
            authorizedCipher.updateAAD(aad(generation, mode));
            ciphertext = authorizedCipher.doFinal(secret);
        } finally {
            Arrays.fill(secret, (byte) 0);
        }
        byte[] payload = ByteBuffer.allocate(HEADER + IV + PASSWORD + TAG).putInt(MAGIC).put(modeCode(mode))
            .putLong(generation.getMostSignificantBits()).putLong(generation.getLeastSignificantBits())
            .put(iv).put(ciphertext).array();
        FileOutputStream out = file.startWrite();
        try {
            out.write(payload);
            file.finishWrite(out);
        } catch (IOException | RuntimeException failure) {
            file.failWrite(out);
            throw failure;
        }
        Envelope saved = envelope();
        if (saved == null || !saved.generation().equals(generation)
                || !Arrays.equals(saved.sealed(), ciphertext)) throw denied();
    }

    Cipher decrypt(Envelope envelope) throws GeneralSecurityException, IOException {
        SecretKey key = (SecretKey) keys().getKey(wrappingAlias(envelope.mode()), null);
        if (key == null) throw denied();
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, envelope.iv()));
        return cipher;
    }

    // Call only with the exact CryptoObject approved by the system prompt.
    AttendanceStore open(Envelope pending, Cipher authorizedCipher) throws GeneralSecurityException, IOException {
        Envelope current = envelope();
        if (current == null || !current.generation().equals(pending.generation()) || current.mode() != pending.mode()
                || !Arrays.equals(current.iv(), pending.iv()) || !Arrays.equals(current.sealed(), pending.sealed())) {
            throw denied();
        }
        authorizedCipher.updateAAD(aad(pending.generation(), pending.mode()));
        byte[] secret = authorizedCipher.doFinal(pending.sealed());
        if (secret.length != PASSWORD) {
            Arrays.fill(secret, (byte) 0);
            throw denied();
        }
        return AttendanceStore.open(database, secret, AttendanceStore.SCHEMA_VERSION);
    }

    boolean active(Envelope envelope) throws GeneralSecurityException, IOException {
        Envelope current = envelope();
        return current != null && envelope.generation().equals(current.generation()) &&
            envelope.mode() == current.mode() && Arrays.equals(envelope.iv(), current.iv()) &&
            Arrays.equals(envelope.sealed(), current.sealed()) && envelope.generation().equals(committed(keys())) &&
            keys().containsAlias(wrappingAlias(envelope.mode()));
    }

    void commit(Envelope envelope) throws GeneralSecurityException, IOException {
        UUID current = committed(keys());
        if (current == null) {
            // A per-generation alias survives interruption and rejects a restored v1 envelope.
            KeyGenerator marker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, DatabaseKeys.PROVIDER);
            marker.init(new KeyGenParameterSpec.Builder(committedPrefix + envelope.generation(),
                KeyProperties.PURPOSE_SIGN).build());
            marker.generateKey();
        }
        if (!active(envelope)) throw denied();
        for (String suffix : new String[]{".wrapped", ".wrapped.bak", ".wrapped.new"}) {
            File old = new File(database.getPath() + suffix);
            if (old.exists() && !old.delete()) throw new IOException("No se pudo retirar el sobre anterior");
        }
    }

    String wrappingAlias(PilotUnlockKey.Mode mode) { return "gd-e-wrap-v2-" + scope + "-" + modeCode(mode); }

    private byte[] legacyOrFresh() throws GeneralSecurityException, IOException {
        if (exists(new File(database.getPath() + ".wrapped")) || database.exists()) {
            return DatabaseKeys.loadOrCreate(database);
        }
        byte[] secret = new byte[PASSWORD];
        new SecureRandom().nextBytes(secret);
        return secret;
    }

    private UUID committed(KeyStore store) throws GeneralSecurityException {
        UUID active = null;
        var aliases = store.aliases();
        while (aliases.hasMoreElements()) {
            String alias = aliases.nextElement();
            if (!alias.startsWith(committedPrefix)) continue;
            if (active != null) throw denied();
            try {
                active = UUID.fromString(alias.substring(committedPrefix.length()));
            } catch (IllegalArgumentException invalid) {
                throw denied();
            }
        }
        return active;
    }

    private byte[] aad(UUID generation, PilotUnlockKey.Mode mode) {
        return ("gd-storage/v2/" + scope + "/" + generation + "/" + modeCode(mode)).getBytes(StandardCharsets.UTF_8);
    }

    private static byte modeCode(PilotUnlockKey.Mode mode) {
        return (byte) (mode == PilotUnlockKey.Mode.BIOMETRIC ? 1 : 2);
    }

    private static boolean exists(File base) { return base.exists() || new File(base.getPath() + ".bak").exists(); }

    private static KeyStore keys() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance(DatabaseKeys.PROVIDER);
        store.load(null);
        return store;
    }

    private static GeneralSecurityException denied() {
        return new GeneralSecurityException("Generación o clave de almacenamiento no disponible");
    }
}
