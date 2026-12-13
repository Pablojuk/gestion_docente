package ec.gestiondocente.piloto;

import static org.junit.Assert.*;

import android.content.Context;
import android.os.PowerManager;
import android.view.WindowManager;
import android.os.SystemClock;
import android.provider.Settings;

import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONObject;
import org.json.JSONTokener;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

@RunWith(AndroidJUnit4.class)
public final class PilotAuthorizedStorageTest {
    static java.util.concurrent.atomic.AtomicLong controlledUnlockClock(ActivityScenario<MainActivity> activity) {
        var clock = new java.util.concurrent.atomic.AtomicLong(SystemClock.elapsedRealtime());
        activity.onActivity(main -> ((PilotAuthPlugin) main.getBridge().getPlugin("PilotAuth").getInstance())
            .local().setElapsedClock(clock::get));
        return clock;
    }

    private static final String CANARY = "synthetic-m23-e-legacy-canary";
    private static final String SESSION = "demo-session-1";
    private static final String STUDENT = "synthetic-student-1";
    private static final String OFFLINE_DRAFT = "synthetic-m23-e-process-reopen";

    @Test public void realPermitAndCredentialProtectMigrationAndDrafts() throws Exception {
        Context context = PilotAuthSessionTest.context();
        String pin = PilotUnlockTest.readFixturePin(context);
        JSONObject accounts = readAccounts(context);
        var bearer = new java.util.concurrent.atomic.AtomicReference<String>();
        var auth = new PilotAuthSession(context, SystemClock::elapsedRealtime, (path, token, data) -> {
            JSONObject response = PilotAuthSession.request(path, token, data);
            if ("/login".equals(path) || "/refresh".equals(path)) bearer.set(response.getString("accessToken"));
            return response;
        });
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            ready(activity);
            assertEquals("noPermit", await(activity, "open", "{}").getString("status"));
            assertTrue(await(activity, "open", "{institution:'fake', user:'fake', authenticated:true}").has("error"));

            var permit = authorize(auth, accounts.getJSONObject("one"));
            var keys = new PilotStorageKeys(context, permit);
            File base = keys.database();
            File legacy = new File(base.getPath() + ".wrapped");
            File v2 = new File(base.getPath() + ".protected-v2");
            try (AttendanceStore old = AttendanceStore.open(base, DatabaseKeys.loadOrCreate(base), 1)) {
                old.put(AttendanceStore.Kind.DRAFT, SESSION, draft(SESSION, STUDENT, CANARY));
            }
            byte[] oldEnvelope = Files.readAllBytes(legacy.toPath());

            begin(activity, "open", "{}");
            awaitPin(null);
            PilotUnlockTest.shell("input keyevent 4");
            assertEquals("cancelled", finish(activity).getString("status"));
            assertTrue(legacy.isFile());
            assertFalse(v2.exists());
            activity.recreate();
            ready(activity);

            assertEquals("verificationRequired", unlock(activity, pin).getString("status"));
            assertTrue(legacy.isFile());
            assertTrue(v2.isFile());
            var staged = keys.envelope();
            assertThrows(GeneralSecurityException.class, () -> {
                try (var ignored = keys.open(staged, keys.decrypt(staged))) {}
            });
            activity.recreate();
            ready(activity);

            String first = open(activity, pin);
            assertFalse(legacy.exists());
            assertTrue(keys.active(staged));
            assertEquals(CANARY, storedDraft(activity, first).getJSONObject("marks").getJSONObject(STUDENT)
                .getString("observacion"));
            assertEquals(SESSION, await(activity, "readSession", request(first, SESSION)).getJSONObject("value").getString("id"));
            assertTrue(await(activity, "readDraft", request(first, "demo-session-2")).has("error"));
            assertTrue(await(activity, "readDraft", request("forged", SESSION)).has("error"));
            assertTrue(await(activity, "saveDraft", save(first, draft(SESSION, "synthetic-student-2", "foreign")))
                .has("error"));
            assertFalse(await(activity, "saveDraft", save(first, draft(SESSION, STUDENT, CANARY + "-persisted")))
                .has("error"));
            assertFalse(new String(Files.readAllBytes(base.toPath()), StandardCharsets.ISO_8859_1).contains(CANARY));
            assertThrows(Exception.class, () -> {
                try (var wrong = AttendanceStore.open(base, new byte[32], AttendanceStore.SCHEMA_VERSION)) {
                    wrong.verifyIntegrity();
                }
            });

            activity.moveToState(Lifecycle.State.CREATED);
            activity.moveToState(Lifecycle.State.RESUMED);
            ready(activity);
            assertTrue(await(activity, "readDraft", request(first, SESSION)).has("error"));

            byte[] sealed = Files.readAllBytes(v2.toPath());
            assertTrue(v2.delete());
            Files.write(legacy.toPath(), oldEnvelope);
            assertEquals("keyUnavailable", await(activity, "open", "{}").getString("status"));
            assertTrue(base.isFile());
            Files.write(v2.toPath(), sealed);
            activity.recreate();
            ready(activity);
            String restored = open(activity, pin);
            assertFalse(legacy.exists());
            assertNotEquals(first, restored);
            assertEquals(CANARY + "-persisted", storedDraft(activity, restored).getJSONObject("marks")
                .getJSONObject(STUDENT).getString("observacion"));

            JSONObject signOut = invoke(activity, "PilotAuth", "signOut", "{}");
            assertTrue(signOut.getBoolean("offlineInvalidated"));
            assertTrue(await(activity, "readDraft", request(restored, SESSION)).has("error"));
            assertEquals("noPermit", await(activity, "open", "{}").getString("status"));
            assertTrue(auth.signOut().getBoolean("remoteClosed"));

            var other = authorize(auth, accounts.getJSONObject("two"));
            assertNotEquals(base, new PilotStorageKeys(context, other).database());
            assertEquals("verificationRequired", unlock(activity, pin).getString("status"));
            String otherConnection = open(activity, pin);
            assertTrue(await(activity, "readDraft", request(otherConnection, SESSION)).has("error"));
            assertEquals("demo-session-2", await(activity, "readSession", request(otherConnection, "demo-session-2"))
                .getJSONObject("value").getString("id"));
            assertTrue(await(activity, "readDraft", request(restored, SESSION)).has("error"));
            assertFalse(await(activity, "saveDraft", save(otherConnection,
                draft("demo-session-2", "synthetic-student-2", OFFLINE_DRAFT))).has("error"));

            // Revoke the active fixture session at Auth, then revalidate while SQLite is open.
            PilotAuthSession.request("/logout", bearer.get(), null);
            assertEquals("revoked", auth.validate().getString("status"));
            assertTrue(await(activity, "readDraft", request(otherConnection, "demo-session-2")).has("error"));
            assertEquals("noPermit", await(activity, "open", "{}").getString("status"));

            authorize(auth, accounts.getJSONObject("one"));
            String openedAgain = open(activity, pin);
            assertEquals(CANARY + "-persisted", storedDraft(activity, openedAgain).getJSONObject("marks")
                .getJSONObject(STUDENT).getString("observacion"));
            int boot = Settings.Global.getInt(context.getContentResolver(), Settings.Global.BOOT_COUNT, -1);
            var expired = new PilotPermitTime(context, () -> new PilotPermitTime.Sample(boot,
                SystemClock.elapsedRealtime() + 72 * 60 * 60 * 1000L));
            assertEquals("expired", expired.status());
            assertNull(expired.storageAccess());
            assertThrows(SecurityException.class, () -> PilotAttendanceScope.sessions(new PilotOfflinePermit.Access(
                permit.binding(), permit.user(), "another-institution", permit.jti(), permit.assignments())));

            KeyStore keyStore = KeyStore.getInstance(DatabaseKeys.PROVIDER);
            keyStore.load(null);
            keyStore.deleteEntry(keys.wrappingAlias(staged.mode()));
            assertTrue(await(activity, "readDraft", request(openedAgain, SESSION)).has("error"));
            assertEquals("keyUnavailable", await(activity, "open", "{}").getString("status"));
            assertTrue(base.isFile());
            assertTrue(v2.isFile());
            assertTrue(auth.signOut().getBoolean("remoteClosed"));

            String log = PilotUnlockTest.shell("logcat -d -v raw --pid=" + android.os.Process.myPid());
            assertFalse(log.contains(CANARY));
            assertFalse(log.contains(pin));
            assertFalse(log.contains(permit.binding()));
            authorize(auth, accounts.getJSONObject("two"));
        }
    }

    @Test public void reopensAfterProcessExitWithoutTheGateway() throws Exception {
        Context context = PilotAuthSessionTest.context();
        String pin = PilotUnlockTest.readFixturePin(context);
        var recovered = new PilotAuthSession(context);
        assertEquals("offline", recovered.validate().getString("status"));
        assertEquals("valid", recovered.offlineStatus().getString("status"));
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            ready(activity);
            String connection = open(activity, pin);
            assertEquals(OFFLINE_DRAFT, await(activity, "readDraft", request(connection, "demo-session-2"))
                .getJSONObject("value").getJSONObject("marks").getJSONObject("synthetic-student-2")
                .getString("observacion"));
            assertTrue(await(activity, "readSession", request(connection, SESSION)).has("error"));
            assertFalse(await(activity, "close", new JSONObject().put("connection", connection).toString()).has("error"));
            assertTrue(await(activity, "readDraft", request(connection, "demo-session-2")).has("error"));
        }
    }

    @Test public void lifecycleClosesOnResumeRevocationTimeoutAndScreenOff() throws Exception {
        Context context = PilotAuthSessionTest.context();
        String pin = PilotUnlockTest.readFixturePin(context);
        JSONObject account = readAccounts(context).getJSONObject("two");
        var bearer = new java.util.concurrent.atomic.AtomicReference<String>();
        var auth = new PilotAuthSession(context, SystemClock::elapsedRealtime, (path, token, data) -> {
            JSONObject response = PilotAuthSession.request(path, token, data);
            if ("/login".equals(path) || "/refresh".equals(path)) bearer.set(response.getString("accessToken"));
            return response;
        });
        assertEquals("online", auth.validate().getString("status"));
        assertNotNull("The test needs a session recovered from the previous process", bearer.get());
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            ready(activity);
            activity.onActivity(screen -> assertTrue((screen.getWindow().getAttributes().flags
                & WindowManager.LayoutParams.FLAG_SECURE) != 0));
            String before = open(activity, pin);
            assertDraftTwo(activity, before);

            activity.moveToState(Lifecycle.State.CREATED);
            PilotAuthSession.request("/logout", bearer.get(), null);
            activity.moveToState(Lifecycle.State.RESUMED);
            // Only the native foreground observer can discover this revocation.
            long revalidationDeadline = SystemClock.elapsedRealtime() + 20_000;
            while (!"blocked".equals(auth.offlineStatus().getString("status"))
                    && SystemClock.elapsedRealtime() < revalidationDeadline) {
                SystemClock.sleep(100);
            }
            assertEquals("blocked", auth.offlineStatus().getString("status"));
            assertTrue(await(activity, "readDraft", request(before, "demo-session-2")).has("error"));
            assertEquals("noPermit", await(activity, "open", "{}").getString("status"));

            authorize(auth, account);
            var clock = controlledUnlockClock(activity);
            String timed = open(activity, pin);
            assertDraftTwo(activity, timed);
            clock.addAndGet(1_799_000);
            assertDraftTwo(activity, timed);
            activity.onActivity(MainActivity::onUserInteraction);
            clock.addAndGet(1_799_000);
            assertDraftTwo(activity, timed);
            clock.addAndGet(1_000);
            assertEquals("locked", invoke(activity, "PilotAuth", "localUnlockStatus", "{}").getString("status"));
            assertTrue(await(activity, "readDraft", request(timed, "demo-session-2")).has("error"));

            String screenConnection = open(activity, pin);
            assertDraftTwo(activity, screenConnection);
            var nativeAuth = new java.util.concurrent.atomic.AtomicReference<PilotAuthPlugin>();
            activity.onActivity(screen -> nativeAuth.set((PilotAuthPlugin)
                screen.getBridge().getPlugin("PilotAuth").getInstance()));
            PowerManager power = context.getSystemService(PowerManager.class);
            try {
                PilotUnlockTest.shell("input keyevent KEYCODE_SLEEP");
                long screenDeadline = SystemClock.elapsedRealtime() + 10_000;
                while (power.isInteractive() && SystemClock.elapsedRealtime() < screenDeadline) SystemClock.sleep(100);
                assertFalse("The emulator must switch the display off", power.isInteractive());
                InstrumentationRegistry.getInstrumentation().runOnMainSync(() ->
                    assertEquals("locked", nativeAuth.get().local().status()));
                assertEquals("valid", auth.offlineStatus().getString("status"));
            } finally {
                PilotUnlockTest.shell("input keyevent KEYCODE_WAKEUP");
                assertTrue(auth.signOut().getBoolean("localInvalidated"));
            }
        }
    }

    private static void assertDraftTwo(ActivityScenario<MainActivity> activity, String connection) throws Exception {
        assertEquals(OFFLINE_DRAFT, await(activity, "readDraft", request(connection, "demo-session-2"))
            .getJSONObject("value").getJSONObject("marks").getJSONObject("synthetic-student-2")
            .getString("observacion"));
    }

    private static JSONObject readAccounts(Context context) throws Exception {
        File file = new File(context.getNoBackupFilesDir(), "ci-auth-fixture.json");
        try {
            return new JSONObject(new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8));
        } finally {
            assertTrue(file.delete());
        }
    }

    private static PilotOfflinePermit.Access authorize(PilotAuthSession auth, JSONObject account) throws Exception {
        assertEquals("online", auth.signIn(account.getString("email"), account.getString("password")).getString("status"));
        assertEquals("verified", auth.requestOfflinePermit().getString("status"));
        assertNotNull(auth.storageAccess());
        return auth.storageAccess();
    }

    private static String open(ActivityScenario<MainActivity> activity, String pin) throws Exception {
        JSONObject result = unlock(activity, pin);
        assertEquals("open", result.getString("status"));
        assertEquals(AttendanceStore.SCHEMA_VERSION, result.getInt("version"));
        return result.getString("connection");
    }

    private static JSONObject unlock(ActivityScenario<MainActivity> activity, String pin) throws Exception {
        begin(activity, "open", "{}");
        awaitPin(pin);
        return finish(activity);
    }

    private static void awaitPin(String pin) throws Exception {
        var waiting = new CompletableFuture<Void>();
        // Credential input is an Android system window. Avoid polling the WebView while it owns focus.
        PilotUnlockTest.waitForCredentialInput(waiting);
        if (pin != null) {
            // Give the credential window time to commit focus before sending hardware input.
            SystemClock.sleep(300);
            PilotUnlockTest.enterPin(pin);
        }
    }

    private static JSONObject draft(String session, String student, String note) throws Exception {
        return new JSONObject().put("sessionId", session).put("marks", new JSONObject()
            .put(student, new JSONObject().put("estado", "P").put("observacion", note)));
    }

    private static String request(String conn, String id) throws Exception {
        return new JSONObject().put("connection", conn).put("id", id).toString();
    }

    private static String save(String conn, JSONObject draft) throws Exception {
        return new JSONObject().put("connection", conn).put("value", draft).toString();
    }

    private static JSONObject storedDraft(ActivityScenario<MainActivity> activity, String conn) throws Exception {
        return await(activity, "readDraft", request(conn, SESSION)).getJSONObject("value");
    }

    private static void ready(ActivityScenario<MainActivity> activity) throws Exception {
        long until = SystemClock.elapsedRealtime() + 20_000;
        while (SystemClock.elapsedRealtime() < until) {
            if ("true".equals(evaluate(activity, "Boolean(window.Capacitor?.isPluginAvailable('PilotAuthorizedAttendance'))"))) {
                assertEquals("false", evaluate(activity, "window.Capacitor.isPluginAvailable('AttendanceLocal')"));
                return;
            }
            SystemClock.sleep(150);
        }
        fail("El puente autorizado no cargó");
    }

    private static JSONObject await(ActivityScenario<MainActivity> activity, String method, String args) throws Exception {
        return invoke(activity, "PilotAuthorizedAttendance", method, args);
    }

    private static JSONObject invoke(ActivityScenario<MainActivity> activity, String plugin, String method, String args)
        throws Exception {
        begin(activity, plugin, method, args);
        return finish(activity);
    }

    private static void begin(ActivityScenario<MainActivity> activity, String method, String args) throws Exception {
        begin(activity, "PilotAuthorizedAttendance", method, args);
    }

    private static void begin(ActivityScenario<MainActivity> activity, String plugin, String method, String args)
        throws Exception {
        evaluate(activity, "window.storageProbe=null; window.Capacitor.nativePromise('" + plugin + "','" + method + "',"
            + args + ").then(v=>{window.storageProbe=JSON.stringify(v??{})},()=>{window.storageProbe='{\"error\":true}'});");
    }

    private static JSONObject finish(ActivityScenario<MainActivity> activity) throws Exception {
        long until = SystemClock.elapsedRealtime() + 25_000;
        while (SystemClock.elapsedRealtime() < until) {
            String result = evaluate(activity, "window.storageProbe");
            if (!"null".equals(result)) return new JSONObject((String) new JSONTokener(result).nextValue());
            SystemClock.sleep(150);
        }
        throw new AssertionError("Sin respuesta del puente autorizado");
    }

    private static String evaluate(ActivityScenario<MainActivity> activity, String script) throws Exception {
        var result = new CompletableFuture<String>();
        activity.onActivity(screen -> screen.getBridge().getWebView().evaluateJavascript(script, result::complete));
        return result.get(5, TimeUnit.SECONDS);
    }
}
