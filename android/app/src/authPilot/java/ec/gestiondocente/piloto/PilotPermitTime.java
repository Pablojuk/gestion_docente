package ec.gestiondocente.piloto;

import android.content.Context;
import android.os.SystemClock;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;

import org.json.JSONException;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class PilotPermitTime {
    private static final String KEY_ALIAS = "gestion-docente.pilot-offline-time.v1";
    static final String FILE_NAME = "pilot-offline-time.v1";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private static final int BODY_BYTES = Integer.BYTES + 4 * Long.BYTES;
    private static final long MAX_EXCHANGE_MS = 60_000;
    private static final long SERVER_PRECISION_MS = 1_000;

    record Sample(int boot, long elapsedMs) {
        boolean usable() { return boot >= 0 && elapsedMs >= 0; }
    }

    interface Clock { Sample read(); }

    private record Anchor(int boot, long acceptedMs, long limitMs, long issuedAt, long expiresAt, String compact) {
        boolean wellFormed() {
            return boot >= 0 && acceptedMs >= 0 && limitMs > acceptedMs &&
                limitMs - acceptedMs <= PilotOfflinePermit.MAX_AGE_SECONDS * 1000L &&
                issuedAt > 0 && expiresAt > issuedAt &&
                expiresAt - issuedAt <= PilotOfflinePermit.MAX_AGE_SECONDS;
        }

        byte[] encode() {
            byte[] receipt = compact.getBytes(StandardCharsets.US_ASCII);
            return ByteBuffer.allocate(BODY_BYTES + receipt.length).putInt(boot).putLong(acceptedMs)
                .putLong(limitMs).putLong(issuedAt).putLong(expiresAt).put(receipt).array();
        }

        static Anchor decode(byte[] body) throws GeneralSecurityException {
            if (body.length < BODY_BYTES || body.length > BODY_BYTES + PilotOfflinePermit.MAX_WIRE_LENGTH) throw denied();
            ByteBuffer buffer = ByteBuffer.wrap(body);
            Anchor anchor = new Anchor(buffer.getInt(), buffer.getLong(), buffer.getLong(),
                buffer.getLong(), buffer.getLong(), new String(body, BODY_BYTES, body.length - BODY_BYTES,
                    StandardCharsets.US_ASCII));
            if (!anchor.wellFormed()) throw denied();
            return anchor;
        }
    }

    private final Context context;
    private final AtomicFile file;
    private final Clock clock;
    private Sample last;

    PilotPermitTime(Context context) {
        this(context, () -> new Sample(Settings.Global.getInt(context.getContentResolver(),
            Settings.Global.BOOT_COUNT, -1), SystemClock.elapsedRealtime()));
    }

    PilotPermitTime(Context context, Clock clock) {
        this.context = context.getApplicationContext();
        this.file = new AtomicFile(new File(context.getNoBackupFilesDir(), FILE_NAME));
        this.clock = clock;
    }

    Sample sample() throws GeneralSecurityException {
        try {
            Sample now = clock.read();
            if (now == null || !now.usable()) throw denied();
            return now;
        } catch (RuntimeException failure) {
            throw denied();
        }
    }

    void accept(PilotOfflinePermit.Verified permit, Sample started) throws GeneralSecurityException, IOException {
        synchronized (PilotPermitTime.class) {
            Sample now = sample();
            if (!started.usable() || now.boot() != started.boot() || now.elapsedMs() < started.elapsedMs() ||
                now.elapsedMs() - started.elapsedMs() > MAX_EXCHANGE_MS) throw denied();
            long lifetime = permit.expiresAt() - permit.issuedAt();
            if (permit.issuedAt() <= 0 || lifetime <= 0 || lifetime > PilotOfflinePermit.MAX_AGE_SECONDS) throw denied();
            long usableMs = lifetime * 1000L - SERVER_PRECISION_MS;
            if (now.elapsedMs() - started.elapsedMs() >= usableMs ||
                started.elapsedMs() > Long.MAX_VALUE - usableMs) throw denied();
            Anchor prior = readOrInvalidate();
            if (prior != null && permit.issuedAt() <= prior.issuedAt()) throw denied();
            Anchor anchor = new Anchor(now.boot(), now.elapsedMs(), started.elapsedMs() + usableMs,
                permit.issuedAt(), permit.expiresAt(), permit.compact());
            write(anchor);
            last = now;
        }
    }

    String status() {
        return window().status();
    }

    record Window(String status, long remainingSeconds) {}

    Window window() {
        synchronized (PilotPermitTime.class) {
            try {
                Anchor anchor = readOrInvalidate();
                if (anchor == null) return new Window("blocked", 0);
                if (!isCurrent(anchor)) return new Window("expired", 0);
                return new Window("valid", (anchor.limitMs() - last.elapsedMs() + 999) / 1000);
            } catch (GeneralSecurityException | IOException failure) {
                invalidate();
                return new Window("blocked", 0);
            }
        }
    }

    String unlockBinding() {
        PilotOfflinePermit.Access permit = storageAccess();
        return permit == null ? null : permit.binding();
    }

    PilotOfflinePermit.Access storageAccess() {
        synchronized (PilotPermitTime.class) {
            try {
                Anchor anchor = readOrInvalidate();
                if (anchor == null || !isCurrent(anchor) || anchor.compact().isEmpty()) return null;
                return PilotOfflinePermit.recheckForStorage(context,
                    new PilotOfflinePermit.Verified(anchor.issuedAt(), anchor.expiresAt(), anchor.compact()));
            } catch (GeneralSecurityException | IOException | JSONException failure) {
                invalidate();
                return null;
            }
        }
    }

    long trustedNowMs() {
        synchronized (PilotPermitTime.class) {
            try {
                Anchor anchor = readOrInvalidate();
                return anchor != null && isCurrent(anchor)
                    ? anchor.issuedAt() * 1000 + last.elapsedMs() - anchor.acceptedMs() : -1;
            } catch (GeneralSecurityException | IOException failure) {
                invalidate();
                return -1;
            }
        }
    }

    private boolean isCurrent(Anchor anchor) throws GeneralSecurityException {
        Sample now = sample();
        if (anchor.boot() != now.boot() || now.elapsedMs() < anchor.acceptedMs() ||
            (last != null && last.boot() == now.boot() && now.elapsedMs() < last.elapsedMs())) {
            throw denied();
        }
        last = now;
        return now.elapsedMs() < anchor.limitMs();
    }

    boolean invalidate() {
        synchronized (PilotPermitTime.class) {
            last = null;
            boolean removedKey = false;
            try {
                KeyStore keys = keyStore();
                if (keys.containsAlias(KEY_ALIAS)) keys.deleteEntry(KEY_ALIAS);
                removedKey = !keys.containsAlias(KEY_ALIAS);
            } catch (GeneralSecurityException | IOException ignored) {
                // Also remove the envelope if Keystore cannot be reached.
            }
            boolean removedFile = false;
            try {
                file.delete();
                removedFile = !file.getBaseFile().exists() &&
                    !new File(file.getBaseFile().getPath() + ".bak").exists();
            } catch (RuntimeException ignored) {
                // The old ciphertext is already unusable if the alias was removed.
            }
            return removedKey && removedFile;
        }
    }

    private Anchor readOrInvalidate() throws GeneralSecurityException, IOException {
        try {
            return read();
        } catch (FileNotFoundException missing) {
            if (!file.getBaseFile().exists() && !new File(file.getBaseFile().getPath() + ".bak").exists()) {
                if (!invalidate()) throw missing;
                return null;
            }
            throw missing;
        } catch (GeneralSecurityException | IOException damaged) {
            if (!invalidate()) throw damaged;
            return null;
        }
    }

    private Anchor read() throws GeneralSecurityException, IOException {
        byte[] encoded;
        try (var input = file.openRead()) {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] chunk = new byte[1024];
            int count;
            while ((count = input.read(chunk)) != -1) {
                if (bytes.size() + count > IV_BYTES + TAG_BITS / 8 + BODY_BYTES + PilotOfflinePermit.MAX_WIRE_LENGTH) {
                    throw denied();
                }
                bytes.write(chunk, 0, count);
            }
            encoded = bytes.toByteArray();
            if (encoded.length < IV_BYTES + TAG_BITS / 8 + BODY_BYTES) throw denied();
        }
        SecretKey key = (SecretKey) keyStore().getKey(KEY_ALIAS, null);
        if (key == null) throw denied();
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, encoded, 0, IV_BYTES));
        cipher.updateAAD(PilotOfflinePermit.pinnedKey(context).getEncoded());
        return Anchor.decode(cipher.doFinal(encoded, IV_BYTES, encoded.length - IV_BYTES));
    }

    private void write(Anchor anchor) throws GeneralSecurityException, IOException {
        KeyStore keys = keyStore();
        // Rotate before writing. An interruption can require going online, but cannot restore an older anchor.
        if (keys.containsAlias(KEY_ALIAS)) keys.deleteEntry(KEY_ALIAS);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build());
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, generator.generateKey());
        if (cipher.getIV().length != IV_BYTES) throw denied();
        cipher.updateAAD(PilotOfflinePermit.pinnedKey(context).getEncoded());
        byte[] sealed = cipher.doFinal(anchor.encode());

        FileOutputStream stream = file.startWrite();
        try {
            stream.write(cipher.getIV());
            stream.write(sealed);
            file.finishWrite(stream);
        } catch (IOException | RuntimeException failure) {
            file.failWrite(stream);
            throw failure;
        }
        if (!anchor.equals(read())) throw denied();
    }

    private static KeyStore keyStore() throws IOException, GeneralSecurityException {
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        return keys;
    }

    private static GeneralSecurityException denied() {
        return new GeneralSecurityException("Referencia temporal local no válida");
    }
}
