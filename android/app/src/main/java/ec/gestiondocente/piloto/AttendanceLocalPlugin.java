package ec.gestiondocente.piloto;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.util.UUID;

@CapacitorPlugin(name = "AttendanceLocal")
public final class AttendanceLocalPlugin extends Plugin {
    private AttendanceStore store;
    private String connection;

    @PluginMethod
    public synchronized void open(PluginCall call) {
        try {
            if (store != null) throw new IllegalStateException("Connection already open");
            AttendanceStore opened = AttendanceStore.open(getContext(), call.getString("institution"),
                call.getString("user"), AttendanceStore.LEGACY_SCHEMA_VERSION);
            try {
                JSObject result = new JSObject();
                connection = UUID.randomUUID().toString();
                result.put("connection", connection);
                result.put("version", opened.version());
                store = opened;
                call.resolve(result);
            } catch (RuntimeException exception) {
                opened.close();
                store = null;
                connection = null;
                throw exception;
            }
        } catch (Exception failure) {
            reject(call);
        }
    }

    @PluginMethod
    public synchronized void put(PluginCall call) {
        try {
            requireStore(call).put(kind(call), call.getString("id"), call.getObject("value"));
            call.resolve();
        } catch (Exception failure) {
            reject(call);
        }
    }

    @PluginMethod
    public synchronized void read(PluginCall call) {
        try {
            JSONObject value = requireStore(call).read(kind(call), call.getString("id"));
            JSObject result = new JSObject();
            result.put("value", value == null ? JSONObject.NULL : value);
            call.resolve(result);
        } catch (Exception failure) {
            reject(call);
        }
    }

    @PluginMethod
    public synchronized void close(PluginCall call) {
        try {
            requireStore(call);
            closeStore();
            call.resolve();
        } catch (Exception failure) {
            reject(call);
        }
    }

    private static AttendanceStore.Kind kind(PluginCall call) {
        return AttendanceStore.Kind.valueOf(call.getString("kind", ""));
    }

    private AttendanceStore requireStore(PluginCall call) {
        if (store == null || !connection.equals(call.getString("connection"))) {
            throw new IllegalStateException("Connection is not active");
        }
        return store;
    }

    private void closeStore() {
        AttendanceStore previous = store;
        store = null;
        connection = null;
        if (previous != null) previous.close();
    }

    private static void reject(PluginCall call) {
        call.reject("No se pudo completar la operación de almacenamiento local.", "LOCAL_STORAGE");
    }

    @Override protected synchronized void handleOnDestroy() {
        closeStore();
    }
}
