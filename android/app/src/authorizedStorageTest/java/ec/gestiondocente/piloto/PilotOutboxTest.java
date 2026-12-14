package ec.gestiondocente.piloto;

import static org.junit.Assert.*;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.SecureRandom;
import java.util.Set;

@RunWith(AndroidJUnit4.class)
public final class PilotOutboxTest {
    @Test public void migrationPreservesRecordsAndInterruptedQueueReplaysExactly() throws Exception {
        var context = PilotAuthSessionTest.context();
        File file = File.createTempFile("attendance-outbox", ".db", context.getCacheDir());
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        String session = java.util.UUID.randomUUID().toString();
        var draft = new JSONObject().put("marks", "canario sintético cifrado");
        String body = new JSONObject().put("session", session).put("revision", 0)
            .put("asignacion_id", "fixture").put("marks", draft).toString();
        try {
            try (var original = AttendanceStore.open(file, key.clone(), 3)) {
                original.put(AttendanceStore.Kind.DRAFT, "demo-session-1", draft);
                original.replaceAcademicSnapshot(new JSONObject().put("probe", true));
            }
            AttendanceStore.Operation first;
            try (var migrated = AttendanceStore.open(file, key.clone(), AttendanceStore.SCHEMA_VERSION)) {
                assertTrue(migrated.academicSnapshot().getBoolean("probe"));
                assertEquals(draft.toString(), migrated.read(AttendanceStore.Kind.DRAFT, "demo-session-1").toString());
                assertEquals("draft", migrated.saveCapture("occurrence", draft, null, 500));
                assertEquals(0, migrated.pendingCount());
                assertEquals("queued", migrated.saveCapture("occurrence", draft, body, 500));
                assertEquals("queued", migrated.saveCapture("occurrence", draft, body, 500));
                assertEquals(1, migrated.pendingCount());
                assertNull(migrated.claim(501, Set.of("other"), null));
                first = migrated.claim(501, Set.of("fixture"), null);
                assertNotEquals(first.id(), session);
                assertNull(migrated.claim(501, Set.of("fixture"), null));
                assertEquals("draftWithPending", migrated.saveCapture("occurrence",
                    new JSONObject().put("new", true), body + " ", 502));
            }
            try (var recovered = AttendanceStore.open(file, key.clone(), AttendanceStore.SCHEMA_VERSION)) {
                recovered.recoverOutbox();
                var retry = recovered.claim(503, Set.of("fixture"), null);
                assertEquals(first.id(), retry.id());
                assertEquals(first.body(), retry.body());
                assertEquals(first.fingerprint(), retry.fingerprint());
                assertEquals(2, retry.attempts());
                var receipt = new JSONObject().put("operation", retry.id()).put("fingerprint", retry.fingerprint())
                    .put("session", session).put("revision", 1).put("appliedAt", "2026-12-13T10:30:00.123456+00:00");
                assertTrue(PilotAuthorizedStoragePlugin.validReceipt(retry, receipt));
                assertFalse(PilotAuthorizedStoragePlugin.validReceipt(retry, new JSONObject(receipt.toString()).put("revision", 2)));
                recovered.finish(retry, "confirmed", 0, receipt);
                assertEquals(0, recovered.pendingCount());
                assertEquals(receipt.toString(), recovered.confirmedCapture("occurrence").getJSONObject("receipt").toString());
                assertTrue(recovered.academicDraft("occurrence").getBoolean("new"));

                assertEquals("queued",recovered.saveCapture("past-class",draft,body,500));
                long afterExpiry=500+AttendanceStore.AUTO_RETRY_MS;
                assertNull(recovered.claim(afterExpiry,Set.of("fixture"),"past-class"));
                JSONObject expired=recovered.resolution("past-class");
                assertEquals("expired",expired.getString("state"));
                recovered.requestReconciliation("past-class",expired.getString("operation"));
                var check=recovered.claim(afterExpiry,Set.of("fixture"),"past-class");
                assertTrue(check.reconcile());
                assertEquals(expired.getString("operation"),check.id());
                recovered.finish(check,"review",0,new JSONObject().put("sealed",true));
                assertEquals("queued",recovered.saveCapture("past-class",draft,body,afterExpiry,
                    new JSONObject(),check.id(),false));
                var replacement=recovered.claim(afterExpiry,Set.of("fixture"),"past-class");
                assertNotEquals(check.id(),replacement.id());
                assertFalse(replacement.reconcile());
            }
            assertFalse(new String(Files.readAllBytes(file.toPath()), StandardCharsets.ISO_8859_1).contains("canario"));
        } finally {
            java.util.Arrays.fill(key, (byte) 0);
            net.zetetic.database.sqlcipher.SQLiteDatabase.deleteDatabase(file);
        }
    }

