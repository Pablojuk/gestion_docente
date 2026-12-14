package ec.gestiondocente.piloto;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

@CapacitorPlugin(name = "PilotAuth")
public final class PilotAuthPlugin extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private PilotAuthSession session;
    private PilotNativeUnlock local;
    private PilotAuthLifecycle lifecycle;
    private boolean validationInFlight;
    private boolean validationPending;

    @Override public void load() {
        session = new PilotAuthSession(getContext());
        getActivity().runOnUiThread(() -> lifecycle = new PilotAuthLifecycle(getActivity(), this::revalidateInForeground));
    }

    private void revalidateInForeground() {
        if (lifecycle == null || !lifecycle.isForeground()) return;
        if (validationInFlight) {
            validationPending = true;
            return;
        }
        validationInFlight = true;
        long generation = lifecycle.generation();
        long expected = session.commandEpoch();
        try {
            worker.execute(() -> {
                JSONObject result;
                try {
                    result = session.validate(expected);
                } catch (JSONException | RuntimeException failure) {
                    result = null;
                }
                JSONObject checked = result;
                getActivity().runOnUiThread(() -> {
                    validationInFlight = false;
                    reconcileLocalAuthorization();
                    boolean again = validationPending;
                    validationPending = false;
                    if (lifecycle == null || !lifecycle.isForeground()) return;
                    boolean current = expected == session.commandEpoch();
                    if (again || !current) revalidateInForeground();
                    if (checked == null || lifecycle.generation() != generation || !current) return;
                    try {
                        notifyListeners("sessionValidated", JSObject.fromJSONObject(checked));
                    } catch (JSONException ignored) {
                        // A UI notification is optional; all access decisions are native.
                    }
                });
            });
        } catch (RejectedExecutionException closed) {
            validationInFlight = false;
        }
    }

    private void reconcileLocalAuthorization() {
        if (local != null) local.reconcileAuthorization();
    }

    @PluginMethod public void signIn(PluginCall call) {
        onUiLock();
        long expected = session.commandEpoch();
        run(call, () -> session.signIn(expected, call.getString("email"), call.getString("password")));
    }

    @PluginMethod public void validate(PluginCall call) {
        long expected = session.commandEpoch();
        run(call, () -> session.validate(expected));
    }

    @PluginMethod public void requestOfflinePermit(PluginCall call) {
        long expected = session.commandEpoch();
        run(call, () -> session.requestOfflinePermit(expected));
    }

    @PluginMethod public void offlineStatus(PluginCall call) {
        try {
            call.resolve(JSObject.fromJSONObject(session.offlineStatus()));
        } catch (JSONException | RuntimeException failure) {
            reject(call);
        }
    }

    @PluginMethod public void signOut(PluginCall call) {
        onUiLock();
        var logout = session.beginSignOut();
        run(call, () -> session.completeSignOut(logout));
    }

    @PluginMethod public void localUnlockAvailability(PluginCall call) {
        getActivity().runOnUiThread(() -> replyLocal(call, local().availability()));
    }

    @PluginMethod public void localUnlockStatus(PluginCall call) {
        getActivity().runOnUiThread(() -> replyLocal(call, local().status()));
    }

    @PluginMethod public void requestLocalUnlock(PluginCall call) {
        getActivity().runOnUiThread(() -> local().request(status -> replyLocal(call, status)));
    }

    @PluginMethod public void lockLocal(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (local != null) local.lock();
            replyLocal(call, "locked");
        });
    }

    long trustedNowMs() { return session.trustedNowMs(); }

    PilotAuthSession.SyncResponse transmitAttendance(PilotOfflinePermit.Access permit, String operation, String body, String fingerprint, boolean reconcile,
                                                     java.util.function.BooleanSupplier canSend)
            throws JSONException, java.io.IOException {
        return session.transmitAttendance(permit, operation, body, fingerprint, reconcile, canSend);
    }

    JSONObject readAcademicContext(PilotOfflinePermit.Access permit) throws JSONException, java.io.IOException {
        return session.readAcademicContext(permit);
    }

    JSONObject readGrades(PilotOfflinePermit.Access permit, String assignment, String term) throws JSONException, java.io.IOException {
        return session.readAcademic(permit, "/grades/context",
            new JSONObject().put("p_asignacion",assignment).put("p_trimestre",term == null ? JSONObject.NULL : term));
    }

    JSONObject readDocument(PilotOfflinePermit.Access permit, JSONObject query, java.util.function.BooleanSupplier canRead)
            throws JSONException, java.io.IOException {
        return session.readDocument(permit, query, canRead);
    }

    PilotOfflinePermit.Access storageAccess() {
        return session.storageAccess();
    }

    PilotNativeUnlock local() {
        if (local == null) local = new PilotNativeUnlock(getActivity(), session::unlockBinding);
        return local;
    }

    private void onUiLock() {
        getActivity().runOnUiThread(() -> { if (local != null) local.lock(); });
    }

    private static void replyLocal(PluginCall call, String status) {
        call.resolve(new JSObject().put("status", status));
    }

    private void run(PluginCall call, Operation operation) {
        try {
            worker.execute(() -> {
                try {
                    JSObject result = JSObject.fromJSONObject(operation.execute());
                    getActivity().runOnUiThread(this::reconcileLocalAuthorization);
                    call.resolve(result);
                } catch (JSONException | RuntimeException failure) {
                    reject(call);
                }
            });
        } catch (RejectedExecutionException failure) {
            reject(call);
        }
    }

    private static void reject(PluginCall call) {
        call.reject("No se pudo verificar la sesión del piloto.", "PILOT_AUTH");
    }

    @Override protected void handleOnDestroy() {
        if (lifecycle != null) {
            lifecycle.close();
            lifecycle = null;
        }
        if (local != null) local.close();
        worker.shutdownNow();
    }

    private interface Operation {
        JSONObject execute() throws JSONException;
    }
}
