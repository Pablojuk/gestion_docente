package ec.gestiondocente.piloto;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;

import net.zetetic.database.Logger;
import net.zetetic.database.NoopTarget;
import net.zetetic.database.sqlcipher.SQLiteConnection;
import net.zetetic.database.sqlcipher.SQLiteDatabase;
import net.zetetic.database.sqlcipher.SQLiteDatabaseHook;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.Arrays;

final class AttendanceStore implements AutoCloseable {
    static final int LEGACY_SCHEMA_VERSION = 2;
    static final int SCHEMA_VERSION = 7;

    enum Kind {
        SESSION("sessions"), DRAFT("drafts");

        final String table;
        Kind(String table) { this.table = table; }
    }

    static {
        System.loadLibrary("sqlcipher");
        Logger.setTarget(new NoopTarget());
    }

    private final SQLiteDatabase database;
    private final byte[] password;

    private AttendanceStore(SQLiteDatabase database, byte[] password) {
        this.database = database;
        this.password = password;
    }

    static File fileFor(Context context, String institution, String user) {
        if (!"demo-school-a".equals(institution) && !"demo-school-b".equals(institution)) {
            throw new IllegalArgumentException("Invalid pilot institution");
        }
        if (!"demo-user-a".equals(user) && !"demo-user-b".equals(user)) {
            throw new IllegalArgumentException("Invalid pilot user");
        }
        return new File(context.getNoBackupFilesDir(), "m21-" + institution + "-" + user + ".db");
    }

    static AttendanceStore open(Context context, String institution, String user, int version)
        throws IOException, GeneralSecurityException {
        if (version < 1 || version > SCHEMA_VERSION) throw new IllegalArgumentException("Invalid schema");
        File file = fileFor(context, institution, user);
        return open(file, DatabaseKeys.loadOrCreate(file), version);
    }

    // Takes ownership of the supplied key, including when opening fails.
    static AttendanceStore open(File file, byte[] password, int version) {
        SQLiteDatabase database = null;
        try {
            database = openDatabase(file, password);
            migrate(database, version);
            return new AttendanceStore(database, password);
        } catch (RuntimeException | Error failure) {
            try {
                if (database != null) database.close();
            } finally {
                Arrays.fill(password, (byte) 0);
            }
            throw failure;
        }
    }

    static SQLiteDatabase openDatabase(File file, byte[] password) {
        return SQLiteDatabase.openDatabase(file.getPath(), password, null, SQLiteDatabase.CREATE_IF_NECESSARY,
            (db, cause) -> { throw cause; }, new SQLiteDatabaseHook() {
                @Override public void preKey(SQLiteConnection connection) {
                    connection.executeForString("PRAGMA cipher_log_level = 'NONE'", null, null);
                }
                @Override public void postKey(SQLiteConnection connection) {}
            });
    }

    private static void migrate(SQLiteDatabase database, int version) {
        database.beginTransaction();
        try {
            int current = database.getVersion();
            if (current > version) throw new IllegalStateException("Database schema is newer");
            if (current < 1) database.execSQL("CREATE TABLE drafts (id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL)");
            if (current < 2 && version >= 2) {
                database.execSQL("CREATE TABLE sessions (id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL)");
            }
            if (current < 3 && version >= 3) {
                database.execSQL("CREATE TABLE academic_snapshot (id INTEGER PRIMARY KEY CHECK (id=1), body TEXT NOT NULL)");
            }
            if (current < 4 && version >= 4) {
                database.execSQL("CREATE TABLE academic_drafts (id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL)");
                database.execSQL("CREATE TABLE attendance_outbox (id TEXT PRIMARY KEY NOT NULL, occurrence TEXT NOT NULL, "
                    + "body TEXT NOT NULL, fingerprint TEXT NOT NULL, created INTEGER NOT NULL, state TEXT NOT NULL, "
                    + "attempts INTEGER NOT NULL DEFAULT 0, next_attempt INTEGER NOT NULL DEFAULT 0, receipt TEXT)");
                database.execSQL("CREATE UNIQUE INDEX outbox_active ON attendance_outbox(occurrence) WHERE state <> 'confirmed'");
            }
            if (current < 5 && version >= 5) {
                database.execSQL("ALTER TABLE attendance_outbox ADD COLUMN original TEXT");
                database.execSQL("ALTER TABLE attendance_outbox ADD COLUMN reconcile INTEGER NOT NULL DEFAULT 0");
                database.execSQL("DROP INDEX outbox_active");
                database.execSQL("CREATE UNIQUE INDEX outbox_active ON attendance_outbox(occurrence) WHERE state "
                    + "NOT IN ('confirmed','resolved','superseded')");
            }
            if (current < 6 && version >= 6) {
                database.execSQL("CREATE TABLE grade_snapshots (id TEXT PRIMARY KEY NOT NULL, saved INTEGER NOT NULL, body TEXT NOT NULL)");
            }
            if (current < 7 && version >= 7) {
                database.execSQL("CREATE TABLE grade_selection (id INTEGER PRIMARY KEY CHECK (id=1), body TEXT NOT NULL)");
            }
            if (current != version) database.setVersion(version);
            database.setTransactionSuccessful();
        } finally {
            database.endTransaction();
        }
    }

