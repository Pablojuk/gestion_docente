package ec.gestiondocente.piloto;

import static org.junit.Assert.*;

import android.app.KeyguardManager;
import android.content.Context;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.accessibility.AccessibilityNodeInfo;

import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.KeyStore;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

@RunWith(AndroidJUnit4.class)
public final class PilotUnlockTest {
    @Test public void deviceWithoutCredentialIsBlocked() {
        Context context = PilotAuthSessionTest.context();
        assertFalse(context.getSystemService(KeyguardManager.class).isDeviceSecure());
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            activity.onActivity(screen -> {
                var unlock = new PilotNativeUnlock(screen, () -> "instrumentation-only");
                try {
                    assertEquals("noCredential", unlock.availability());
                    unlock.request(value -> assertEquals("noCredential", value));
                    assertEquals("locked", unlock.status());
                } finally {
                    unlock.close();
                }
            });
        }
    }

    @Test public void realCredentialControlsKeystoreAndRevokesOnLifecycle() throws Exception {
        Context context = PilotAuthSessionTest.context();
        assertTrue(context.getSystemService(KeyguardManager.class).isDeviceSecure());
        assertNotEquals(androidx.biometric.BiometricManager.BIOMETRIC_SUCCESS,
            androidx.biometric.BiometricManager.from(context).canAuthenticate(
                androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG));
        String pin = readFixturePin(context);
        String binding = new PilotAuthSession(context).unlockBinding();
        assertNotNull("A signed permit from real Supabase is needed", binding);
        var current = new AtomicReference<>(binding);
        var reference = new AtomicReference<PilotNativeUnlock>();
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            activity.onActivity(screen -> reference.set(new PilotNativeUnlock(screen, current::get)));
            PilotNativeUnlock unlock = reference.get();
            try {
                var unapproved = PilotUnlockKey.operation(context, PilotUnlockKey.Mode.CREDENTIAL, true);
                assertThrows(Exception.class, () -> unapproved.doFinal(new byte[32]));
                activity.onActivity(screen -> assertEquals("credential", unlock.availability()));

                CompletableFuture<String> cancelled = prompt(activity, unlock);
                waitForCredentialInput(cancelled);
                shell("input keyevent 4");
                assertEquals("cancelled", cancelled.get(20, TimeUnit.SECONDS));
                activity.onActivity(screen -> assertEquals("locked", unlock.status()));

                CompletableFuture<String> proof = prompt(activity, unlock);
                waitForCredentialInput(proof);
                enterPin("000000");
                assertFalse("Wrong credential must not unlock", completesAsUnlocked(proof, 1));
                waitForCredentialInput(proof);
                enterPin(pin);
                assertEquals("unlocked", proof.get(20, TimeUnit.SECONDS));
                activity.onActivity(screen -> assertEquals("unlocked", unlock.status()));
                var secondUnapproved = PilotUnlockKey.operation(context, PilotUnlockKey.Mode.CREDENTIAL, false);
                assertThrows(Exception.class, () -> secondUnapproved.doFinal(new byte[32]));

                activity.moveToState(Lifecycle.State.CREATED);
                activity.moveToState(Lifecycle.State.RESUMED);
                activity.onActivity(screen -> assertEquals("locked", unlock.status()));
                KeyStore store = KeyStore.getInstance("AndroidKeyStore");
                store.load(null);
                store.deleteEntry(PilotUnlockKey.Mode.CREDENTIAL.alias);
                activity.onActivity(screen -> unlock.request(value -> assertEquals("keyUnavailable", value)));
                assertFalse(store.containsAlias(PilotUnlockKey.Mode.CREDENTIAL.alias));

                String logs = shell("logcat -d -v raw --pid=" + android.os.Process.myPid());
                assertFalse(logs.contains(binding));
                assertFalse(logs.contains(pin));
            } finally {
                activity.onActivity(screen -> unlock.close());
                assertTrue(PilotUnlockKey.enrollment(context, PilotUnlockKey.Mode.CREDENTIAL).delete());
            }
        }
    }

    @Test public void validCredentialCannotAuthorizeAnExpiredPermit() throws Exception {
        Context context = PilotAuthSessionTest.context();
        String pin = readFixturePin(context);
        int boot = Settings.Global.getInt(context.getContentResolver(), Settings.Global.BOOT_COUNT, -1);
        AtomicLong advance = new AtomicLong();
        var time = new PilotPermitTime(context, () -> new PilotPermitTime.Sample(boot,
            SystemClock.elapsedRealtime() + advance.get()));
        assertNotNull(time.unlockBinding());
        var reference = new AtomicReference<PilotNativeUnlock>();
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            activity.onActivity(screen -> reference.set(new PilotNativeUnlock(screen, time::unlockBinding)));
            PilotNativeUnlock unlock = reference.get();
            try {
                CompletableFuture<String> result = prompt(activity, unlock);
                waitForCredentialInput(result);
                advance.set(72 * 60 * 60 * 1000L);
                assertEquals("expired", time.status());
                enterPin(pin);
                assertEquals("locked", result.get(25, TimeUnit.SECONDS));
                activity.onActivity(screen -> {
                    assertEquals("locked", unlock.status());
                    unlock.request(value -> assertEquals("noPermit", value));
                });
            } finally {
                activity.onActivity(screen -> unlock.close());
            }
        }
    }

    static String readFixturePin(Context context) throws Exception {
        File pinFile = new File(context.getNoBackupFilesDir(), "ci-unlock-pin");
        String pin;
        try {
            pin = new String(Files.readAllBytes(pinFile.toPath()), StandardCharsets.US_ASCII).trim();
            assertTrue(pin.matches("[1-9][0-9]{5}"));
        } finally {
            assertTrue(pinFile.delete());
        }
        return pin;
    }

    private static CompletableFuture<String> prompt(ActivityScenario<MainActivity> activity, PilotNativeUnlock unlock) {
        CompletableFuture<String> result = new CompletableFuture<>();
        activity.onActivity(screen -> unlock.request(result::complete));
        return result;
    }

    private static boolean completesAsUnlocked(CompletableFuture<String> result, int seconds) throws Exception {
        try {
            return "unlocked".equals(result.get(seconds, TimeUnit.SECONDS));
        } catch (java.util.concurrent.TimeoutException stillWaiting) {
            return false;
        }
    }

    static void waitForCredentialInput(CompletableFuture<?> result) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + 15_000;
        String pilot = InstrumentationRegistry.getInstrumentation().getTargetContext().getPackageName();
        while (SystemClock.elapsedRealtime() < deadline) {
            if (result.isDone()) fail("Credential prompt ended before input: " + result.getNow(null));
            var automation = InstrumentationRegistry.getInstrumentation().getUiAutomation();
            var root = automation.getRootInActiveWindow();
            // The React login has a password field too. Only type the test PIN in a system window.
            if (root != null && root.getPackageName() != null && !pilot.contentEquals(root.getPackageName())
                    && focusPassword(root)) return;
            SystemClock.sleep(150);
        }
        fail("Android credential input did not appear");
    }

    private static boolean focusPassword(AccessibilityNodeInfo node) {
        if (node == null) return false;
        String resource = node.getViewIdResourceName();
        if ("com.android.systemui:id/pinEntry".equals(resource)) return true;
        if (node.isEditable() && node.isPassword()) {
            return node.isFocused() || node.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
        }
        for (int i = 0; i < node.getChildCount(); i++) {
            if (focusPassword(node.getChild(i))) return true;
        }
        return false;
    }

    static void enterPin(String pin) throws Exception {
        shell("input text " + pin);
        shell("input keyevent 66");
    }

    static String shell(String command) throws Exception {
        try (var output = new ParcelFileDescriptor.AutoCloseInputStream(
            InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand(command))) {
            return new String(output.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
