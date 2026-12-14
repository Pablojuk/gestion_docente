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
    // Network waits never hold STATE. Logout can invalidate the epoch during a pending request.
    private static final Object NETWORK = new Object();
    private static final Object STATE = new Object();
    private static long epoch;
    private static Remote remote;
    private static volatile String state = "signedOut";
    private static boolean vaultBlocked;
    private static volatile boolean permitsBlocked;
    private final Context context;
    private final PilotPermitTime permitTime;
    private final PilotSessionVault vault;
    private final java.util.function.LongSupplier elapsed;
    private final Transport transport;

    private record Remote(String access, long deadline) {
        @Override public String toString() { return "Remote[redacted]"; }
    }
    private record Request(long epoch, PilotSessionVault.Entry entry, Remote remote) {}
    record Logout(String bearer, PilotSessionVault.Entry entry, boolean localInvalidated,
                  boolean offlineInvalidated, boolean hadSession) {
        @Override public String toString() { return "Logout[redacted]"; }
    }

    interface Transport {
        JSONObject send(String path, String token, JSONObject payload) throws IOException, JSONException;
    }

    PilotAuthSession(Context context) {
        this(context, SystemClock::elapsedRealtime, PilotAuthSession::request);
    }

    PilotAuthSession(Context context, java.util.function.LongSupplier elapsed, Transport transport) {
        this.context = context.getApplicationContext();
        this.permitTime = new PilotPermitTime(this.context);
        this.vault = new PilotSessionVault(this.context);
        this.elapsed = elapsed;
        this.transport = transport;
    }

    long commandEpoch() {
        synchronized (STATE) { return epoch; }
    }

    JSONObject signIn(String email, String password) throws JSONException {
        return signIn(commandEpoch(), email, password);
    }

    JSONObject signIn(long expected, String email, String password) throws JSONException {
        if (email == null || !email.toLowerCase(Locale.ROOT).matches("[a-z0-9._+-]+@example\\.test")
                || password == null || password.isEmpty() || password.length() > 1024) {
            return status("credentials");
        }
        synchronized (NETWORK) {
            Request current = snapshot();
            if (current.epoch() != expected) return status(state);
            if (current.entry() != null) return status("signOutFirst");
            synchronized (STATE) {
                if (vaultBlocked || current.epoch() != epoch) return status(state);
            }
            long started = elapsed.getAsLong();
            try {
                JSONObject login = transport.send("/login", null,
                    new JSONObject().put("email", email).put("password", password));
                return accept(current, login, started, true);
            } catch (Rejected denied) {
                if (denied.code == 403) return clear(current, "forbidden", true);
                return currentStatus(current, denied.code == 400 || denied.code == 401 ? "credentials" : "unavailable");
            } catch (NoSend offline) {
                return currentStatus(current, "offline");
            } catch (IOException | JSONException failure) {
                return currentStatus(current, "unavailable");
            }
        }
    }

    JSONObject validate() throws JSONException {
        return validate(commandEpoch());
    }

    JSONObject validate(long expected) throws JSONException {
        synchronized (NETWORK) {
            Request current = snapshot();
            return current.epoch() == expected ? validate(current) : status(state);
        }
    }

    private JSONObject validate(Request current) throws JSONException {
        if (current.entry() == null) return currentStatus(current, state);
        Remote cached = current.remote();
        if (current.entry().attempts() > 0 || cached == null || elapsed.getAsLong() >= cached.deadline()) {
            return refresh(current);
        }
        try {
            JSONObject identity = transport.send("/validate", cached.access(), null);
            if (elapsed.getAsLong() >= cached.deadline()) return refresh(current);
            synchronized (STATE) {
                if (current.epoch() != epoch) return status(state);
                if (!sameIdentity(current.entry(), identity)) return clear(current, "revoked", true);
                reconcilePermit(identity);
                return status("online").put("identity", identity);
            }
        } catch (Rejected denied) {
            if (denied.code == 401) return refresh(current);
            if (denied.code == 403) return clear(current, "revoked", true);
            return currentStatus(current, "unavailable");
        } catch (NoSend offline) {
            return currentStatus(current, "offline");
        } catch (IOException | JSONException failure) {
            return currentStatus(current, "unavailable");
        }
    }

    private JSONObject refresh(Request current) throws JSONException {
        PilotSessionVault.Entry prior = current.entry();
        if (prior.attempts() >= 2) return clear(current, "expired", false);
        synchronized (STATE) {
            if (current.epoch() != epoch) return status(state);
            try {
                vault.write(prior.withAttempts(prior.attempts() + 1));
            } catch (GeneralSecurityException | IOException | JSONException failure) {
                return clear(current, "expired", false);
            }
        }
        long started = elapsed.getAsLong();
        try {
            JSONObject response = transport.send("/refresh", null, refreshPayload(prior));
            return accept(current, response, started, false);
        } catch (Rejected denied) {
            if (denied.code == 400 || denied.code == 401 || denied.code == 403) {
                return clear(current, "revoked", true);
            }
            if (denied.code == 503) return restoreAttempt(current, "unavailable");
            return retryPending(current);
        } catch (NoSend offline) {
            return restoreAttempt(current, "offline");
        } catch (IOException | JSONException uncertain) {
            return retryPending(current);
        }
    }

    private JSONObject restoreAttempt(Request current, String result) throws JSONException {
        // The refresh credential did not reach Auth. Keep the existing retry budget.
        synchronized (STATE) {
            if (current.epoch() != epoch) return status(state);
            try {
                vault.write(current.entry());
            } catch (GeneralSecurityException | IOException | JSONException failure) {
                return clear(current, "expired", false);
            }
            return status(result);
        }
    }

    private JSONObject retryPending(Request current) throws JSONException {
        if (current.entry().attempts() == 1) return clear(current, "expired", false);
        return currentStatus(current, "unavailable");
    }

    private JSONObject accept(Request current, JSONObject response, long started, boolean login) throws JSONException {
        synchronized (STATE) {
            if (current.epoch() != epoch) return status(state);
            JSONObject identity = response.getJSONObject("identity");
            var replacement = new PilotSessionVault.Entry(identity.getString("userId"),
                identity.getJSONObject("institution").getString("id"), response.getString("sessionId"),
                response.getString("refreshToken"), 0);
            String access = response.getString("accessToken");
            long expiresIn = response.getLong("expiresIn");
            if (access.isEmpty() || access.length() > 8192 || expiresIn <= 0 || expiresIn > 86400
                    || elapsed.getAsLong() >= started + expiresIn * 1000L) return status("unavailable");
            PilotSessionVault.Entry previous = current.entry();
            if (!login && (!sameIdentity(previous, identity) || !previous.sessionId().equals(replacement.sessionId()))) {
                return clear(current, "revoked", true);
            }
            try {
                if (login && !invalidatePermits()) return status("unavailable");
                vault.write(replacement);
                remote = new Remote(access, started + expiresIn * 1000L);
                state = "online";
                reconcilePermit(identity);
                return status("online").put("identity", identity);
            } catch (GeneralSecurityException | IOException | JSONException failure) {
                return clear(current, "expired", false);
            }
        }
    }

    JSONObject requestOfflinePermit() throws JSONException {
        return requestOfflinePermit(commandEpoch());
    }

    JSONObject requestOfflinePermit(long expected) throws JSONException {
        synchronized (NETWORK) {
            Request initiating = snapshot();
            if (initiating.epoch() != expected) return status("blocked");
            JSONObject session = validate(initiating);
            if (!"online".equals(session.getString("status"))) {
                String status = session.getString("status");
                return status("unavailable".equals(status) || "offline".equals(status) ? "unavailable" : "blocked");
            }
            Request current = snapshot();
            if (initiating.epoch() != current.epoch() || current.remote() == null) return status("blocked");
            String access = current.remote().access();
            try {
                PilotDeviceKey device = PilotDeviceKey.load();
                byte[] publicKey = device.publicKey();
                PilotPermitTime.Sample started = permitTime.sample();
                JSONObject challenge = transport.send("/permit/challenge", access,
                    new JSONObject().put("deviceKey", PilotOfflinePermit.encode(publicKey)));
                String nonce = challenge.getString("challenge");
                JSONObject receipt = transport.send("/permit/issue", access,
                    new JSONObject().put("challenge", nonce).put("proof", device.prove(nonce)));
                PilotOfflinePermit.Verified permit = PilotOfflinePermit.verify(receipt.getString("permit"),
                    PilotOfflinePermit.pinnedKey(context), session.getJSONObject("identity"),
                    PilotOfflinePermit.fingerprint(access.getBytes(UTF_8)), PilotOfflinePermit.fingerprint(publicKey), nonce);
                synchronized (STATE) {
                    if (current.epoch() != epoch || elapsed.getAsLong() >= current.remote().deadline()) return status("blocked");
                    permitTime.accept(permit, started);
                    permitsBlocked = false;
                    return status("verified").put("expiresAt", permit.expiresAt());
                }
            } catch (Rejected denied) {
                if (denied.code == 403) clear(current, "revoked", true);
                return status("blocked");
            } catch (GeneralSecurityException | IOException | JSONException failure) {
                return status("blocked");
            }
        }
    }

    JSONObject readAcademicContext(PilotOfflinePermit.Access permit) throws JSONException, IOException {
        var assignments = new org.json.JSONArray(new java.util.TreeSet<>(permit.assignments()));
        return readAcademic(permit, "/academic/context", new JSONObject().put("assignments", assignments));
    }

    JSONObject readAcademic(PilotOfflinePermit.Access permit, String route, JSONObject payload) throws JSONException, IOException {
        synchronized (NETWORK) {
            Request before = snapshot();
            if (!permit.equals(storageAccess()) || !"online".equals(validate(before).optString("status"))) return null;
            Request current = snapshot();
            if (current.epoch() != before.epoch() || current.remote() == null || !permit.equals(storageAccess())) return null;
            try {
                return transport.send(route, current.remote().access(), payload);
            } catch (Rejected denied) {
                if (denied.code == 401 || denied.code == 403) clear(current, "revoked", true);
                throw denied;
            }
        }
    }

    JSONObject readDocument(PilotOfflinePermit.Access permit, JSONObject query, java.util.function.BooleanSupplier canRead)
            throws JSONException, IOException {
        synchronized (NETWORK) {
            Request before = snapshot();
            if (!canRead.getAsBoolean() || !permit.equals(storageAccess())) return status("unavailable");
            if (before.remote() == null || elapsed.getAsLong() >= before.remote().deadline()) {
                if (!"online".equals(validate(before).optString("status"))) return status("unavailable");
            }
            Request current = snapshot();
            if (current.epoch() != before.epoch() || current.remote() == null
                    || !canRead.getAsBoolean() || !permit.equals(storageAccess())) return status("unavailable");
            try {
                // The gateway validates the JWT and authorizes the read under the existing SQL policies.
                return transport.send("/documents/read", current.remote().access(), query);
            } catch (Rejected denied) {
                if (denied.code == 401 || denied.code == 403) clear(current, "revoked", true);
                throw denied;
            }
        }
    }

    record SyncResponse(String state, JSONObject receipt, long retryAfterMs) {}

    SyncResponse transmitAttendance(PilotOfflinePermit.Access permit, String operation, String body, String fingerprint, boolean reconcile,
                                     java.util.function.BooleanSupplier canSend) throws JSONException, IOException {
        synchronized (NETWORK) {
            Request before = snapshot();
            if (!canSend.getAsBoolean() || !permit.equals(storageAccess())) return new SyncResponse("blocked", null, 0);
            String validation = validate(before).optString("status");
            if (!"online".equals(validation)) {
                return new SyncResponse(switch (validation) {
                    case "offline", "unavailable" -> "retry";
                    default -> "authentication";
                }, null, 0);
            }
            Request current = snapshot();
            if (current.epoch() != before.epoch() || current.remote() == null
                || elapsed.getAsLong() >= current.remote().deadline()
                || !permit.equals(storageAccess()) || !canSend.getAsBoolean()) return new SyncResponse("blocked", null, 0);
            try {
                String endpoint = "grades".equals(new JSONObject(body).optString("kind")) ? "/grades/sync" : "/academic/sync";
                JSONObject response = transport.send(endpoint, current.remote().access(),
                    new JSONObject().put("p_operacion", operation).put("p_captura", body)
                        .put("p_huella", fingerprint).put("p_conciliar", reconcile));
                String result = response.optString("status");
                return switch (result) {
                    case "confirmed", "conflict", "rejected", "review" -> new SyncResponse(result, response, 0);
                    default -> new SyncResponse("retry", null, 0);
                };
            } catch (Rejected denied) {
                return switch (denied.code) {
                    case 401 -> new SyncResponse("authentication", null, 0);
                    case 403 -> {
                        clear(current, "revoked", true);
                        yield new SyncResponse("blocked", null, 0);
                    }
                    case 400, 422 -> new SyncResponse("rejected", null, 0);
                    default -> new SyncResponse("retry", null, denied.retryAfterMs);
                };
            }
        }
    }

    long trustedNowMs() { return permitTime.trustedNowMs(); }

    PilotOfflinePermit.Access storageAccess() {
        return permitsBlocked ? null : permitTime.storageAccess();
    }

    String unlockBinding() {
        var access = storageAccess();
        return access == null ? null : access.binding();
    }

    JSONObject offlineStatus() throws JSONException {
        if (permitsBlocked) return status("blocked");
        var window = permitTime.window();
        JSONObject view = status(window.status());
        if ("valid".equals(window.status())) view.put("remainingSeconds", window.remainingSeconds());
        return view;
    }

    Logout beginSignOut() {
        synchronized (STATE) {
            Request before = snapshot();
            boolean invalidate = invalidatePermits();
            boolean local = vault.invalidate();
            epoch++;
            state = local ? "signedOut" : "unavailable";
            vaultBlocked = !local;
            remote = null;
            return new Logout(before.remote() == null ? null : before.remote().access(), before.entry(),
                local, invalidate, before.entry() != null || before.remote() != null);
        }
    }

    JSONObject completeSignOut(Logout logout) throws JSONException {
        synchronized (NETWORK) {
            boolean confirmed = logout.bearer() == null && !logout.hadSession();
            if (logout.bearer() != null) {
                try {
                    transport.send("/logout", logout.bearer(), null);
                    confirmed = true;
                } catch (IOException | JSONException failure) {
                    // Local closure cannot be undone by a network failure.
                }
            }
            if (!confirmed && logout.entry() != null && logout.entry().attempts() < 2) {
                try {
                    transport.send("/logout-refresh", null, refreshPayload(logout.entry()));
                    confirmed = true;
                } catch (IOException | JSONException failure) {
                    // No credential is retained for a later retry.
                }
            }
            return status(logout.localInvalidated() ? "signedOut" : "unavailable").put("remoteClosed", confirmed)
                .put("localInvalidated", logout.localInvalidated()).put("offlineInvalidated", logout.offlineInvalidated());
        }
    }

    JSONObject signOut() throws JSONException {
        return completeSignOut(beginSignOut());
    }

    private Request snapshot() {
        synchronized (STATE) {
            try {
                if (vaultBlocked) {
                    if (!vault.invalidate()) return new Request(epoch, null, null);
                    vaultBlocked = false;
                    state = "expired";
                }
                var entry = vault.read();
                if (entry == null) {
                    remote = null;
                    if ("online".equals(state)) state = "expired";
                }
                return new Request(epoch, entry, remote);
            } catch (GeneralSecurityException | IOException | JSONException | RuntimeException damaged) {
                epoch++;
                remote = null;
                vaultBlocked = !vault.invalidate();
                state = vaultBlocked ? "unavailable" : "expired";
                return new Request(epoch, null, null);
            }
        }
    }

    private JSONObject clear(Request current, String next, boolean revokeOffline) throws JSONException {
        synchronized (STATE) {
            if (current.epoch() != epoch) return status(state);
            epoch++;
            remote = null;
            if (revokeOffline) invalidatePermits();
            boolean discarded = vault.invalidate();
            vaultBlocked = !discarded;
            state = discarded ? next : "unavailable";
            return status(state);
        }
    }

    private boolean invalidatePermits() {
        permitsBlocked = true;
        return permitTime.invalidate();
    }

    private void reconcilePermit(JSONObject identity) throws JSONException {
        PilotOfflinePermit.Access offline = storageAccess();
        if (offline == null) return;
        var assignments = new java.util.HashSet<String>();
        var rows = identity.getJSONArray("assignments");
        for (int i = 0; i < rows.length(); i++) assignments.add(rows.getJSONObject(i).getString("id"));
        if (!offline.user().equals(identity.getString("userId"))
                || !offline.institution().equals(identity.getJSONObject("institution").getString("id"))
                || !assignments.equals(offline.assignments())) invalidatePermits();
    }

    private JSONObject currentStatus(Request current, String result) throws JSONException {
        synchronized (STATE) {
            return status(current.epoch() == epoch ? result : state);
        }
    }

    private static boolean sameIdentity(PilotSessionVault.Entry entry, JSONObject identity) throws JSONException {
        return entry.user().equals(identity.getString("userId"))
            && entry.institution().equals(identity.getJSONObject("institution").getString("id"));
    }

    private static JSONObject refreshPayload(PilotSessionVault.Entry entry) throws JSONException {
        return new JSONObject().put("refreshToken", entry.refreshToken());
    }

    private static JSONObject status(String value) throws JSONException {
        return new JSONObject().put("status", value);
    }

    static JSONObject request(String path, String token, JSONObject payload) throws IOException, JSONException {
        HttpURLConnection connection = (HttpURLConnection) new URL(LOOPBACK + path).openConnection(Proxy.NO_PROXY);
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(7000);
            connection.setUseCaches(false);
            connection.setRequestMethod("POST");
            if (token != null) connection.setRequestProperty("Authorization", "Bearer " + token);
            byte[] bytes = payload == null ? null : payload.toString().getBytes(UTF_8);
            try {
                if (bytes != null) {
                    connection.setDoOutput(true);
                    connection.setRequestProperty("Content-Type", "application/json");
                    connection.setFixedLengthStreamingMode(bytes.length);
                }
                try {
                    connection.connect();
                } catch (IOException offline) {
                    throw new NoSend();
                }
                if (bytes != null) {
                    try (OutputStream stream = connection.getOutputStream()) {
                        stream.write(bytes);
                    }
                }
            } finally {
                if (bytes != null) java.util.Arrays.fill(bytes, (byte) 0);
            }
            int code = connection.getResponseCode();
            if (code == 204) return new JSONObject();
            if (code != 200) throw new Rejected(code, connection.getHeaderField("Retry-After"));
            try (InputStream stream = connection.getInputStream()) {
                ByteArrayOutputStream body = new ByteArrayOutputStream();
                byte[] chunk = new byte[4096];
                int size;
                int limit = "/documents/read".equals(path) ? 1024 * 1024 : MAX_RESPONSE;
                while ((size = stream.read(chunk)) != -1) {
                    if (body.size() + size > limit) throw new IOException("Oversized response");
                    body.write(chunk, 0, size);
                }
                return new JSONObject(new String(body.toByteArray(), UTF_8));
            }
        } finally {
            connection.disconnect();
        }
    }

    private static final class NoSend extends IOException {}

    static final class Rejected extends IOException {
        final int code;
        final long retryAfterMs;

        Rejected(int code) { this(code, null); }

        Rejected(int code, String retryAfter) {
            this.code = code;
            long delay = 0;
            if (retryAfter != null) {
                try { delay = Math.max(0, Math.multiplyExact(Long.parseLong(retryAfter), 1000)); }
                catch (IllegalArgumentException | ArithmeticException ignored) {
                    // The isolated gateway emits delta-seconds.
                }
            }
            this.retryAfterMs = delay;
        }
    }
}