    int version() { return database.getVersion(); }

    void verifyIntegrity() {
        try (Cursor result = database.rawQuery("PRAGMA quick_check", null)) {
            if (!result.moveToFirst() || !"ok".equals(result.getString(0)) || result.moveToNext()) {
                throw new IllegalStateException("Cannot verify protected database");
            }
        }
    }

    void seedSession(String id, JSONObject value) {
        write(Kind.SESSION, id, value, SQLiteDatabase.CONFLICT_IGNORE);
    }

    void put(Kind kind, String id, JSONObject value) {
        write(kind, id, value, SQLiteDatabase.CONFLICT_REPLACE);
    }

    private void write(Kind kind, String id, JSONObject value, int conflict) {
        validateId(id);
        String body = value.toString();
        if (body.length() > 64 * 1024) throw new IllegalArgumentException("Pilot record too large");
        ContentValues row = new ContentValues();
        row.put("id", id);
        row.put("body", body);
        if (database.insertWithOnConflict(kind.table, null, row, conflict) == -1
                && (conflict != SQLiteDatabase.CONFLICT_IGNORE || !contains(kind, id))) {
            throw new IllegalStateException("Pilot record write failed");
        }
    }

    boolean contains(Kind kind, String id) {
        validateId(id);
        try (Cursor cursor = database.query(kind.table, new String[] { "id" }, "id = ?",
            new String[] { id }, null, null, null)) {
            return cursor.moveToFirst();
        }
    }

    JSONObject read(Kind kind, String id) throws JSONException {
        validateId(id);
        try (Cursor cursor = database.query(kind.table, new String[] { "body" }, "id = ?",
            new String[] { id }, null, null, null)) {
            return cursor.moveToFirst() ? new JSONObject(cursor.getString(0)) : null;
        }
    }

    void replaceAcademicSnapshot(JSONObject snapshot) {
        String body = snapshot.toString();
        if (body.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 300 * 1024) {
            throw new IllegalArgumentException("Academic context too large");
        }
        ContentValues row = new ContentValues();
        row.put("id", 1);
        row.put("body", body);
        if (database.insertWithOnConflict("academic_snapshot", null, row, SQLiteDatabase.CONFLICT_REPLACE) == -1) {
            throw new IllegalStateException("Cannot save academic context");
        }
    }

    JSONObject academicSnapshot() throws JSONException {
        try (Cursor cursor = database.query("academic_snapshot", new String[] {"body"}, "id = 1",
                null, null, null, null)) {
            return cursor.moveToFirst() ? new JSONObject(cursor.getString(0)) : null;
        }
    }

