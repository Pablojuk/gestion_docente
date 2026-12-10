package ec.gestiondocente.piloto;

import static java.nio.charset.StandardCharsets.UTF_8;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Caller serializes vault operations. Each committed record owns the sole live key generation. */
final class PilotSessionVault {
    static final String FILE_NAME = "pilot-remote-session.v1";
    private static final String PREFIX = "gd-remote-session-v1-";
    private static final String PROVIDER = "AndroidKeyStore";
    private static final int MAGIC = 0x47444631;
    private static final int HEADER = Integer.BYTES + 2 * Long.BYTES + 12;
    private static final int MAX_BYTES = 8192;
    private final AtomicFile file;
    private final byte[] context;

    record Entry(String user, String institution, String sessionId, String refreshToken, int attempts) {
        @Override public String toString() { return "Entry[redacted]"; }

        Entry withAttempts(int next) {
            return new Entry(user, institution, sessionId, refreshToken, next);
        }
    }

    PilotSessionVault(Context app) {
        file = new AtomicFile(new File(app.getNoBackupFilesDir(), FILE_NAME));
        context = ("gd-isolated-ci/remote-session/v1/" + app.getPackageName()).getBytes(UTF_8);
    }

    Entry read() throws GeneralSecurityException, IOException, JSONException {
        KeyStore keys = keys();
        byte[] wire;
        try (var input = file.openRead(); var output = new ByteArrayOutputStream()) {
            byte[] chunk = new byte[512];
            int count;
            while ((count = input.read(chunk)) != -1) {
                if (output.size() + count > MAX_BYTES) throw bad();
                output.write(chunk, 0, count);
            }
            wire = output.toByteArray();
        } catch (FileNotFoundException missing) {
            if (file.getBaseFile().exists() || new File(file.getBaseFile().getPath() + ".bak").exists()) throw missing;
            // A crash can leave an orphan key and a staged file. Neither can restore a session.
            discard(keys);
            return null;
        }
        if (wire.length < HEADER + 16) throw bad();
        ByteBuffer header = ByteBuffer.wrap(wire);
        if (header.getInt() != MAGIC) throw bad();
        String alias = alias(new UUID(header.getLong(), header.getLong()));
        List<String> live = aliases(keys);
        // Two aliases means the writer was interrupted before it retired the old generation.
        if (live.size() != 1 || !alias.equals(live.get(0))) throw bad();
        byte[] iv = new byte[12];
        header.get(iv);
        SecretKey secret = (SecretKey) keys.getKey(alias, null);
        if (secret == null) throw bad();
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, secret, new GCMParameterSpec(128, iv));
        cipher.updateAAD(context);
        cipher.updateAAD(wire, 0, HEADER);
        byte[] clear = cipher.doFinal(wire, HEADER, wire.length - HEADER);
        try {
            JSONObject data = new JSONObject(new String(clear, UTF_8));
            if (data.length() != 5) throw bad();
            return check(new Entry(data.getString("user"), data.getString("institution"), data.getString("sessionId"),
                data.getString("refreshToken"), data.getInt("attempts")));
        } finally {
            Arrays.fill(clear, (byte) 0);
        }
    }

    void write(Entry entry) throws GeneralSecurityException, IOException, JSONException {
        check(entry);
        KeyStore keys = keys();
        List<String> previous = aliases(keys);
        UUID generation = UUID.randomUUID();
        String alias = alias(generation);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
        generator.init(new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        SecretKey key = generator.generateKey();
        byte[] clear = new JSONObject().put("user", entry.user()).put("institution", entry.institution())
            .put("sessionId", entry.sessionId()).put("refreshToken", entry.refreshToken())
            .put("attempts", entry.attempts()).toString().getBytes(UTF_8);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key);
            byte[] iv = cipher.getIV();
            if (iv.length != 12) throw bad();
            byte[] header = ByteBuffer.allocate(HEADER).putInt(MAGIC)
                .putLong(generation.getMostSignificantBits()).putLong(generation.getLeastSignificantBits())
                .put(iv).array();
            cipher.updateAAD(context);
            cipher.updateAAD(header);
            byte[] sealed = cipher.doFinal(clear);
            var sink = file.startWrite();
            try {
                sink.write(header);
                sink.write(sealed);
                sink.getFD().sync();
                for (String old : previous) keys.deleteEntry(old);
                file.finishWrite(sink);
            } catch (IOException | GeneralSecurityException | RuntimeException failure) {
                file.failWrite(sink);
                throw failure;
            }
            if (!entry.equals(read())) throw bad();
        } finally {
            Arrays.fill(clear, (byte) 0);
        }
    }

    boolean invalidate() {
        boolean keysRemoved = false;
        boolean filesRemoved = false;
        try {
            removeKeys(keys());
            keysRemoved = true;
        } catch (IOException | GeneralSecurityException | RuntimeException ignored) {
            // Attempt file cleanup independently of the provider.
        }
        try {
            removeFiles();
            filesRemoved = true;
        } catch (IOException | RuntimeException ignored) {
            // The return value reports whether both steps could be confirmed.
        }
        return keysRemoved && filesRemoved;
    }

    private void discard(KeyStore keys) throws GeneralSecurityException, IOException {
        removeKeys(keys);
        removeFiles();
    }

    private static void removeKeys(KeyStore keys) throws GeneralSecurityException {
        for (String alias : aliases(keys)) keys.deleteEntry(alias);
        if (!aliases(keys).isEmpty()) throw bad();
    }

    private void removeFiles() throws IOException {
        file.delete();
        if (file.getBaseFile().exists() || new File(file.getBaseFile().getPath() + ".bak").exists()
                || new File(file.getBaseFile().getPath() + ".new").exists()) throw new IOException("Vault cleanup failed");
    }

    private static Entry check(Entry value) throws GeneralSecurityException {
        if (!"principal".equals(value.institution()) || !uuid(value.user()) || !uuid(value.sessionId())
                || !value.refreshToken().matches("[A-Za-z0-9._~-]{8,4096}") || value.attempts() < 0
                || value.attempts() > 2) throw bad();
        return value;
    }

    private static boolean uuid(String value) {
        try {
            return UUID.fromString(value).toString().equals(value);
        } catch (IllegalArgumentException malformed) {
            return false;
        }
    }

    private static String alias(UUID generation) { return PREFIX + generation; }

    private static List<String> aliases(KeyStore keys) throws GeneralSecurityException {
        var values = keys.aliases();
        var result = new ArrayList<String>();
        while (values.hasMoreElements()) {
            String alias = values.nextElement();
            if (alias.startsWith(PREFIX)) result.add(alias);
        }
        return result;
    }

    private static KeyStore keys() throws GeneralSecurityException, IOException {
        KeyStore keys = KeyStore.getInstance(PROVIDER);
        keys.load(null);
        return keys;
    }

    private static GeneralSecurityException bad() {
        return new GeneralSecurityException("Almacén de sesiones no verificable");
    }
}
