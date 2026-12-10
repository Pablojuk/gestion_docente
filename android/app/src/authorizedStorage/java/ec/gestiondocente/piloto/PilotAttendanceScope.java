package ec.gestiondocente.piloto;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.List;
import java.util.Set;

/** Only the isolated server's synthetic assignments can resolve to local records. */
final class PilotAttendanceScope {
    record Session(String assignment, String id, String title, Set<String> students) {
        JSONObject record() throws JSONException {
            return new JSONObject().put("id", id).put("fecha", "2026-12-10").put("hora", 8)
                .put("tema", title).put("revision", 0).put("marcas_asistencia", new JSONArray());
        }

        void checkDraft(JSONObject draft) throws JSONException {
            if (draft == null || draft.length() != 2 || !id.equals(draft.opt("sessionId"))) throw denied();
            JSONObject marks = draft.getJSONObject("marks");
            var names = marks.keys();
            while (names.hasNext()) {
                String student = names.next();
                if (!students.contains(student)) throw denied();
                JSONObject mark = marks.getJSONObject(student);
                if (mark.length() != 2 || !(mark.opt("estado") instanceof String)
                        || !(mark.opt("observacion") instanceof String)
                        || !VALID_STATES.contains(mark.opt("estado"))
                        || ((String) mark.opt("observacion")).length() > 500) throw denied();
            }
        }
    }

    private static final Set<String> VALID_STATES = new java.util.HashSet<>(java.util.Arrays.asList("P", "AT", "FI", "FJ"));
    private static final List<Session> CATALOG = java.util.Arrays.asList(
        new Session("mobile-assignment-one", "demo-session-1", "Asistencia sintética 1", java.util.Collections.singleton("synthetic-student-1")),
        new Session("mobile-assignment-two", "demo-session-2", "Asistencia sintética 2", java.util.Collections.singleton("synthetic-student-2"))
    );

    static List<Session> sessions(PilotOfflinePermit.Access permit) {
        if (!"principal".equals(permit.institution())) throw denied();
        var allowed = new java.util.ArrayList<Session>();
        for (Session entry : CATALOG) {
            if (permit.assignments().contains(entry.assignment())) allowed.add(entry);
        }
        // The M2.4.2 fixture works with real contextual classes, not the legacy static catalog.
        if (allowed.isEmpty() && !permit.assignments().contains("mobile-assignment-academic")
                && !permit.assignments().contains("mobile-assignment-academic-peer")) throw denied();
        return allowed;
    }

    static Session require(PilotOfflinePermit.Access permit, String id) {
        for (Session entry : sessions(permit)) {
            if (entry.id().equals(id)) return entry;
        }
        throw denied();
    }

    private static SecurityException denied() {
        return new SecurityException("Sesión o matrícula fuera del alcance del piloto");
    }
}
