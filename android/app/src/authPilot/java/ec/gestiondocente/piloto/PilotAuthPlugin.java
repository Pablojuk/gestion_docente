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

    @Override public void load() {
        session = new PilotAuthSession(getContext());
    }

    @PluginMethod public void signIn(PluginCall call) {
        run(call, () -> session.signIn(call.getString("email"), call.getString("password")));
    }

    @PluginMethod public void validate(PluginCall call) {
        run(call, session::validate);
    }

    @PluginMethod public void requestOfflinePermit(PluginCall call) {
        run(call, session::requestOfflinePermit);
    }

    @PluginMethod public void offlineStatus(PluginCall call) {
        run(call, session::offlineStatus);
    }

    @PluginMethod public void signOut(PluginCall call) {
        run(call, session::signOut);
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
        worker.shutdownNow();
    }

    private interface Operation {
        JSONObject execute() throws JSONException;
    }
}