    @Test public void gradeConflictsAndAttendanceAdvanceIndependentlyAfterMigration() throws Exception {
        File file = File.createTempFile("m56-conflicts", ".db", PilotAuthSessionTest.context().getCacheDir());
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        String grade = "grade/grades/term/matrix";
        String attendance = "attendance/class/2026-12-13";
        JSONObject marks = new JSONObject("{\"notes\":{\"student\":{\"aporte-1\":910}}}");
        JSONObject base = new JSONObject("{\"notes\":{}}");
        JSONObject draft = new JSONObject().put("revision",4).put("marks",marks).put("base",base);
        String capture = new JSONObject().put("kind","grades").put("session",grade).put("revision",4)
            .put("asignacion_id","grades").put("marks",marks).toString();
        String roll = new JSONObject().put("session","roll").put("revision",3)
            .put("asignacion_id","attendance").put("marks",new JSONObject()).toString();
        JSONObject selection = new JSONObject().put("assignment","grades").put("term","term")
            .put("mode","matrix").put("student","student");
        JSONObject snapshot = new JSONObject().put("saved",500L).put("boot", 1).put("permit","grant");
        long day = 24 * 60 * 60 * 1000L;
        assertTrue(PilotAuthorizedStoragePlugin.gradeEntryCurrent(snapshot,"grant",1,499L + day));
        assertFalse(PilotAuthorizedStoragePlugin.gradeEntryCurrent(snapshot,"grant",1,500L + day));
        assertFalse(PilotAuthorizedStoragePlugin.gradeEntryCurrent(snapshot,"grant",1,499L));
        assertFalse(PilotAuthorizedStoragePlugin.gradeEntryCurrent(snapshot,"renewed-grant",1,501L));
        assertFalse(PilotAuthorizedStoragePlugin.gradeEntryCurrent(snapshot,"grant",2,501L));

        try {
            try (var old = AttendanceStore.open(file,key.clone(),6)) {
                assertEquals("queued",old.saveCapture(grade,draft,capture,500,base,null,false));
            }
            try (var store = AttendanceStore.open(file,key.clone(),AttendanceStore.SCHEMA_VERSION)) {
                store.rememberGradeSelection(selection);
                assertEquals("queued",store.saveCapture(attendance,new JSONObject(),roll,501));
                assertNull(store.claim(501,Set.of("other"),null));
                var stale = store.claim(501,Set.of("grades","attendance"),null);
                assertEquals(4,new JSONObject(stale.body()).getInt("revision"));
                store.finish(stale,"conflict",0,new JSONObject().put("sealed",true));
                assertEquals(base.toString(),store.resolution(grade).getJSONObject("original").toString());
                assertEquals(1,store.attendancePendingCount());

                var rollOperation = store.claim(502,Set.of("attendance"),null);
                assertEquals(attendance,rollOperation.occurrence());
                store.finish(rollOperation,"conflict",0,new JSONObject().put("sealed",true));
                assertEquals("conflict",store.captureState(attendance));

                store.requestReconciliation(grade,stale.id());
                JSONObject current = new JSONObject("{\"notes\":{\"student\":{\"aporte-1\":525}}}");
                JSONObject replacementDraft = new JSONObject().put("revision",5).put("marks",marks).put("base",current);
                String replacement = new JSONObject(capture).put("revision",5).toString();
                assertEquals("queued",store.saveCapture(grade,replacementDraft,replacement,503,current,stale.id(),false));
                assertEquals("queued",store.saveCapture(grade,replacementDraft,replacement,503,current,null,false));
                var gradeOperation = store.claim(504,Set.of("grades","attendance"),null);
                assertEquals(grade,gradeOperation.occurrence());
                assertNotEquals(stale.id(),gradeOperation.id());
                assertNull(store.claim(504,Set.of("grades","attendance"),null));
                assertEquals("draft",store.saveCapture(grade,replacementDraft,null,505,current,null,false));
                store.finish(gradeOperation,"confirmed",0,new JSONObject().put("sealed",true));
                assertEquals(5,store.academicDraft(grade).getInt("revision"));
                assertEquals(1,store.attendancePendingCount());

                String nextBody = new JSONObject(replacement).put("revision",6).toString();
                JSONObject nextDraft = new JSONObject(replacementDraft.toString()).put("revision",6);
                assertEquals("queued",store.saveCapture(grade,nextDraft,nextBody,506,current,null,false));
                var next = store.claim(507,Set.of("grades"),null);
                store.finish(next,"conflict",0,new JSONObject().put("sealed",true));
                store.requestReconciliation(grade,next.id());
                assertEquals("draft",store.saveCapture(grade,replacementDraft,null,508,current,null,false));
                assertEquals("resolved",store.saveCapture(grade,new JSONObject(),null,0,null,next.id(),true));
                assertEquals("resolved",store.captureState(grade));
                assertEquals(5,store.academicDraft(grade).getInt("revision"));
            }
            try (var reopened = AttendanceStore.open(file,key.clone(),AttendanceStore.SCHEMA_VERSION)) {
                assertEquals(selection.toString(),reopened.gradeSelection().toString());
                assertEquals(marks.toString(),reopened.academicDraft(grade).getJSONObject("marks").toString());
            }
            assertFalse(new String(Files.readAllBytes(file.toPath()),StandardCharsets.ISO_8859_1).contains(grade));
        } finally {
            java.util.Arrays.fill(key,(byte)0);
            net.zetetic.database.sqlcipher.SQLiteDatabase.deleteDatabase(file);
        }
    }
}