    static String fingerprint(String body) {
        try {
            byte[] hash = java.security.MessageDigest.getInstance("SHA-256")
                .digest(body.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder encoded = new StringBuilder(64);
            for (byte b : hash) encoded.append(String.format(java.util.Locale.ROOT, "%02x", b & 255));
            return encoded.toString();
        } catch (java.security.NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    static final long AUTO_RETRY_MS = 7 * 24 * 60 * 60 * 1000L;

    record Operation(String id, String occurrence, String body, String fingerprint, int attempts, boolean reconcile) {}
    private static final String ACTIVE = "state NOT IN ('confirmed','resolved','superseded')";

    JSONObject academicDraft(String occurrence) throws JSONException {
        try (Cursor cursor = database.rawQuery("SELECT body FROM academic_drafts WHERE id=?", new String[]{occurrence})) {
            return cursor.moveToFirst() ? new JSONObject(cursor.getString(0)) : null;
        }
    }

    String captureState(String occurrence) {
        String latest = occurrence.startsWith("grade/")
            ? "state<>'superseded' ORDER BY rowid DESC"
            : "state NOT IN ('resolved','superseded') ORDER BY state='confirmed', rowid DESC";
        try (Cursor cursor = database.rawQuery("SELECT state FROM attendance_outbox WHERE occurrence=? AND "
                + latest + " LIMIT 1", new String[]{occurrence})) {
            return cursor.moveToFirst() ? cursor.getString(0) : "none";
        }
    }

    int pendingCount() {
        try (Cursor cursor = database.rawQuery("SELECT count(*) FROM attendance_outbox WHERE " + ACTIVE, null)) {
            return cursor.moveToFirst() ? cursor.getInt(0) : 0;
        }
    }

    int attendancePendingCount() {
        try (Cursor cursor = database.rawQuery("SELECT count(*) FROM attendance_outbox WHERE " + ACTIVE
                + " AND occurrence NOT LIKE 'grade/%'", null)) {
            return cursor.moveToFirst() ? cursor.getInt(0) : 0;
        }
    }

    org.json.JSONArray attendanceResolutions(java.util.Set<String> assignments) throws JSONException {
        var entries = new org.json.JSONArray();
        try (Cursor cursor = database.rawQuery("SELECT body,state FROM attendance_outbox WHERE occurrence NOT LIKE 'grade/%' "
                + "AND state IN ('conflict','rejected','expired','review') ORDER BY created DESC LIMIT 200", null)) {
            while (cursor.moveToNext()) {
                JSONObject body = new JSONObject(cursor.getString(0));
                if (assignments.contains(body.getString("asignacion_id"))) {
                    entries.put(new JSONObject().put("block",body.getString("bloque_id")).put("date",body.getString("fecha"))
                        .put("state",cursor.getString(1)));
                }
            }
        }
        return entries;
    }

    String saveCapture(String occurrence, JSONObject draft, String body, long created) {
        return saveCapture(occurrence, draft, body, created, null, null, false);
    }

    String saveCapture(String occurrence, JSONObject draft, String body, long created, JSONObject original,
                       String replaces, boolean keepOfficial) {
        database.beginTransaction();
        try {
            boolean grade = occurrence.startsWith("grade/");
            boolean preserveDraft = false;
            if (grade) draft.put("operation", JSONObject.NULL);
            if (replaces != null) {
                JSONObject previous = academicDraft(occurrence);
                JSONObject replaced = resolution(occurrence);
                ContentValues archived = new ContentValues();
                archived.put("state", body == null ? "resolved" : "superseded");
                if (database.update("attendance_outbox", archived,
                        "id=? AND occurrence=? AND state='review' AND receipt IS NOT NULL",
                        new String[]{replaces, occurrence}) != 1) throw new IllegalStateException("Resolution changed");
                boolean matches = (grade || keepOfficial) && previous != null && replaced != null && (grade
                    ? matchesGradeDraft(previous, replaces, replaced.getJSONObject("proposal"), replaced.getInt("revision"))
                    : previous.getJSONObject("marks").toString().equals(replaced.getJSONObject("proposal").toString()));
                preserveDraft = grade && previous != null && !matches;
                if (keepOfficial) {
                    if (matches) {
                        database.delete("academic_drafts", "id=?", new String[]{occurrence});
                    }
                    database.setTransactionSuccessful();
                    return "resolved";
                }
            }
            String result = "draft";
            if (body != null) {
                try (Cursor cursor = database.rawQuery(
                        "SELECT fingerprint,state,id FROM attendance_outbox WHERE occurrence=? AND state NOT IN ('resolved','superseded') "
                        + "ORDER BY state='confirmed', rowid DESC LIMIT 1",
                        new String[]{occurrence})) {
                    String hash = fingerprint(body);
                    boolean found = cursor.moveToFirst();
                    if (found && (cursor.getString(0).equals(hash) || !"confirmed".equals(cursor.getString(1)))) {
                        result = cursor.getString(0).equals(hash) ? cursor.getString(1) : "draftWithPending";
                        if (grade && cursor.getString(0).equals(hash)) {
                            draft.put("operation", cursor.getString(2));
                        }
                        if (grade && "confirmed".equals(result)) preserveDraft = true;
                    } else {
                        ContentValues item = new ContentValues();
                        String operation = java.util.UUID.randomUUID().toString();
                        item.put("id", operation);
                        if (grade) draft.put("operation", operation);
                        item.put("occurrence", occurrence);
                        item.put("body", body);
                        item.put("fingerprint", hash);
                        item.put("created", created);
                        item.put("state", "queued");
                        if (original != null) item.put("original", original.toString());
                        database.insertOrThrow("attendance_outbox", null, item);
                        result = "queued";
                    }
                }
            }
            if (!preserveDraft) {
                ContentValues row = new ContentValues();
                row.put("id", occurrence);
                row.put("body", draft.toString());
                if (database.insertWithOnConflict("academic_drafts", null, row, SQLiteDatabase.CONFLICT_REPLACE) < 0) {
                    throw new IllegalStateException("Draft not saved");
                }
            }
            database.setTransactionSuccessful();
            return result;
        } catch (JSONException invalid) {
            throw new IllegalStateException("Invalid stored draft", invalid);
        } finally {
            database.endTransaction();
        }
    }

    JSONObject gradeSelection() throws JSONException {
        try (Cursor cursor = database.rawQuery("SELECT body FROM grade_selection WHERE id=1", null)) {
            return cursor.moveToFirst() ? new JSONObject(cursor.getString(0)) : null;
        }
    }

    void rememberGradeSelection(JSONObject selection) {
        database.execSQL("INSERT OR REPLACE INTO grade_selection (id, body) VALUES (1, ?)",
            new Object[]{selection.toString()});
    }

    JSONObject gradeSnapshot(String key) throws JSONException {
        try (Cursor cursor = database.rawQuery("SELECT body FROM grade_snapshots WHERE id=?", new String[]{key})) {
            return cursor.moveToFirst() ? new JSONObject(cursor.getString(0)) : null;
        }
    }

    void replaceGradeSnapshot(String key, JSONObject entry) throws JSONException {
        ContentValues values = new ContentValues();
        values.put("id", key);
        values.put("saved",entry.getLong("saved"));
        values.put("body",entry.toString());
        database.beginTransaction();
        try {
            if (database.insertWithOnConflict("grade_snapshots",null,values,SQLiteDatabase.CONFLICT_REPLACE)<0) {
                throw new IllegalStateException("Could not cache gradebook");
            }
            database.execSQL("DELETE FROM grade_snapshots WHERE id IN "
                + "(SELECT id FROM grade_snapshots ORDER BY saved DESC,id LIMIT -1 OFFSET 32)");
            database.setTransactionSuccessful();
        } finally { database.endTransaction(); }
    }

    void recoverOutbox() {
        database.execSQL("UPDATE attendance_outbox SET state='retry' WHERE state='sending'");
    }

    Operation claim(long now, java.util.Set<String> assignments, String occurrence) throws JSONException {
        database.execSQL("UPDATE attendance_outbox SET state='expired' WHERE state IN ('queued','retry') "
            + "AND reconcile=0 AND created<=?", new Object[]{now - AUTO_RETRY_MS});
        database.beginTransaction();
        try (Cursor cursor = database.rawQuery(
                "SELECT id,occurrence,body,fingerprint,attempts,created,next_attempt,reconcile FROM attendance_outbox "
                + "WHERE state IN ('queued','retry') ORDER BY created,rowid", null)) {
            while (cursor.moveToNext()) {
                if (now < cursor.getLong(6)) continue;
                if (occurrence != null && !occurrence.equals(cursor.getString(1))) continue;
                if (cursor.getInt(7) == 0 && (now < cursor.getLong(5) || now - cursor.getLong(5) >= AUTO_RETRY_MS)) continue;
                String body = cursor.getString(2);
                if (!assignments.contains(new JSONObject(body).getString("asignacion_id"))) continue;
                var item = new Operation(cursor.getString(0), cursor.getString(1), body, cursor.getString(3), cursor.getInt(4) + 1, cursor.getInt(7) == 1);
                database.execSQL("UPDATE attendance_outbox SET state='sending',attempts=? WHERE id=?",
                    new Object[]{item.attempts(), item.id()});
                database.setTransactionSuccessful();
                return item;
            }
            database.setTransactionSuccessful();
            return null;
        } finally {
            database.endTransaction();
        }
    }

    JSONObject resolution(String occurrence) throws JSONException {
        try (Cursor cursor = database.rawQuery(
                "SELECT id,body,original,receipt,state FROM attendance_outbox WHERE occurrence=? AND " + ACTIVE,
                new String[]{occurrence})) {
            if (!cursor.moveToFirst()) return null;
            String state = cursor.getString(4);
            if (!java.util.Set.of("conflict","rejected","expired","review").contains(state)) return null;
            JSONObject receipt = cursor.isNull(3) ? null : new JSONObject(cursor.getString(3));
            JSONObject body = new JSONObject(cursor.getString(1));
            return new JSONObject().put("operation", cursor.getString(0)).put("state",state)
                .put("original",cursor.isNull(2) ? JSONObject.NULL : new JSONObject(cursor.getString(2)))
                .put("proposal",body.getJSONObject("marks")).put("revision",body.getInt("revision"))
                .put("reason",receipt == null ? "" : receipt.optString("reason"));
        }
    }

    void requestReconciliation(String occurrence, String id) {
        database.execSQL("UPDATE attendance_outbox SET state=CASE WHEN receipt IS NULL THEN 'queued' ELSE 'review' END, "
            + "reconcile=1,next_attempt=0 WHERE occurrence=? AND id=? AND state IN ('conflict','rejected','expired')",
            new Object[]{occurrence,id});
    }

    void finish(Operation item, String state, long nextAttempt, JSONObject receipt) {
        database.beginTransaction();
        try {
            ContentValues row = new ContentValues();
            row.put("state", state);
            row.put("next_attempt", nextAttempt);
            row.put("receipt", receipt == null ? null : receipt.toString());
            if (database.update("attendance_outbox", row, "id=? AND state='sending' AND attempts=?",
                    new String[]{item.id(), Integer.toString(item.attempts())}) != 1) {
                throw new IllegalStateException("Queue ownership changed");
            }
            if ("confirmed".equals(state) && item.occurrence().startsWith("grade/")) {
                JSONObject draft = academicDraft(item.occurrence());
                JSONObject body = new JSONObject(item.body());
                if (draft != null && matchesGradeDraft(draft, item.id(), body.getJSONObject("marks"), body.getInt("revision"))) {
                    database.delete("academic_drafts", "id=?", new String[]{item.occurrence()});
                }
            }
            database.setTransactionSuccessful();
        } catch (JSONException invalid) {
            throw new IllegalStateException("Invalid stored grade draft",invalid);
        } finally {
            database.endTransaction();
        }
    }

    private static boolean matchesGradeDraft(JSONObject draft, String operation, JSONObject marks, int revision)
            throws JSONException {
        if (draft.has("operation")) return operation.equals(draft.optString("operation"));
        return draft.getInt("revision") == revision && draft.getJSONObject("marks").toString().equals(marks.toString());
    }

    JSONObject confirmedCapture(String occurrence) throws JSONException {
        try (Cursor cursor = database.rawQuery("SELECT body,receipt FROM attendance_outbox WHERE occurrence=? "
                + "AND state='confirmed' ORDER BY rowid DESC LIMIT 1", new String[]{occurrence})) {
            if (!cursor.moveToFirst()) return null;
            return new JSONObject().put("capture", new JSONObject(cursor.getString(0)))
                .put("receipt", new JSONObject(cursor.getString(1)));
        }
    }

    private static void validateId(String id) {
        if (id == null || !id.matches("(?:sesion|demo-session)-[a-z0-9-]{1,40}")) {
            throw new IllegalArgumentException("Invalid pilot session");
        }
    }

    @Override public void close() {
        try {
            database.close();
        } finally {
            Arrays.fill(password, (byte) 0);
        }
    }
}
