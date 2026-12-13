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
    static final int SCHEMA_VERSION = 4;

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

    record Operation(String id, String occurrence, String body, String fingerprint, int attempts) {}

    JSONObject academicDraft(String occurrence) throws JSONException {
        try (Cursor cursor = database.rawQuery("SELECT body FROM academic_drafts WHERE id=?", new String[]{occurrence})) {
            return cursor.moveToFirst() ? new JSONObject(cursor.getString(0)) : null;
        }
    }

    String captureState(String occurrence) {
        try (Cursor cursor = database.rawQuery("SELECT state FROM attendance_outbox WHERE occurrence=? "
                + "ORDER BY state='confirmed', rowid DESC LIMIT 1", new String[]{occurrence})) {
            return cursor.moveToFirst() ? cursor.getString(0) : "none";
        }
    }

    int pendingCount() {
        try (Cursor cursor = database.rawQuery("SELECT count(*) FROM attendance_outbox WHERE state<>'confirmed'", null)) {
            return cursor.moveToFirst() ? cursor.getInt(0) : 0;
        }
    }

    String saveCapture(String occurrence, JSONObject draft, String body, long created) {
        database.beginTransaction();
        try {
            ContentValues row = new ContentValues();
            row.put("id", occurrence);
            row.put("body", draft.toString());
            if (database.insertWithOnConflict("academic_drafts", null, row, SQLiteDatabase.CONFLICT_REPLACE) < 0) {
                throw new IllegalStateException("Draft not saved");
            }
            String result = "draft";
            if (body != null) {
                try (Cursor cursor = database.rawQuery(
                        "SELECT fingerprint,state FROM attendance_outbox WHERE occurrence=? ORDER BY state='confirmed', rowid DESC LIMIT 1",
                        new String[]{occurrence})) {
                    String hash = fingerprint(body);
                    boolean found = cursor.moveToFirst();
                    if (found && (cursor.getString(0).equals(hash) || !"confirmed".equals(cursor.getString(1)))) {
                        result = cursor.getString(0).equals(hash) ? cursor.getString(1) : "draftWithPending";
                    } else {
                        ContentValues item = new ContentValues();
                        item.put("id", java.util.UUID.randomUUID().toString());
                        item.put("occurrence", occurrence);
                        item.put("body", body);
                        item.put("fingerprint", hash);
                        item.put("created", created);
                        item.put("state", "queued");
                        database.insertOrThrow("attendance_outbox", null, item);
                        result = "queued";
                    }
                }
            }
            database.setTransactionSuccessful();
            return result;
        } finally {
            database.endTransaction();
        }
    }

    void recoverOutbox() {
        database.execSQL("UPDATE attendance_outbox SET state='retry' WHERE state='sending'");
    }

    Operation claim(long now, java.util.Set<String> assignments, String occurrence) throws JSONException {
        database.beginTransaction();
        try (Cursor cursor = database.rawQuery(
                "SELECT id,occurrence,body,fingerprint,attempts,created,next_attempt FROM attendance_outbox "
                + "WHERE state IN ('queued','retry') ORDER BY created,rowid", null)) {
            while (cursor.moveToNext()) {
                if (now < cursor.getLong(6)) continue;
                if (occurrence != null ? !occurrence.equals(cursor.getString(1))
                    : now < cursor.getLong(5) || now - cursor.getLong(5) >= AUTO_RETRY_MS) continue;
                String body = cursor.getString(2);
                if (!assignments.contains(new JSONObject(body).getString("asignacion_id"))) continue;
                var item = new Operation(cursor.getString(0), cursor.getString(1), body, cursor.getString(3), cursor.getInt(4) + 1);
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
            database.setTransactionSuccessful();
        } finally {
            database.endTransaction();
        }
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
