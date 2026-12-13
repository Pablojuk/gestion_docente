package ec.gestiondocente.piloto;

import static ec.gestiondocente.piloto.AttendanceStore.Kind.DRAFT;
import static ec.gestiondocente.piloto.AttendanceStore.Kind.SESSION;
import static org.junit.Assert.*;

import android.content.Context;
import android.database.sqlite.SQLiteException;
import android.os.ParcelFileDescriptor;
import android.util.Base64;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

@RunWith(AndroidJUnit4.class)
public class AttendanceStoreTest {
    private static final String SCHOOL_A = "demo-school-a";
    private static final String SCHOOL_B = "demo-school-b";
    private static final String USER_A = "demo-user-a";
    private static final String USER_B = "demo-user-b";
    private static final String SESSION_ID = "demo-session-1";
    private static final String CANARY = "CANARIO_M21_NO_REGISTRAR";
    private Context context;

    @Before public void setup() {
        context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        for (String school : new String[] { SCHOOL_A, SCHOOL_B }) {
            for (String user : new String[] { USER_A, USER_B }) {
                File file = AttendanceStore.fileFor(context, school, user);
                net.zetetic.database.sqlcipher.SQLiteDatabase.deleteDatabase(file);
                new android.util.AtomicFile(new File(file.getPath() + ".wrapped")).delete();
            }
        }
    }

    @Test public void encryptedSessionAndDraftSurviveClosing() throws Exception {
        JSONObject session = new JSONObject().put("id", SESSION_ID).put("tema", CANARY);
        JSONObject draft = new JSONObject().put("sessionId", SESSION_ID).put("marks", new JSONObject());
        try (AttendanceStore store = AttendanceStore.open(context, SCHOOL_A, USER_A, 2)) {
            store.put(SESSION, SESSION_ID, session);
            store.put(DRAFT, SESSION_ID, draft);
        }

        File database = AttendanceStore.fileFor(context, SCHOOL_A, USER_A);
        byte[] contents = Files.readAllBytes(database.toPath());
        assertTrue(contents.length > 16);
        assertFalse(new String(contents, StandardCharsets.ISO_8859_1).startsWith("SQLite format 3"));
        assertFalse(new String(contents, StandardCharsets.ISO_8859_1).contains(CANARY));

        byte[] wrong = new byte[32];
        new SecureRandom().nextBytes(wrong);
        try {
            assertThrows(SQLiteException.class, () -> {
                try (var ignored = AttendanceStore.openDatabase(database, wrong)) {
                    ignored.getVersion();
                }
            });
        } finally {
            Arrays.fill(wrong, (byte) 0);
        }

        assertThrows(android.database.sqlite.SQLiteException.class, () -> {
            try (var plain = android.database.sqlite.SQLiteDatabase.openDatabase(database.getPath(),
                null, android.database.sqlite.SQLiteDatabase.OPEN_READONLY, db -> {});
                 var cursor = plain.rawQuery("SELECT body FROM sessions", null)) {
                cursor.moveToFirst();
            }
        });

        try (AttendanceStore reopened = AttendanceStore.open(context, SCHOOL_A, USER_A, 2)) {
            assertEquals(2, reopened.version());
            assertTrue(CANARY.equals(reopened.read(SESSION, SESSION_ID).getString("tema")));
            assertTrue(reopened.read(DRAFT, SESSION_ID).has("marks"));
        }
    }

    @Test public void scopesHaveSeparateFilesAndKeys() throws Exception {
        try (AttendanceStore store = AttendanceStore.open(context, SCHOOL_A, USER_A, 2)) {
            store.put(DRAFT, SESSION_ID, new JSONObject().put("sessionId", SESSION_ID));
        }
        for (String[] scope : new String[][] {{ SCHOOL_A, USER_B }, { SCHOOL_B, USER_A }, { SCHOOL_B, USER_B }}) {
            try (AttendanceStore store = AttendanceStore.open(context, scope[0], scope[1], 2)) {
                assertNull(store.read(DRAFT, SESSION_ID));
            }
            byte[] first = DatabaseKeys.loadOrCreate(AttendanceStore.fileFor(context, SCHOOL_A, USER_A));
            byte[] other = DatabaseKeys.loadOrCreate(AttendanceStore.fileFor(context, scope[0], scope[1]));
            try {
                assertFalse(Arrays.equals(first, other));
            } finally {
                Arrays.fill(first, (byte) 0);
                Arrays.fill(other, (byte) 0);
            }
        }

        KeyStore keyStore = KeyStore.getInstance(DatabaseKeys.PROVIDER);
        keyStore.load(null);
        assertNull(keyStore.getKey(DatabaseKeys.ALIAS, null).getEncoded());
        assertThrows(IllegalArgumentException.class, () -> AttendanceStore.fileFor(context, "../invalid", USER_A));
    }

