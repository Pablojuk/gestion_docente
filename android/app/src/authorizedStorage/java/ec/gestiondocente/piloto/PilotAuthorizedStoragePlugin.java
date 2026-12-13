package ec.gestiondocente.piloto;

import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSObject;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.UUID;

@CapacitorPlugin(name = "PilotAuthorizedAttendance")
public final class PilotAuthorizedStoragePlugin extends Plugin {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private PilotNativeUnlock unlock;
    private boolean opening;
    private Connection connection;
    private final Runnable verify = this::revalidate;
    private final Runnable cancelPending = () -> { if (opening && unlock != null) unlock.lock(); };

    private record Connection(String id, PilotOfflinePermit.Access permit, PilotStorageKeys keys,
                              PilotStorageKeys.Envelope envelope, AttendanceStore database) {}

    @PluginMethod public void open(PluginCall call) {
        getActivity().runOnUiThread(() -> openNative(call));
    }

    private void openNative(PluginCall call) {
        if (opening || call.getData().length() != 0) {
            reject(call);
            return;
        }
        try {
            PilotAuthPlugin auth = authentication();
            PilotOfflinePermit.Access permit = auth.storageAccess();
            if (permit == null) {
                status(call, "noPermit");
                return;
            }
            var sessions = PilotAttendanceScope.sessions(permit);
            PilotNativeUnlock biometric = unlock(auth);
            PilotStorageKeys keys = new PilotStorageKeys(getContext(), permit);
            PilotStorageKeys.Envelope envelope = keys.envelope();
            PilotUnlockKey.Mode mode = envelope == null ? biometric.mode() : envelope.mode();
            if (mode == null) {
                status(call, biometric.availability());
                return;
            }
            var cipher = envelope == null ? keys.prepare(mode) : keys.decrypt(envelope);
            opening = true;
            handler.postDelayed(cancelPending, 40_000);
            biometric.requestStorage(permit.binding(), mode, cipher, approved -> {
                synchronized (PilotPermitTime.class) {
                    if (!permit.equals(auth.storageAccess())) throw new GeneralSecurityException("Permiso reemplazado");
                    if (envelope == null) {
                        keys.stage(mode, approved);
                        return;
                    }
                    AttendanceStore store = keys.open(envelope, approved);
                    try {
                        store.verifyIntegrity();
                        for (var item : sessions) {
                            store.seedSession(item.id(), item.record());
                        }
                        if (!permit.equals(auth.storageAccess())) throw new GeneralSecurityException("Permiso vencido");
                        keys.commit(envelope);
                        connection = new Connection(UUID.randomUUID().toString(), permit, keys, envelope, store);
                    } catch (GeneralSecurityException | IOException | RuntimeException | JSONException failure) {
                        store.close();
                        throw new GeneralSecurityException("No se pudo activar la conexión", failure);
                    }
                }
            }, state -> {
                handler.removeCallbacks(cancelPending);
                opening = false;
                if (!"unlocked".equals(state)) {
                    closeActive();
                    status(call, state);
                } else if (envelope == null) {
                    status(call, "verificationRequired");
                } else {
                    Connection active = connection;
                    if (!valid(active)) {
                        closeActive();
                        status(call, "locked");
                        return;
                    }
                    handler.postDelayed(verify, 1000);
                    call.resolve(new JSObject().put("status", "open").put("connection", active.id())
                        .put("version", active.database().version()));
                }
            });
        } catch (GeneralSecurityException | IOException | RuntimeException failure) {
            handler.removeCallbacks(cancelPending);
            opening = false;
            closeActive();
            status(call, "keyUnavailable");
        }
    }

    private static final long ACADEMIC_CACHE_MS = 24 * 60 * 60 * 1000L;
    private final java.util.concurrent.ExecutorService academicWorker = java.util.concurrent.Executors.newSingleThreadExecutor();
    private boolean academicRefreshing;

    private int bootCount() {
        return android.provider.Settings.Global.getInt(getContext().getContentResolver(),
            android.provider.Settings.Global.BOOT_COUNT, -1);
    }

    @PluginMethod public void readAcademic(PluginCall call) {
        withConnection(call, active -> academicView(call, active));
    }

    private void academicView(PluginCall call, Connection active) throws JSONException {
        JSONObject entry = active.database().academicSnapshot();
        int boot = bootCount();
        long now = android.os.SystemClock.elapsedRealtime();
        long remaining = entry == null ? 0 : entry.optLong("saved", -ACADEMIC_CACHE_MS) + ACADEMIC_CACHE_MS - now;
        if (entry == null || boot < 0 || entry.optInt("boot", -1) != boot || remaining <= 0
                || remaining > ACADEMIC_CACHE_MS || !active.permit().jti().equals(entry.optString("permit"))) {
            status(call, "missing");
            return;
        }
        call.resolve(new JSObject().put("status", "ready").put("remainingMs", remaining)
            .put("context", entry.getJSONObject("context")));
    }

