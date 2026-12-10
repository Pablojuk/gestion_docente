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

    @Override public void load() {
        session = new PilotAuthSession(getContext());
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
        run(call, session::offlineStatus);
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
                    call.resolve(JSObject.fromJSONObject(operation.execute()));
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
        if (local != null) local.close();
        worker.shutdownNow();
    }

    private interface Operation {
        JSONObject execute() throws JSONException;
    }
}
