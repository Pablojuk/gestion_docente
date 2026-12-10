package ec.gestiondocente.piloto;

import static java.nio.charset.StandardCharsets.UTF_8;

import android.content.Context;
import android.os.SystemClock;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.security.GeneralSecurityException;
import java.util.Locale;

final class PilotAuthSession {
    private static final String LOOPBACK = "http://127.0.0.1:54329";
    private static final int MAX_RESPONSE = 512 * 1024;
    private String accessToken;
    private long deadline;
    private String state = "signedOut";

    JSONObject signIn(String email, String password) throws JSONException {
        if (accessToken != null) return status("signOutFirst");
        if (email == null || !email.toLowerCase(Locale.ROOT).matches("[a-z0-9._+-]+@example\\.test")
                || password == null || password.isEmpty() || password.length() > 1024) {
            return status("credentials");
        }
        long started = SystemClock.elapsedRealtime();
        try {
            JSONObject login = request("/login", null, new JSONObject().put("email", email).put("password", password));
            accessToken = login.getString("accessToken");
            long expiresIn = login.getLong("expiresIn");
            if (accessToken.isEmpty() || expiresIn <= 0 || expiresIn > 86400) {
                clear("expired");
                return status(state);
            }
            deadline = started + expiresIn * 1000L;
            return validate();
        } catch (Rejected denied) {
            return status(denied.code == 400 || denied.code == 401 ? "credentials" : "unavailable");
        } catch (IOException | JSONException failure) {
            clear("signedOut");
            return status("unavailable");
        }
    }

    JSONObject validate() throws JSONException {
        if (accessToken == null) return status(state);
        if (SystemClock.elapsedRealtime() >= deadline) {
            clear("expired");
            return status(state);
        }
        try {
            JSONObject identity = request("/validate", accessToken, null);
            if (SystemClock.elapsedRealtime() >= deadline) {
                clear("expired");
                return status(state);
            }
            return status("online").put("identity", identity);
        } catch (Rejected denied) {
            if (denied.code == 401 || denied.code == 403) {
                clear("revoked");
                return status(state);
            }
            return status("unavailable");
        } catch (IOException | JSONException failure) {
            return status("unavailable");
        }
    }

    JSONObject requestOfflinePermit(Context context) throws JSONException {
        JSONObject session = validate();
        if (!"online".equals(session.getString("status"))) {
            return status("unavailable".equals(session.getString("status")) ? "unavailable" : "blocked");
        }
        try {
            PilotDeviceKey device = PilotDeviceKey.load();
            byte[] publicKey = device.publicKey();
            JSONObject challenge = request("/permit/challenge", accessToken,
                new JSONObject().put("deviceKey", PilotOfflinePermit.encode(publicKey)));
            String nonce = challenge.getString("challenge");
            JSONObject receipt = request("/permit/issue", accessToken,
                new JSONObject().put("challenge", nonce).put("proof", device.prove(nonce)));
            long expires = PilotOfflinePermit.verify(receipt.getString("permit"), PilotOfflinePermit.pinnedKey(context),
                session.getJSONObject("identity"), PilotOfflinePermit.fingerprint(accessToken.getBytes(UTF_8)),
                PilotOfflinePermit.fingerprint(publicKey), nonce);
            if (SystemClock.elapsedRealtime() >= deadline) {
                clear("expired");
                return status("blocked");
            }
            return status("verified").put("expiresAt", expires);
        } catch (Rejected denied) {
            if (denied.code == 401 || denied.code == 403) clear("revoked");
            return status("blocked");
        } catch (GeneralSecurityException | IOException | JSONException failure) {
            return status("blocked");
        }
    }

    JSONObject signOut() throws JSONException {
        String token = accessToken;
        clear("signedOut");
        boolean remoteClosed = token == null;
        if (token != null) {
            try {
                request("/logout", token, null);
                remoteClosed = true;
            } catch (Rejected denied) {
                remoteClosed = denied.code == 401 || denied.code == 403;
            } catch (IOException | JSONException failure) {
                // The process has already discarded the local session.
            }
        }
        return status(state).put("remoteClosed", remoteClosed);
    }

    private void clear(String next) {
        accessToken = null;
        deadline = 0;
        state = next;
    }

    private static JSONObject status(String value) throws JSONException {
        return new JSONObject().put("status", value);
    }

    private static JSONObject request(String path, String token, JSONObject payload) throws IOException, JSONException {
        HttpURLConnection connection = (HttpURLConnection) new URL(LOOPBACK + path).openConnection(Proxy.NO_PROXY);
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(7000);
            connection.setUseCaches(false);
            connection.setRequestMethod("POST");
            if (token != null) connection.setRequestProperty("Authorization", "Bearer " + token);
            if (payload != null) {
                byte[] bytes = payload.toString().getBytes(UTF_8);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setFixedLengthStreamingMode(bytes.length);
                try (OutputStream stream = connection.getOutputStream()) {
                    stream.write(bytes);
                } finally {
                    java.util.Arrays.fill(bytes, (byte) 0);
                }
            }
            int code = connection.getResponseCode();
            if (code == 204) return new JSONObject();
            if (code != 200) throw new Rejected(code);
            try (InputStream stream = connection.getInputStream()) {
                ByteArrayOutputStream body = new ByteArrayOutputStream();
                byte[] chunk = new byte[4096];
                int size;
                while ((size = stream.read(chunk)) != -1) {
                    if (body.size() + size > MAX_RESPONSE) throw new IOException("Oversized response");
                    body.write(chunk, 0, size);
                }
                return new JSONObject(new String(body.toByteArray(), UTF_8));
            }
        } finally {
            connection.disconnect();
        }
    }

    private static final class Rejected extends IOException {
        final int code;

        Rejected(int code) {
            this.code = code;
        }
    }
}
