package ec.gestiondocente.piloto;

import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Handler;
import android.os.Looper;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.ActivityCallback;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.UUID;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.ThreadLocalRandom;

@CapacitorPlugin(name = "PilotAuthorizedAttendance")
public final class PilotAuthorizedStoragePlugin extends Plugin {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private PilotNativeUnlock unlock;
    private PilotDocumentTransfer documentTransfer;
    private boolean opening;
    private Connection connection;
    private boolean syncInFlight;
    private String syncGate = "idle";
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
                        store.recoverOutbox();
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
    private boolean gradeRefreshing;
    private final java.util.concurrent.ExecutorService documentWorker = java.util.concurrent.Executors.newSingleThreadExecutor();
    private int documentReads;

    private int bootCount() {
        return android.provider.Settings.Global.getInt(getContext().getContentResolver(),
            android.provider.Settings.Global.BOOT_COUNT, -1);
    }

    @PluginMethod public void readAcademic(PluginCall call) {
        withConnection(call, active -> academicView(call, active));
    }

    private JSONObject freshSnapshot(Connection active) throws JSONException {
        JSONObject entry = active.database().academicSnapshot();
        int boot = bootCount();
        long now = android.os.SystemClock.elapsedRealtime();
        long remaining = entry == null ? 0 : entry.optLong("saved", -ACADEMIC_CACHE_MS) + ACADEMIC_CACHE_MS - now;
        if (entry == null || boot < 0 || entry.optInt("boot", -1) != boot || remaining <= 0
                || remaining > ACADEMIC_CACHE_MS || !active.permit().jti().equals(entry.optString("permit"))) {
            return null;
        }
        return entry;
    }

