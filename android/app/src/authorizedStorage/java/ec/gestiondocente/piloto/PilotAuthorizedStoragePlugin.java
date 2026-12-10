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
    private JSONObject selectedClass;
    private boolean academicBusy;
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

    @PluginMethod public void agenda(PluginCall call) {
        withConnection(call, current -> academic(call, current, "/academic/agenda",
            new JSONObject().put("fecha", call.getString("fecha")), data ->
                call.resolve(new JSObject().put("status", "received").put("clases", data.getJSONArray("clases")))));
    }

    @PluginMethod public void openClass(PluginCall call) {
        withConnection(call, current -> {
            JSONObject query = new JSONObject().put("periodo", call.getString("periodo"))
                .put("bloque", call.getString("bloque")).put("fecha", call.getString("fecha"));
            academic(call, current, "/academic/clase", query, data -> {
                if (!PilotClassDrafts.allowed(current.permit(), data)) {
                    reject(call);
                    return;
                }
                String id = PilotClassDrafts.key(data);
                JSONObject saved = current.database().read(AttendanceStore.Kind.DRAFT, id);
                boolean reconciled = false;
                if (saved != null && !"confirmed".equals(saved.optString("estado"))) {
                    reconciled = "pending".equals(saved.optString("estado")) && PilotClassDrafts.matches(saved, data);
                    if (!reconciled) {
                        showDraft(call, current, saved);
                        return;
                    }
                    saved.put("estado", "confirmed");
                    current.database().put(AttendanceStore.Kind.DRAFT, id, saved);
                }
                selectedClass = data;
                call.resolve(new JSObject().put("status", "received").put("id", id).put("contexto", data)
                    .put("reconciled", reconciled));
            });
        });
    }

    @PluginMethod public void classDrafts(PluginCall call) {
        withConnection(call, current -> {
            JSArray drafts = new JSArray();
            for (String id : current.database().contextualDraftIds()) {
                JSONObject draft = current.database().read(AttendanceStore.Kind.DRAFT, id);
                var context = draft.getJSONObject("contexto");
                if (PilotClassDrafts.allowed(current.permit(), context) && !"confirmed".equals(draft.optString("estado"))) {
                    var item = context.getJSONObject("clase");
                    drafts.put(new JSObject().put("id", id).put("fecha", item.getString("fecha"))
                        .put("ordinal", item.getInt("ordinal")).put("asignatura", item.getString("asignatura_nombre"))
                        .put("estado", draft.getString("estado")));
                }
            }
            call.resolve(new JSObject().put("drafts", drafts));
        });
    }

    @PluginMethod public void openClassDraft(PluginCall call) {
        withConnection(call, current -> showDraft(call, current, storedDraft(current, call)));
    }

    private void showDraft(PluginCall call, Connection current, JSONObject draft) throws JSONException {
        JSONObject context = draft.getJSONObject("contexto");
        if (!PilotClassDrafts.allowed(current.permit(), context) || "confirmed".equals(draft.optString("estado"))) {
            reject(call);
            return;
        }
        selectedClass = context;
        call.resolve(new JSObject().put("status", "received").put("id", draft.getString("id"))
            .put("contexto", context).put("marcas", draft.getJSONObject("marcas")).put("estado", draft.getString("estado")));
    }

    @PluginMethod public void saveClassDraft(PluginCall call) {
        withConnection(call, current -> {
            if (academicBusy || selectedClass == null || !PilotClassDrafts.allowed(current.permit(), selectedClass)
                || !PilotClassDrafts.key(selectedClass).equals(call.getString("id"))) {
                reject(call);
                return;
            }
            String id = PilotClassDrafts.key(selectedClass);
            JSONObject previous = current.database().read(AttendanceStore.Kind.DRAFT, id);
            if (previous == null && current.database().contextualDraftIds().size() >= 250) {
                reject(call);
                return;
            }
            if (previous != null && "pending".equals(previous.optString("estado"))) {
                status(call, "pending");
                return;
            }
            if (previous != null && "confirmed".equals(previous.optString("estado"))) previous = null;
            JSONObject draft = PilotClassDrafts.record(selectedClass, call.getObject("marcas"), previous);
            current.database().put(AttendanceStore.Kind.DRAFT, id, draft);
            status(call, "local");
        });
    }

    @PluginMethod public void submitClassDraft(PluginCall call) {
        withConnection(call, current -> {
            JSONObject draft = storedDraft(current, call);
            if (academicBusy || selectedClass == null || !PilotClassDrafts.key(selectedClass).equals(draft.getString("id"))
                || "confirmed".equals(draft.optString("estado"))) {
                reject(call);
                return;
            }
            JSONObject payload = PilotClassDrafts.submission(draft);
            String id = draft.getString("id");
            draft.put("estado", "pending");
            current.database().put(AttendanceStore.Kind.DRAFT, id, draft);
            academic(call, current, "/academic/submit", payload, data -> {
                if (!draft.getString("sesion").equals(data.getString("sesion"))
                    || data.getInt("revision") != payload.getInt("revision") + 1) {
                    status(call, "unavailable");
                    return;
                }
                draft.put("estado", "confirmed");
                current.database().put(AttendanceStore.Kind.DRAFT, id, draft);
                call.resolve(new JSObject().put("status", "confirmed").put("sesion", data.getString("sesion")));
            });
        });
    }

    private JSONObject storedDraft(Connection current, PluginCall call) throws JSONException {
        String id = call.getString("id");
        if (id == null || !id.matches("sesion-m24-[0-9a-f-]{36}")) throw new JSONException("Borrador inválido");
        JSONObject draft = current.database().read(AttendanceStore.Kind.DRAFT, id);
        if (draft == null || !PilotClassDrafts.allowed(current.permit(), draft.getJSONObject("contexto"))) {
            throw new JSONException("Borrador fuera del alcance");
        }
        return draft;
    }

    private void academic(PluginCall call, Connection current, String path, JSONObject payload, AcademicReply reply) {
        if (academicBusy) {
            reject(call);
            return;
        }
        academicBusy = true;
        // The queued callback runs after releasing PilotPermitTime's monitor. The session
        // may reconcile a revoked permit while holding its own state monitor.
        handler.post(() -> beginAcademic(call, current, path, payload, reply));
    }

    private void beginAcademic(PluginCall call, Connection current, String path, JSONObject payload, AcademicReply reply) {
        if (connection != current || !valid(current)) {
            academicBusy = false;
            reject(call);
            return;
        }
        authentication().academic(path, payload, result -> {
            synchronized (PilotPermitTime.class) {
                academicBusy = false;
                if (connection != current || !valid(current)) {
                    reject(call);
                    return;
                }
                try {
                    if (result == null) {
                        status(call, "unavailable");
                    } else if (!"received".equals(result.optString("status"))) {
                        status(call, result.getString("status"));
                    } else {
                        reply.accept(result.getJSONObject("value"));
                    }
                } catch (JSONException | RuntimeException failure) {
                    reject(call);
                }
            }
        });
    }

    private interface AcademicReply {
        void accept(JSONObject data) throws JSONException;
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
        selectedClass = null;
        if (previous != null) {
            try { previous.database().close(); }
            catch (RuntimeException ignored) { /* The key buffer is cleared by AttendanceStore.close(). */ }
            notifyListeners("storageClosed", new JSObject().put("connection", previous.id()));
        }
    }

    @Override protected void handleOnDestroy() {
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
