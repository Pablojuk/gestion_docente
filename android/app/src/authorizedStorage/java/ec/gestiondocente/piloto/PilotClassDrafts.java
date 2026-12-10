package ec.gestiondocente.piloto;

import org.json.JSONException;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** Class identity comes from the authenticated reply, never from a supplied draft. */
final class PilotClassDrafts {
    private PilotClassDrafts() {}

    static String key(JSONObject context) throws JSONException {
        JSONObject item = context.getJSONObject("clase");
        var source = item.getString("bloque_id") + ":" + item.getString("fecha");
        return "sesion-m24-" + UUID.nameUUIDFromBytes(source.getBytes(StandardCharsets.UTF_8));
    }

    static JSONObject record(JSONObject context, JSONObject marks, JSONObject previous) throws JSONException {
        if (marks == null || marks.length() < 1 || marks.length() > 200) throw new JSONException("Marcas inválidas");
        var allowed = new java.util.HashSet<String>();
        var roster = context.getJSONArray("alumnos");
        for (int i = 0; i < roster.length(); i++) {
            JSONObject student = roster.getJSONObject(i);
            if (student.getBoolean("editable")) allowed.add(student.getString("id"));
        }
        var fields = marks.keys();
        while (fields.hasNext()) {
            String student = fields.next();
            JSONObject entry = marks.getJSONObject(student);
            if (!allowed.contains(student) || entry.length() != 2
                || !java.util.Arrays.asList("P", "AT", "FI", "FJ").contains(entry.opt("estado"))
                || !(entry.opt("observacion") instanceof String observation)
                || observation.codePointCount(0, observation.length()) > 160) {
                throw new JSONException("Marca fuera del contrato");
            }
        }
        JSONObject official = context.optJSONObject("oficial");
        String sessionId = previous != null ? previous.getString("sesion")
            : official == null ? UUID.randomUUID().toString() : official.getString("id");
        return new JSONObject().put("id", key(context)).put("contexto", context)
            .put("marcas", marks).put("sesion", sessionId).put("estado", "local");
    }

    static JSONObject submission(JSONObject draft) throws JSONException {
        JSONObject context = draft.getJSONObject("contexto");
        JSONObject item = context.getJSONObject("clase");
        JSONObject official = context.optJSONObject("oficial");
        return new JSONObject().put("periodo", item.getString("periodo")).put("bloque", item.getString("bloque_id"))
            .put("fecha", item.getString("fecha")).put("asignacion", context.getString("asignacion"))
            .put("id", draft.getString("sesion")).put("accion", official == null ? "crear" : "marcar")
            .put("revision", official == null ? 0 : official.getInt("revision")).put("marcas", draft.getJSONObject("marcas"));
    }

    static boolean matches(JSONObject draft, JSONObject context) throws JSONException {
        JSONObject official = context.optJSONObject("oficial");
        JSONObject request = submission(draft);
        if (official == null || !draft.getString("sesion").equals(official.getString("id"))
            || official.getInt("revision") != request.getInt("revision") + 1) return false;
        var current = new java.util.HashMap<String, JSONObject>();
        var rows = official.getJSONArray("marcas_asistencia");
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.getJSONObject(i);
            current.put(row.getString("matricula_id"), row);
        }
        JSONObject marks = draft.getJSONObject("marcas");
        var ids = marks.keys();
        while (ids.hasNext()) {
            String id = ids.next();
            JSONObject intended = marks.getJSONObject(id);
            JSONObject stored = current.get(id);
            if (stored == null || !intended.getString("estado").equals(stored.getString("estado"))
                || !intended.getString("observacion").equals(stored.getString("observacion"))) return false;
        }
        return true;
    }

    static boolean allowed(PilotOfflinePermit.Access permit, JSONObject context) {
        return permit.assignments().contains(context.optString("asignacion"));
    }
}
