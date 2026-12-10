package ec.gestiondocente.piloto;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.TimeZone;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

@RunWith(AndroidJUnit4.class)
public final class PilotPermitLifecycleTest {
    @Test public void savesOnlineGrantForLaterProcesses() throws Exception {
        JSONObject account = PilotAuthSessionTest.firstAccount();
        PilotAuthSession session = new PilotAuthSession(PilotAuthSessionTest.context());
        assertTrue(session.signOut().getBoolean("localInvalidated"));
        assertEquals("online", session.signIn(account.getString("email"), account.getString("password")).getString("status"));
        assertEquals("verified", session.requestOfflinePermit().getString("status"));
        assertEquals("valid", session.offlineStatus().getString("status"));
    }

    @Test public void newProcessAndUserClockChangesCannotRenewTheGrant() throws Exception {
        var arguments = InstrumentationRegistry.getArguments();
        String wallSeconds = arguments.getString("wallSeconds");
        if (wallSeconds != null) {
            assertTrue(Math.abs(System.currentTimeMillis() / 1000L - Long.parseLong(wallSeconds)) < 120);
        }
        String zone = arguments.getString("zone");
        if (zone != null) assertEquals(zone, TimeZone.getDefault().getID());
        File anchor = new File(PilotAuthSessionTest.context().getNoBackupFilesDir(), PilotPermitTime.FILE_NAME);
        byte[] before = Files.readAllBytes(anchor.toPath());
        PilotAuthSession reopened = new PilotAuthSession(PilotAuthSessionTest.context());
        assertEquals("offline", reopened.validate().getString("status"));
        assertEquals("valid", reopened.offlineStatus().getString("status"));
        assertEquals("unavailable", reopened.requestOfflinePermit().getString("status"));
        assertTrue(Arrays.equals(before, Files.readAllBytes(anchor.toPath())));
    }

    @Test public void resumeAndJavaScriptClockCannotChangeNativeGrant() throws Exception {
        File anchor = new File(PilotAuthSessionTest.context().getNoBackupFilesDir(), PilotPermitTime.FILE_NAME);
        byte[] before = Files.readAllBytes(anchor.toPath());
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            assertEquals("\"valid\"", readViaWebView(activity, false));
            activity.moveToState(Lifecycle.State.CREATED);
            activity.moveToState(Lifecycle.State.RESUMED);
            assertEquals("\"valid\"", readViaWebView(activity, true));
        }
        assertTrue(Arrays.equals(before, Files.readAllBytes(anchor.toPath())));
    }

    @Test public void deviceRebootRequiresOnlineValidation() throws Exception {
        assertTrue(new File(PilotAuthSessionTest.context().getNoBackupFilesDir(), PilotPermitTime.FILE_NAME).isFile());
        PilotAuthSession reopened = new PilotAuthSession(PilotAuthSessionTest.context());
        assertEquals("blocked", reopened.offlineStatus().getString("status"));
        assertEquals("unavailable", reopened.requestOfflinePermit().getString("status"));
    }

    private static String readViaWebView(ActivityScenario<MainActivity> activity, boolean changeDate) throws Exception {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(30);
        String available = "typeof window.Capacitor?.nativePromise";
        while (!"\"function\"".equals(evaluate(activity, available)) && System.nanoTime() < deadline) Thread.sleep(100);
        if (changeDate) evaluate(activity, "Date.now = () => 0");
        evaluate(activity, """
            window.pilotTimeResult = null;
            window.Capacitor.nativePromise('PilotAuth', 'offlineStatus',
                {elapsedMs: 0, boot: 0, now: Date.now(), expiresAt: 99999999999})
              .then(result => { window.pilotTimeResult = result.status; },
                    () => { window.pilotTimeResult = 'failed'; });
            """);
        String result;
        do {
            result = evaluate(activity, "window.pilotTimeResult");
            if (!"null".equals(result)) return result;
            Thread.sleep(100);
        } while (System.nanoTime() < deadline);
        return result;
    }

    private static String evaluate(ActivityScenario<MainActivity> activity, String script) throws Exception {
        CompletableFuture<String> result = new CompletableFuture<>();
        activity.onActivity(screen -> screen.getBridge().getWebView().evaluateJavascript(script, result::complete));
        return result.get(5, TimeUnit.SECONDS);
    }
}
