package ec.gestiondocente.piloto;

import static org.junit.Assert.*;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.os.SystemClock;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.KeyStore;
import java.util.Arrays;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

@RunWith(AndroidJUnit4.class)
public final class PilotRemoteSessionTest {
    private static final long AFTER_EXPIRY = 25 * 60 * 60 * 1000L;
    private final Context context = PilotAuthSessionTest.context();
    private final PilotSessionVault vault = new PilotSessionVault(context);

    @Test public void rotatesOnceAndRecoversAfterTheRealResponseWasLost() throws Exception {
        JSONObject account = PilotAuthSessionTest.firstAccount();
        var offset = new AtomicLong();
        var requests = new AtomicInteger();
        var lose = new AtomicBoolean();
        var upstreamOffline = new AtomicBoolean();
        var session = new PilotAuthSession(context, () -> SystemClock.elapsedRealtime() + offset.get(), (path, token, data) -> {
            if ("/refresh".equals(path) && upstreamOffline.get()) throw new PilotAuthSession.Rejected(503);
            JSONObject response = PilotAuthSession.request(path, token, data);
            if ("/refresh".equals(path)) {
                requests.incrementAndGet();
                if (lose.getAndSet(false)) throw new IOException("Synthetic lost response");
            }
            return response;
        });
        assertTrue(session.signOut().getBoolean("localInvalidated"));
        assertEquals("online", login(session, account).getString("status"));
        var first = vault.read();
        assertNotNull(first);
        byte[] older = Files.readAllBytes(file().toPath());
        assertEquals(0, context.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
        String raw = new String(older, StandardCharsets.ISO_8859_1);
        assertFalse(raw.contains(first.refreshToken()));
        assertFalse(raw.contains(account.getString("password")));
        assertFalse(raw.contains(first.user()));

        offset.addAndGet(AFTER_EXPIRY);
        upstreamOffline.set(true);
        assertEquals("unavailable", session.validate().getString("status"));
        assertEquals("unavailable", session.validate().getString("status"));
        assertTrue(first.equals(vault.read()));
        upstreamOffline.set(false);
        var one = CompletableFuture.supplyAsync(() -> validate(session));
        var two = CompletableFuture.supplyAsync(() -> validate(session));
        assertEquals("online", one.get(20, TimeUnit.SECONDS));
        assertEquals("online", two.get(20, TimeUnit.SECONDS));
        assertEquals(1, requests.get());
        var second = vault.read();
        assertEquals(first.sessionId(), second.sessionId());
        assertFalse(first.refreshToken().equals(second.refreshToken()));

        offset.addAndGet(AFTER_EXPIRY);
        lose.set(true);
        assertEquals("unavailable", session.validate().getString("status"));
        assertEquals(1, vault.read().attempts());
        assertEquals("online", session.validate().getString("status"));
        assertEquals(3, requests.get());
        assertEquals(0, vault.read().attempts());
        assertFalse(second.refreshToken().equals(vault.read().refreshToken()));

        byte[] current = Files.readAllBytes(file().toPath());
        Files.write(file().toPath(), older);
        assertThrows(java.security.GeneralSecurityException.class, vault::read);
        Files.write(file().toPath(), current);
        assertTrue(session.signOut().getBoolean("remoteClosed"));
        Files.write(file().toPath(), current);
        assertEquals("expired", session.validate().getString("status"));
        assertFalse(file().exists());
        String logs = PilotUnlockTest.shell("logcat -d -v raw --pid=" + android.os.Process.myPid());
        assertFalse(logs.contains(first.refreshToken()));
        assertFalse(logs.contains(second.refreshToken()));
        assertFalse(logs.contains(account.getString("password")));
    }

    @Test public void discardsLateRefreshAndSeedsTheRealProcessRecovery() throws Exception {
        JSONObject account = PilotAuthSessionTest.firstAccount();
        var offset = new AtomicLong();
        var ready = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var hold = new AtomicBoolean();
        var rotated = new AtomicReference<String>();
        var session = new PilotAuthSession(context, () -> SystemClock.elapsedRealtime() + offset.get(), (path, token, data) -> {
            JSONObject response = PilotAuthSession.request(path, token, data);
            if ("/refresh".equals(path) && hold.getAndSet(false)) {
                rotated.set(response.getString("refreshToken"));
                ready.countDown();
                try {
                    if (!release.await(15, TimeUnit.SECONDS)) throw new IOException("Synthetic response delay timed out");
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw new IOException("Synthetic response delay interrupted");
                }
            }
            return response;
        });
        assertTrue(session.signOut().getBoolean("localInvalidated"));
        assertEquals("online", login(session, account).getString("status"));
        assertEquals("verified", session.requestOfflinePermit().getString("status"));
        long queuedEpoch = session.commandEpoch();
        hold.set(true);
        offset.addAndGet(AFTER_EXPIRY);
        var pending = CompletableFuture.supplyAsync(() -> validate(session));
        try {
            assertTrue("Real refresh must reach Supabase", ready.await(15, TimeUnit.SECONDS));
            var closed = session.beginSignOut();
            assertTrue(closed.localInvalidated());
            assertTrue(closed.offlineInvalidated());
            assertNull(vault.read());
            assertNull(session.storageAccess());
            release.countDown();
            assertEquals("signedOut", pending.get(20, TimeUnit.SECONDS));
            assertTrue(session.completeSignOut(closed).getBoolean("remoteClosed"));
            assertEquals("signedOut", session.signIn(queuedEpoch, account.getString("email"),
                account.getString("password")).getString("status"));
            var error = assertThrows(PilotAuthSession.Rejected.class, () -> PilotAuthSession.request("/refresh", null,
                new JSONObject().put("refreshToken", rotated.get())));
            assertTrue(error.code == 400 || error.code == 401 || error.code == 403);
            assertNull(vault.read());
        } finally {
            release.countDown();
        }
        // Store a fresh native session for the next process. App credentials stay in the runner fixture.
        var fresh = new PilotAuthSession(context);
        assertEquals("online", login(fresh, account).getString("status"));
        assertEquals("verified", fresh.requestOfflinePermit().getString("status"));
    }

    @Test public void noGatewayPreservesPermitAndDoesNotExtendIt() throws Exception {
        var session = new PilotAuthSession(context);
        var before = vault.read();
        File anchor = new File(context.getNoBackupFilesDir(), PilotPermitTime.FILE_NAME);
        byte[] prior = Files.readAllBytes(anchor.toPath());
        assertEquals("offline", session.validate().getString("status"));
        assertTrue(before.equals(vault.read()));
        assertEquals("valid", session.offlineStatus().getString("status"));
        assertEquals("unavailable", session.requestOfflinePermit().getString("status"));
        assertTrue(Arrays.equals(prior, Files.readAllBytes(anchor.toPath())));
    }

    @Test public void realReconnectRecoversWithoutExposingTokensToTheBridge() throws Exception {
        var before = vault.read();
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            long until = SystemClock.elapsedRealtime() + 20_000;
            while (SystemClock.elapsedRealtime() < until) {
                if ("\"function\"".equals(evaluate(activity, "typeof window.Capacitor?.nativePromise"))) break;
                SystemClock.sleep(100);
            }
            evaluate(activity, """
                window.remoteProbe = null;
                window.Capacitor.nativePromise('PilotAuth', 'validate', {})
                  .then(v => { window.remoteProbe = {
                    status: v.status, user: v.identity?.userId,
                    keys: Object.keys(v).sort().join(','),
                    browserStorage: localStorage.length + sessionStorage.length
                  }; }, () => { window.remoteProbe = {status:'failed'}; });
                """);
            JSONObject output = null;
            while (SystemClock.elapsedRealtime() < until) {
                String raw = evaluate(activity, "window.remoteProbe");
                if (!"null".equals(raw)) {
                    output = new JSONObject(raw);
                    break;
                }
                SystemClock.sleep(100);
            }
            assertNotNull(output);
            assertEquals("online", output.getString("status"));
            assertEquals(before.user(), output.getString("user"));
            assertEquals("identity,status", output.getString("keys"));
            assertEquals(0, output.getInt("browserStorage"));
            assertFalse(before.refreshToken().equals(vault.read().refreshToken()));
            assertEquals("valid", new PilotAuthSession(context).offlineStatus().getString("status"));
        }
    }