    @Test public void migratesDraftWithoutDowngradeOrKeyReplacement() throws Exception {
        try (AttendanceStore store = AttendanceStore.open(context, SCHOOL_A, USER_A, 1)) {
            assertEquals(1, store.version());
            store.put(DRAFT, SESSION_ID, new JSONObject().put("sessionId", SESSION_ID));
        }
        try (AttendanceStore store = AttendanceStore.open(context, SCHOOL_A, USER_A, 2)) {
            assertEquals(2, store.version());
            assertTrue(store.read(DRAFT, SESSION_ID).has("sessionId"));
            store.put(SESSION, SESSION_ID, new JSONObject().put("id", SESSION_ID));
        }
        try (AttendanceStore store = AttendanceStore.open(context, SCHOOL_A, USER_A, 3)) {
            assertTrue(store.read(DRAFT, SESSION_ID).has("sessionId"));
            assertTrue(store.read(SESSION, SESSION_ID).has("id"));
            store.replaceAcademicSnapshot(new JSONObject().put("testCanary", CANARY));
        }
        try (AttendanceStore store = AttendanceStore.open(context, SCHOOL_A, USER_A, 3)) {
            assertEquals(CANARY, store.academicSnapshot().getString("testCanary"));
            assertTrue(store.read(DRAFT, SESSION_ID).has("sessionId"));
        }
        assertFalse(new String(Files.readAllBytes(AttendanceStore.fileFor(context, SCHOOL_A, USER_A).toPath()),
            java.nio.charset.StandardCharsets.ISO_8859_1).contains(CANARY));
        assertThrows(IllegalStateException.class, () -> AttendanceStore.open(context, SCHOOL_A, USER_A, 1));
        File database = AttendanceStore.fileFor(context, SCHOOL_A, USER_A);
        File wrapped = new File(database.getPath() + ".wrapped");
        byte[] envelope = Files.readAllBytes(wrapped.toPath());
        assertTrue(wrapped.delete());
        assertThrows(java.security.GeneralSecurityException.class,
            () -> AttendanceStore.open(context, SCHOOL_A, USER_A, 3));
        assertFalse(wrapped.exists());
        Files.write(wrapped.toPath(), envelope);
        try (AttendanceStore store = AttendanceStore.open(context, SCHOOL_A, USER_A, 3)) {
            assertTrue(store.read(DRAFT, SESSION_ID).has("sessionId"));
        }
    }

    @Test public void capacitorBridgeDoesNotLogPayloadOrKey() throws Exception {
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            CompletableFuture<String> result = new CompletableFuture<>();
            String script = """
                (async () => {
                  const invoke = (method, data) => window.Capacitor.nativePromise('AttendanceLocal', method, data);
                  const scope = {institution: 'demo-school-a', user: 'demo-user-a'};
                  const {connection, version} = await invoke('open', scope);
                  const args = {connection, kind: 'DRAFT', id: 'demo-session-1'};
                  await invoke('put', {...args, value: {sessionId: args.id, marks: {demo: {estado: 'P', observacion: '%s'}}}});
                  await invoke('close', {connection});
                  const reopened = await invoke('open', scope);
                  const {value} = await invoke('read', {...args, connection: reopened.connection});
                  await invoke('close', reopened);
                  window.m21Result = version === 2 && value?.marks?.demo?.observacion === '%s' ? 'ok' : 'failed';
                })().catch(() => { window.m21Result = 'failed'; });
                """.formatted(CANARY, CANARY);

            // Wait for the local WebView to initialize before calling the real bridge.
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(20);
            while (!"\"function\"".equals(evaluate(activity, "typeof window.Capacitor?.nativePromise"))
                && System.nanoTime() < deadline) Thread.sleep(100);
            evaluate(activity, script);
            while (!result.isDone() && System.nanoTime() < deadline) {
                String state = evaluate(activity, "window.m21Result");
                if (!"null".equals(state)) result.complete(state);
                else Thread.sleep(100);
            }
            assertTrue("Bridge round trip failed", "\"ok\"".equals(result.getNow("timeout")));
        }

        byte[] password = DatabaseKeys.loadOrCreate(AttendanceStore.fileFor(context, SCHOOL_A, USER_A));
        try (var input = new ParcelFileDescriptor.AutoCloseInputStream(InstrumentationRegistry.getInstrumentation()
            .getUiAutomation().executeShellCommand("logcat -d --pid=" + android.os.Process.myPid()))) {
            String logs = new String(input.readAllBytes(), StandardCharsets.UTF_8);
            assertFalse(logs.contains(CANARY));
            assertFalse(logs.contains(Base64.encodeToString(password, Base64.NO_WRAP)));
            assertFalse(logs.toLowerCase(java.util.Locale.ROOT).contains(java.util.HexFormat.of().formatHex(password)));
        } finally {
            Arrays.fill(password, (byte) 0);
        }
    }

    private static String evaluate(ActivityScenario<MainActivity> activity, String script) throws Exception {
        CompletableFuture<String> result = new CompletableFuture<>();
        activity.onActivity(screen -> screen.getBridge().getWebView().evaluateJavascript(script, result::complete));
        return result.get(5, TimeUnit.SECONDS);
    }
}