    private void academicView(PluginCall call, Connection active) throws JSONException {
        JSONObject entry = freshSnapshot(active);
        if (entry == null) { status(call, "missing"); return; }
        call.resolve(new JSObject().put("status", "ready")
            .put("remainingMs", entry.getLong("saved") + ACADEMIC_CACHE_MS - android.os.SystemClock.elapsedRealtime())
            .put("snapshot", entry.getLong("saved")).put("pending", active.database().attendancePendingCount())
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

    private record Capture(String key, JSONObject lesson, org.json.JSONArray roster) {}

    private Capture capture(PluginCall call, Connection active) throws JSONException {
        return capture(call, active, false);
    }

    private Capture capture(PluginCall call, Connection active, boolean inspect) throws JSONException {
        JSONObject entry = freshSnapshot(active);
        Object value = call.getData().opt("snapshot");
        // Android JSON decodes the same numeric bridge field as Integer or Long, depending on uptime.
        if (entry == null || !(value instanceof Integer || value instanceof Long)
                || entry.getLong("saved") != ((Number) value).longValue()) {
            throw new IllegalStateException("Academic context expired");
        }
        String block = call.getString("block");
        String date = call.getString("date");
        JSONObject context = entry.getJSONObject("context");
        if (date == null || date.compareTo(context.getString("hoy")) > 0) throw new IllegalArgumentException("Future class");
        var classes = context.getJSONArray("clases");
        for (int i = 0; i < classes.length(); i++) {
            JSONObject lesson = classes.getJSONObject(i);
            if (!lesson.getString("bloque_id").equals(block) || !lesson.getString("fecha").equals(date)) continue;
            String assignment = lesson.getString("asignacion_id");
            if (!active.permit().assignments().contains(assignment)
                    || (!inspect && (!lesson.getBoolean("habilitada") || lesson.getBoolean("suspendida")
                        || lesson.isNull("trimestre_id")))) break;
            var scopes = context.getJSONArray("asignaciones");
            for (int j = 0; j < scopes.length(); j++) {
                var scope = scopes.getJSONObject(j);
                if (scope.getString("id").equals(assignment)) {
                    return new Capture(block + "/" + date, lesson, scope.getJSONArray("nomina"));
                }
            }
        }
        throw new IllegalArgumentException("Class outside scope");
    }

    private JSONObject captureBase(Capture capture, Connection active) throws JSONException {
        JSONObject lesson = capture.lesson();
        JSONObject body = new JSONObject().put("version", 1)
            .put("account", active.permit().user()).put("institution", active.permit().institution());
        for (String field : new String[]{"asignacion_id", "periodo_id", "curso_id", "paralelo_id", "asignatura_id",
                "trimestre_id", "bloque_id", "fecha"}) body.put(field, lesson.getString(field));
        body.put("revision", lesson.isNull("sesion_id") ? 0 : lesson.getInt("revision"));
        return body.put("official", lesson.isNull("sesion_id") ? JSONObject.NULL : lesson.getString("sesion_id"));
    }

    @PluginMethod public void attendanceCapture(PluginCall call) {
        withConnection(call, active -> {
            Capture capture = capture(call, active);
            JSONObject draft = active.database().academicDraft(capture.key());
            call.resolve(new JSObject().put("marks", draft == null ? new JSONObject() : draft.getJSONObject("marks"))
                .put("stale", draft != null && !captureBase(capture, active).toString().equals(draft.getString("base")))
                .put("saved", draft != null).put("state", active.database().captureState(capture.key()))
                .put("pending", active.database().attendancePendingCount()).put("confirmed", confirmedMarks(active, capture)));
        });
    }

    @PluginMethod public void saveAcademicCapture(PluginCall call) {
        withConnection(call, active -> {
            Capture capture = capture(call, active);
            JSONObject marks = checkedMarks(capture, call.getObject("marks"));
            boolean enqueue = Boolean.TRUE.equals(call.getBoolean("enqueue"));
            String replaces = call.getString("replaces");
            JSONObject base = captureBase(capture, active);
            String origin = base.toString();
            JSONObject previous = active.database().academicDraft(capture.key());
            boolean stale = previous != null && !origin.equals(previous.getString("base"));
            if (stale && replaces == null && !Boolean.TRUE.equals(call.getBoolean("reviewed"))) {
                status(call, "review");
                return;
            }
            String session = base.isNull("official") ? previous != null && !stale
                ? previous.getString("session") : UUID.randomUUID().toString() : base.getString("official");
            JSONObject draft = new JSONObject().put("base", origin).put("session", session).put("marks", marks);
            JSONObject oldMarks = previous == null ? new JSONObject() : previous.getJSONObject("marks");
            // Drafts preserve existing long notes; only a submitted capture applies the official limit.
            if (marks.toString().length() > 128 * 1024) throw new IllegalArgumentException("Capture too large");
            if (enqueue && marks.length() == 0) { status(call, "empty"); return; }
            var ids = marks.keys();
            while (ids.hasNext()) {
                String id = ids.next();
                String observation = marks.getJSONObject(id).getString("observacion");
                int length = observation.codePointCount(0, observation.length());
                if (enqueue && length > 160) { status(call, "longNote"); return; }
                if (!enqueue && length > 160) {
                    var prior = oldMarks.optJSONObject(id);
                    var official = capture.lesson().optJSONObject("marcas");
                    var original = official == null ? null : official.optJSONObject(id);
                    if ((prior == null || !observation.equals(prior.optString("observacion")))
                        && (original == null || !observation.equals(original.optString("observacion")))) {
                        status(call, "longNote"); return;
                    }
                }
            }
            JSONObject confirmed = active.database().confirmedCapture(capture.key());
            if (enqueue && confirmed != null && confirmed.getJSONObject("receipt").getInt("revision") > base.getInt("revision")) {
                status(call, "refreshRequired");
                return;
            }
            String body = enqueue ? base.put("session", session).put("action", base.isNull("official") ? "crear" : "marcar")
                .put("marks", marks).toString() : null;
            if (body != null && body.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 240 * 1024) {
                status(call, "captureTooLarge"); return;
            }
            long now = authentication().trustedNowMs();
            if (now < 0) { status(call, "locked"); return; }
            call.resolve(new JSObject().put("status", active.database().saveCapture(
                capture.key(), draft, body, now, originalMarks(capture, marks), replaces, false))
                .put("pending", active.database().attendancePendingCount()));
            if (enqueue) trySync(active, null);
        });
    }

    private JSONObject originalMarks(Capture capture, JSONObject marks) throws JSONException {
        JSONObject original = new JSONObject();
        JSONObject official = capture.lesson().optJSONObject("marcas");
        var ids = marks.keys();
        while (ids.hasNext()) {
            String id = ids.next();
            JSONObject value = official == null ? null : official.optJSONObject(id);
            original.put(id, value == null ? JSONObject.NULL : value);
        }
        return original;
    }

    @PluginMethod public void inspectAttendance(PluginCall call) {
        withConnection(call, active -> {
            Capture capture = capture(call, active, true);
            JSONObject result = active.database().resolution(capture.key());
            if (result == null) { status(call, "missing"); return; }
            var official = capture.lesson().optJSONObject("marcas");
            call.resolve(new JSObject().put("status","ready").put("data",result)
                .put("official",official == null ? new JSONObject() : official)
                .put("editable",capture.lesson().optBoolean("habilitada") && !capture.lesson().optBoolean("suspendida")));
        });
    }

    @PluginMethod public void reconcileAttendance(PluginCall call) {
        withConnection(call, active -> {
            Capture item = capture(call, active, true);
            active.database().requestReconciliation(item.key(),call.getString("operation"));
            trySync(active, item.key());
            call.resolve();
        });
    }

    @PluginMethod public void acceptOfficialAttendance(PluginCall call) {
        withConnection(call, active -> {
            Capture item = capture(call, active, true);
            // Preserve a newer independently saved draft, if present, and retain the original capture in the audit.
            String operation = call.getString("operation");
            if (operation == null) throw new IllegalArgumentException("Missing operation");
            String result = active.database().saveCapture(item.key(), new JSONObject(), null, 0, null, operation, true);
            status(call,result);
        });
    }

    private JSONObject checkedMarks(Capture capture, JSONObject sent) throws JSONException {
        if (sent == null) throw new IllegalArgumentException("Missing marks");
        var allowed = new java.util.HashSet<String>();
        String date = capture.lesson().getString("fecha");
        for (int i = 0; i < capture.roster().length(); i++) {
            JSONObject student = capture.roster().getJSONObject(i);
            if (!student.getBoolean("editable")) continue;
            var ranges = student.getJSONArray("vigencias");
            for (int j = 0; j < ranges.length(); j++) {
                JSONObject range = ranges.getJSONObject(j);
                if (!range.isNull("desde") && range.getString("desde").compareTo(date) <= 0
                    && (range.isNull("hasta") || date.compareTo(range.getString("hasta")) < 0)) {
                    allowed.add(student.getString("id"));
                    break;
                }
            }
        }
        JSONObject canonical = new JSONObject();
        var ids = new java.util.TreeSet<String>();
        sent.keys().forEachRemaining(ids::add);
        for (String id : ids) {
            JSONObject mark = sent.getJSONObject(id);
            String state = mark.getString("estado");
            Object note = mark.get("observacion");
            if (!allowed.contains(id) || !java.util.Set.of("P","FI","AT","FJ").contains(state)
                    || !(note instanceof String) || ((String) note).indexOf(0) >= 0) {
                throw new IllegalArgumentException("Invalid mark");
            }
            canonical.put(id, new JSONObject().put("estado", state).put("observacion", note));
        }
        return canonical;
    }

    @PluginMethod public void syncStatus(PluginCall call) {
        withConnection(call, active -> {
            JSObject response = new JSObject().put("pending", active.database().attendancePendingCount())
                .put("gate", networkAvailable() ? syncGate : "offline")
                .put("resolutions", active.database().attendanceResolutions(active.permit().assignments()));
            if (call.getString("block") != null) {
                Capture item = capture(call, active);
                response.put("state", active.database().captureState(item.key()));
                response.put("confirmed", confirmedMarks(active, item));
            }
            call.resolve(response);
        });
    }

    @PluginMethod public void retryAttendance(PluginCall call) {
        withConnection(call, active -> {
            Capture item = capture(call, active);
            trySync(active, item.key());
            call.resolve();
        });
    }

    private JSONObject confirmedMarks(Connection active, Capture item) throws JSONException {
        JSONObject result = active.database().confirmedCapture(item.key());
        if (result == null) return new JSONObject();
        JSONObject receipt = result.getJSONObject("receipt");
        if (item.lesson().optInt("revision", 0) >= receipt.getInt("revision")) return new JSONObject();
        return result.getJSONObject("capture").getJSONObject("marks");
    }

    private boolean networkAvailable() {
        ConnectivityManager manager = getContext().getSystemService(ConnectivityManager.class);
        if (manager == null) return false;
        NetworkCapabilities capabilities = manager.getNetworkCapabilities(manager.getActiveNetwork());
        return capabilities != null && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private boolean canSend(Connection active) {
        FutureTask<Boolean> access = new FutureTask<>(() -> connection == active && valid(active) && networkAvailable());
        handler.post(access);
        try { return access.get(2, TimeUnit.SECONDS); }
        catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return false;
        } catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException failure) {
            return false;
        } finally { access.cancel(false); }
    }

    private void trySync(Connection active, String occurrence) throws JSONException {
        if (syncInFlight || academicRefreshing || gradeRefreshing || !networkAvailable()) return;
        PilotAuthPlugin auth = authentication();
        long now = auth.trustedNowMs();
        if (now < 0) return;
        AttendanceStore.Operation item = active.database().claim(now, active.permit().assignments(), occurrence);
        if (item == null) return;
        syncInFlight = true;
        syncGate = "idle";
        academicWorker.execute(() -> {
            PilotAuthSession.SyncResponse response;
            try {
                response = auth.transmitAttendance(active.permit(), item.id(), item.body(), item.fingerprint(), item.reconcile(), () -> canSend(active));
            } catch (IOException | JSONException | RuntimeException failure) {
                response = new PilotAuthSession.SyncResponse("retry", null, 0);
            }
            PilotAuthSession.SyncResponse result = response;
            handler.post(() -> {
                syncInFlight = false;
                if (connection != active || !valid(active)) return;
                try {
                    finishSync(active, item, result, now);
                } catch (JSONException | RuntimeException failure) {
                    unlock.lock();
                }
            });
        });
    }

    private void finishSync(Connection active, AttendanceStore.Operation item,
                            PilotAuthSession.SyncResponse result, long started) throws JSONException {
        String state = result.state();
        if ("confirmed".equals(state) && !validReceipt(item, result.receipt())) state = "retry";
        syncGate = "authentication".equals(state) ? state : "idle";
        if ("authentication".equals(state) || "blocked".equals(state)) state = "retry";
        long delay = Math.min(30 * 60_000L, 4_000L << Math.min(10, item.attempts() - 1));
        long retry = Math.max(delay + ThreadLocalRandom.current().nextLong(delay / 2),
            Math.min(AttendanceStore.AUTO_RETRY_MS, result.retryAfterMs()));
        long now = Math.max(started, authentication().trustedNowMs());
        JSONObject answer = result.receipt();
        boolean sealed = answer != null && answer.optBoolean("sealed")
            && item.id().equals(answer.optString("operation")) && item.fingerprint().equals(answer.optString("fingerprint"));
        if (item.reconcile() && sealed && java.util.Set.of("conflict","rejected","review").contains(state)) state = "review";
        active.database().finish(item, state, now + retry, "confirmed".equals(state) || sealed ? answer : null);
    }

    static boolean validReceipt(AttendanceStore.Operation item, JSONObject receipt) throws JSONException {
        JSONObject capture = new JSONObject(item.body());
        return receipt != null && (!"grades".equals(capture.optString("kind")) || receipt.optBoolean("sealed"))
            && item.id().equals(receipt.optString("operation"))
            && item.fingerprint().equals(receipt.optString("fingerprint"))
            && capture.getString("session").equals(receipt.optString("session"))
            && receipt.opt("revision") instanceof Number
            && receipt.optLong("revision", -1) == capture.getLong("revision") + 1
            && receipt.optString("appliedAt").matches(
                "[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:[.][0-9]{1,6})?(?:Z|[+-][0-9]{2}:[0-9]{2})");
    }

    private record GradeKey(String assignment, String term, String mode) {
        String cache() { return assignment + "/" + (term == null ? "" : term); }
        String occurrence() { return "grade/" + cache() + "/" + mode; }
    }

    private GradeKey gradeKey(PluginCall call, Connection active) {
        String assignment = call.getString("assignment");
        String term = call.getString("term");
        String mode = call.getString("mode");
        if (assignment == null || !active.permit().assignments().contains(assignment)
            || (term != null && !term.matches("[A-Za-z0-9_-]{1,96}"))
            || (mode != null && !java.util.Set.of("direct","matrix","development").contains(mode))) {
            throw new IllegalArgumentException("Gradebook scope");
        }
        return new GradeKey(assignment,term,mode);
    }

    private JSONObject gradeEntry(Connection active, GradeKey key) throws JSONException {
        JSONObject entry = active.database().gradeSnapshot(key.cache());
        return gradeEntryCurrent(entry, active.permit().jti(), bootCount(), android.os.SystemClock.elapsedRealtime())
            ? entry : null;
    }

    static boolean gradeEntryCurrent(JSONObject entry, String permit, int boot, long now) {
        if (entry == null || boot < 0 || entry.optInt("boot", -1) != boot || !permit.equals(entry.optString("permit"))) {
            return false;
        }
        long saved = entry.optLong("saved", -1);
        return saved >= 0 && saved <= now && now - saved < ACADEMIC_CACHE_MS;
    }

    @PluginMethod public void gradeWorkspace(PluginCall call) {
        withConnection(call, active -> {
            JSArray assignments = new JSArray();
            for (String id : new java.util.TreeSet<>(active.permit().assignments())) {
                JSONObject entry = gradeEntry(active, new GradeKey(id, null, null));
                JSONObject catalog = entry == null ? null : entry.getJSONObject("context");
                JSONObject item = new JSONObject().put("id", id);
                if (catalog != null) {
                    item.put("label", catalog.getString("subjectName") + " · " + catalog.getString("courseName")
                        + " " + catalog.getString("parallelName"));
                }
                assignments.put(item);
            }
            JSONObject selection = active.database().gradeSelection();
            boolean allowed = selection != null && active.permit().assignments().contains(selection.optString("assignment"));
            call.resolve(new JSObject().put("assignments", assignments).put("selection", allowed ? selection : JSONObject.NULL));
        });
    }

    @PluginMethod public void rememberGradeSelection(PluginCall call) {
        withConnection(call, active -> {
            GradeKey key = gradeKey(call, active);
            JSONObject context = gradeCaptureContext(call, active, key);
            String student = call.getString("student");
            if (student != null) {
                boolean allowed = false;
                var students = context.getJSONArray("students");
                for (int i = 0; i < students.length(); i++) {
                    if (student.equals(students.getJSONObject(i).getString("id"))) { allowed = true; break; }
                }
                if (!allowed) throw new IllegalArgumentException("Student outside gradebook");
            }
            active.database().rememberGradeSelection(new JSONObject().put("assignment", key.assignment())
                .put("term", key.term()).put("mode", key.mode()).put("student", student));
            call.resolve();
        });
    }

    @PluginMethod public void readDocument(PluginCall call) {
        withConnection(call, active -> {
            String path = call.getString("path");
            String method = call.getString("method");
            String query = call.getString("query");
            if (path == null || !path.matches("(?:rpc/)?[a-z_]{1,48}") || query == null || query.length() > 24_000
                    || !("GET".equals(method) || "POST".equals(method))) {
                status(call,"denied");
                return;
            }
            if (documentReads >= 20 || !networkAvailable()) { status(call,"unavailable"); return; }
            JSONObject data = new JSONObject().put("path",path).put("method",method)
                .put("query",query).put("body",call.getObject("body"));
            if (data.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 32 * 1024) {
                status(call,"denied");
                return;
            }
            PilotAuthPlugin auth = authentication();
            documentReads += 1;
            documentWorker.execute(() -> {
                JSONObject result = null;
                try { result = auth.readDocument(active.permit(),data,() -> canSend(active)); }
                catch (IOException | JSONException | RuntimeException failure) { /* Return a generic status. */ }
                JSONObject response = result;
                handler.post(() -> {
                    documentReads -= 1;
                    if (connection != active || !valid(active) || response == null) {
                        status(call,"unavailable");
                        return;
                    }
                    try { call.resolve(JSObject.fromJSONObject(response)); }
                    catch (JSONException invalid) { status(call,"unavailable"); }
                });
            });
        });
    }

    @PluginMethod public void readGrades(PluginCall call) {
        withConnection(call, active -> {
            GradeKey key = gradeKey(call, active);
            JSONObject cached = gradeEntry(active,key);
            if (!Boolean.TRUE.equals(call.getBoolean("refresh"))) {
                gradeView(call,cached,false);
                return;
            }
            if (!networkAvailable() || gradeRefreshing) {
                if (cached != null) gradeView(call,cached,false);
                else status(call,gradeRefreshing ? "busy" : "unavailable");
                return;
            }
            gradeRefreshing = true;
            PilotAuthPlugin auth = authentication();
            int boot = bootCount();
            academicWorker.execute(() -> {
                JSONObject result = null;
                try { result = auth.readGrades(active.permit(),key.assignment(),key.term()); }
                catch (IOException | JSONException | RuntimeException ignored) { /* encrypted cache stays available */ }
                JSONObject response = result;
                handler.post(() -> {
                    gradeRefreshing = false;
                    if (connection != active || !valid(active)) { status(call,"locked"); return; }
                    try {
                        if (response == null || boot < 0 || bootCount() != boot) {
                            JSONObject fallback = gradeEntry(active,key);
                            if (fallback == null) status(call,"unavailable");
                            else gradeView(call,fallback,false);
                            return;
                        }
                        JSONObject entry = new JSONObject().put("boot",boot).put("permit",active.permit().jti())
                            .put("saved",android.os.SystemClock.elapsedRealtime()).put("context",response);
                        active.database().replaceGradeSnapshot(key.cache(),entry);
                        gradeView(call,entry,true);
                    } catch (JSONException | RuntimeException invalid) { reject(call); }
                });
            });
        });
    }

    private void gradeView(PluginCall call, JSONObject entry, boolean refreshed) throws JSONException {
        if (entry == null) { status(call,"missing"); return; }
        call.resolve(new JSObject().put("status","ready").put("refreshed",refreshed).put("snapshot",entry.getLong("saved"))
            .put("remainingMs",entry.getLong("saved") + ACADEMIC_CACHE_MS - android.os.SystemClock.elapsedRealtime())
            .put("context",entry.getJSONObject("context")));
    }

    @PluginMethod public void gradeCapture(PluginCall call) {
        withConnection(call, active -> {
            GradeKey key = gradeKey(call,active);
            JSONObject context = gradeCaptureContext(call,active,key);
            JSONObject draft = active.database().academicDraft(key.occurrence());
            JSONObject review = active.database().resolution(key.occurrence());
            String state = active.database().captureState(key.occurrence());
            if (draft != null && java.util.Set.of("none","resolved","confirmed").contains(state)) state = "draft";
            JSONObject confirmed = active.database().confirmedCapture(key.occurrence());
            call.resolve(new JSObject().put("status",state)
                .put("receipt",confirmed == null ? JSONObject.NULL : confirmed.getJSONObject("receipt").getString("operation"))
                .put("draft",draft == null ? JSONObject.NULL : draft)
                .put("review",review == null ? JSONObject.NULL : review)
                .put("base",gradeBase(context,key)));
        });
    }

    private JSONObject gradeCaptureContext(PluginCall call, Connection active, GradeKey key) throws JSONException {
        JSONObject entry = gradeEntry(active,key);
        Object stamp = call.getData().opt("snapshot");
        if (key.term() == null || key.mode() == null || entry == null || !(stamp instanceof Integer || stamp instanceof Long)
            || ((Number) stamp).longValue()!=entry.getLong("saved")) throw new IllegalArgumentException("Grade context expired");
        return entry.getJSONObject("context");
    }

    private JSONObject gradeBase(JSONObject context, GradeKey key) throws JSONException {
        JSONObject matrix = context.getJSONObject("matrix");
        if ("direct".equals(key.mode())) return new JSONObject().put("direct",context.getJSONObject("ratings"));
        return new JSONObject().put("notes",matrix.getJSONObject("notas")).put("improvements",matrix.getJSONObject("mejoras"))
            .put("projects",matrix.getJSONObject("proyecto_individual"));
    }

    @PluginMethod public void saveGrades(PluginCall call) {
        withConnection(call, active -> {
            GradeKey key = gradeKey(call,active);
            JSONObject context = gradeCaptureContext(call,active,key);
            if (!context.getBoolean("editable") || ("direct".equals(key.mode()) ? context.isNull("direct")
                : !context.getBoolean("matrixAuthorized"))) { status(call,"unavailable"); return; }
            JSONObject marks = call.getObject("marks");
            if (marks == null || marks.length() == 0 || marks.toString().length() > 128*1024) {
                status(call,"empty"); return;
            }
            boolean enqueue = Boolean.TRUE.equals(call.getBoolean("enqueue"));
            String replaces = call.getString("replaces");
            int revision = "direct".equals(key.mode()) ? 0 : context.getJSONObject("matrix").getInt("revision");
            JSONObject base = gradeBase(context,key);
            JSONObject previous = active.database().academicDraft(key.occurrence());
            var requestedColumns = call.getArray("columns");
            org.json.JSONArray columns = requestedColumns == null ? new org.json.JSONArray() : requestedColumns;
            if (previous != null && replaces == null) {
                // A cache refresh changes the official copy, never the baseline of a saved draft.
                revision = previous.getInt("revision");
                base = previous.getJSONObject("base");
                if (revision == 0 && !"direct".equals(key.mode()) && context.getJSONObject("matrix").getInt("revision") != 0) {
                    columns = previous.getJSONArray("columns");
                }
            }
            if ("direct".equals(key.mode())) {
                JSONObject ratings = base.getJSONObject("direct");
                JSONObject edits = marks.getJSONObject("direct");
                for (var ids = edits.keys(); ids.hasNext();) {
                    String id = ids.next();
                    JSONObject rating = ratings.optJSONObject(id);
                    int expected = rating == null ? 0 : rating.getInt("revision");
                    JSONObject prior = previous == null || replaces != null ? null
                        : previous.getJSONObject("marks").getJSONObject("direct").optJSONObject(id);
                    edits.getJSONObject(id).put("revision", prior == null ? expected : Math.min(expected, prior.getInt("revision")));
                }
            }
            JSONObject draft = new JSONObject().put("base",base).put("revision",revision).put("marks",marks).put("columns",columns);
            String body = enqueue ? new JSONObject().put("version",1).put("kind","grades")
                .put("account",active.permit().user()).put("institution",active.permit().institution())
                .put("asignacion_id",key.assignment()).put("term",key.term()).put("mode",key.mode())
                .put("session",key.occurrence()).put("revision",revision).put("marks",marks)
                .put("columns",columns).toString() : null;
            if (body != null && body.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>240*1024) {
                status(call,"captureTooLarge"); return;
            }
            long now = authentication().trustedNowMs();
            if (now<0) { status(call,"locked"); return; }
            status(call,active.database().saveCapture(key.occurrence(),draft,body,now,base,replaces,false));
            if (enqueue) trySync(active,null);
        });
    }

    @PluginMethod public void resolveGrades(PluginCall call) {
        withConnection(call, active -> {
            GradeKey key = gradeKey(call,active);
            gradeCaptureContext(call,active,key);
            String operation = call.getString("operation");
            if (operation == null) throw new IllegalArgumentException("Missing operation");
            if (Boolean.TRUE.equals(call.getBoolean("accept"))) {
                status(call,active.database().saveCapture(key.occurrence(),new JSONObject(),null,0,null,operation,true));
                return;
            }
            active.database().requestReconciliation(key.occurrence(),operation);
            trySync(active,key.occurrence());
            status(call,"checked");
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

    @PluginMethod public void nativeDocumentOutput(PluginCall call) {
        withConnection(call, active -> {
            if (documentTransfer == null) documentTransfer = new PilotDocumentTransfer(getActivity());
            documentTransfer.output(call, () -> connection == active && valid(active),
                () -> active.permit().equals(authentication().storageAccess()),
                (pending, intent) -> startActivityForResult(pending, intent, "documentDestination"));
        });
    }

    @ActivityCallback private void documentDestination(PluginCall call, ActivityResult result) {
        if (documentTransfer != null) documentTransfer.picked(call, result);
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
        if (!valid(connection)) {
            if (connection != null) unlock.lock();
            return;
        }
        try {
            trySync(connection, null);
            handler.postDelayed(verify, 1000);
        } catch (JSONException | RuntimeException failure) {
            unlock.lock();
        }
    }

    private void closeActive() {
        handler.removeCallbacks(verify);
        Connection previous = connection;
        connection = null;
        syncGate = "idle";
        if (documentTransfer != null) documentTransfer.relock();
        if (previous != null) {
            try { previous.database().close(); }
            catch (RuntimeException ignored) { /* The key buffer is cleared by AttendanceStore.close(). */ }
            notifyListeners("storageClosed", new JSObject().put("connection", previous.id()));
        }
    }

    @Override protected void handleOnDestroy() {
        academicWorker.shutdownNow();
        documentWorker.shutdownNow();
        getActivity().runOnUiThread(() -> {
            handler.removeCallbacks(cancelPending);
            if (documentTransfer != null) {
                documentTransfer.close();
                documentTransfer = null;
            }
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