    @Test public void realDeviceRebootRequiresSeparateServerPermit() throws Exception {
        var prior = vault.read();
        var session = new PilotAuthSession(context);
        assertEquals("blocked", session.offlineStatus().getString("status"));
        assertEquals("online", session.validate().getString("status"));
        assertEquals(prior.sessionId(), vault.read().sessionId());
        assertFalse(prior.refreshToken().equals(vault.read().refreshToken()));
        assertEquals("blocked", session.offlineStatus().getString("status"));
        assertEquals("verified", session.requestOfflinePermit().getString("status"));
        assertEquals("valid", session.offlineStatus().getString("status"));
    }

    @Test public void offlineLogoutRejectsRestoredCiphertext() throws Exception {
        byte[] before = Files.readAllBytes(file().toPath());
        var session = new PilotAuthSession(context);
        assertEquals("valid", session.offlineStatus().getString("status"));
        JSONObject logout = session.signOut();
        assertTrue(logout.getBoolean("localInvalidated"));
        assertTrue(logout.getBoolean("offlineInvalidated"));
        assertFalse(logout.getBoolean("remoteClosed"));
        assertFalse(file().exists());
        Files.write(file().toPath(), before);
        assertEquals("expired", session.validate().getString("status"));
        assertEquals("blocked", session.offlineStatus().getString("status"));
    }