    @PluginMethod public void refreshAcademic(PluginCall call) {
        withConnection(call, active -> {
            if (academicRefreshing) { status(call, "busy"); return; }
            int boot = bootCount();
            if (boot < 0) { status(call, "unavailable"); return; }
            PilotAuthPlugin auth = authentication();
            academicRefreshing = true;
            academicWorker.execute(() -> {
                JSONObject context = null;
                try { context = auth.readAcademicContext(active.permit()); }
                catch (IOException | JSONException | RuntimeException ignored) { /* Existing cache is retained. */ }
                JSONObject result = context;
                getActivity().runOnUiThread(() -> {
                    academicRefreshing = false;
                    synchronized (PilotPermitTime.class) {
                        if (connection != active || !valid(active)) {
                            if (connection == active) unlock.lock();
                            status(call, "locked");
                            return;
                        }
                        if (result == null || boot != bootCount()) {
                            status(call, "unavailable");
                            return;
                        }
                        try {
                            active.database().replaceAcademicSnapshot(new JSONObject().put("boot", boot)
                                .put("saved", android.os.SystemClock.elapsedRealtime())
                                .put("permit", active.permit().jti()).put("context", result));
                            academicView(call, active);
                        } catch (JSONException | RuntimeException failure) { reject(call); }
                    }
                });
            });
        });
    }

    @PluginMethod public void readSession(PluginCall call) { read(call, AttendanceStore.Kind.SESSION); }
    @PluginMethod public void readDraft(PluginCall call) { read(call, AttendanceStore.Kind.DRAFT); }

    @PluginMethod public void listSessions(PluginCall call) {
        withConnection(call, current -> {
            JSArray items = new JSArray();
            for (var session : PilotAttendanceScope.sessions(current.permit())) {
                items.put(new JSObject().put("id", session.id()).put("title", session.title())
                    .put("students", new JSArray(session.students())));
            }
            call.resolve(new JSObject().put("sessions", items));
        });
    }

    private void read(PluginCall call, AttendanceStore.Kind kind) {
        withConnection(call, current -> {
            var session = PilotAttendanceScope.require(current.permit(), call.getString("id"));
            JSONObject data;
            if (kind == AttendanceStore.Kind.SESSION) {
                data = current.database().contains(kind, session.id()) ? session.record() : null;
            } else {
                data = current.database().read(kind, session.id());
                if (data != null) session.checkDraft(data);
            }
            call.resolve(new JSObject().put("value", data == null ? JSONObject.NULL : data));
        });
    }

    @PluginMethod public void saveDraft(PluginCall call) {
        withConnection(call, current -> {
            JSONObject draft = call.getObject("value");
            var session = PilotAttendanceScope.require(current.permit(), draft == null ? null : draft.optString("sessionId"));
            session.checkDraft(draft);
            current.database().put(AttendanceStore.Kind.DRAFT, session.id(), draft);
            call.resolve();
        });
    }

    @PluginMethod public void close(PluginCall call) {
        withConnection(call, current -> {
            unlock.lock();
            call.resolve();
        });
    }

    private void withConnection(PluginCall call, StoreOperation operation) {
        getActivity().runOnUiThread(() -> {
            synchronized (PilotPermitTime.class) {
                Connection current = connection;
                if (!valid(current)) {
                    if (current != null) unlock.lock();
                    reject(call);
                    return;
                }
                if (!current.id().equals(call.getString("connection"))) {
                    reject(call);
                    return;
                }
                try {
                    operation.run(current);
                } catch (JSONException | RuntimeException failure) {
                    reject(call);
                }
            }
        });
    }

    private PilotAuthPlugin authentication() {
        return (PilotAuthPlugin) getBridge().getPlugin("PilotAuth").getInstance();
    }

    private PilotNativeUnlock unlock(PilotAuthPlugin auth) {
        if (unlock == null) {
            unlock = auth.local();
            unlock.onRelock(this::closeActive);
        }
        return unlock;
    }

    private boolean valid(Connection current) {
        try {
            return current != null && current.permit().equals(authentication().storageAccess())
                && unlock.permitsStorage(current.permit().binding()) && current.keys().active(current.envelope());
        } catch (GeneralSecurityException | IOException | RuntimeException failure) {
            return false;
        }
    }

    private void revalidate() {
        if (valid(connection)) handler.postDelayed(verify, 1000);
        else if (connection != null) unlock.lock();
    }

    private void closeActive() {
        handler.removeCallbacks(verify);
        Connection previous = connection;
        connection = null;
        if (previous != null) {
            try { previous.database().close(); }
            catch (RuntimeException ignored) { /* The key buffer is cleared by AttendanceStore.close(). */ }
            notifyListeners("storageClosed", new JSObject().put("connection", previous.id()));
        }
    }

    @Override protected void handleOnDestroy() {
        academicWorker.shutdownNow();
        getActivity().runOnUiThread(() -> {
            handler.removeCallbacks(cancelPending);
            closeActive();
        });
    }

    private static void status(PluginCall call, String value) {
        call.resolve(new JSObject().put("status", value));
    }

    private static void reject(PluginCall call) {
        call.reject("Acceso al almacenamiento del piloto rechazado.", "LOCAL_STORAGE");
    }

    private interface StoreOperation {
        void run(Connection connection) throws JSONException;
    }
}