    @Test public void alteredCiphertextMissingKeysAndOtherScopeFailClosed() throws Exception {
        JSONObject account = PilotAuthSessionTest.firstAccount();
        var session = new PilotAuthSession(context);
        assertTrue(session.signOut().getBoolean("localInvalidated"));
        assertEquals("online", login(session, account).getString("status"));
        var record = vault.read();
        assertThrows(java.security.GeneralSecurityException.class, () -> vault.write(
            new PilotSessionVault.Entry(record.user(), "other-school", record.sessionId(), record.refreshToken(), 0)));
        assertTrue(record.equals(vault.read()));
        byte[] saved = Files.readAllBytes(file().toPath());
        byte[] altered = saved.clone();
        altered[altered.length - 1] ^= 1;
        Files.write(file().toPath(), altered);
        assertThrows(java.security.GeneralSecurityException.class, vault::read);

        Files.write(file().toPath(), saved);
        ByteBuffer header = ByteBuffer.wrap(saved);
        header.getInt();
        UUID generation = new UUID(header.getLong(), header.getLong());
        KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
        keys.load(null);
        keys.deleteEntry("gd-remote-session-v1-" + generation);
        assertEquals("expired", session.validate().getString("status"));
        assertFalse(file().exists());
    }

    private File file() { return new File(context.getNoBackupFilesDir(), PilotSessionVault.FILE_NAME); }

    private static JSONObject login(PilotAuthSession session, JSONObject account) throws Exception {
        return session.signIn(account.getString("email"), account.getString("password"));
    }

    private static String validate(PilotAuthSession session) {
        try {
            return session.validate().getString("status");
        } catch (org.json.JSONException failure) {
            throw new AssertionError("No se pudo validar la sesión sintética");
        }
    }

    private static String evaluate(ActivityScenario<MainActivity> activity, String script) throws Exception {
        var result = new CompletableFuture<String>();
        activity.onActivity(screen -> screen.getBridge().getWebView().evaluateJavascript(script, result::complete));
        return result.get(5, TimeUnit.SECONDS);
    }
}
