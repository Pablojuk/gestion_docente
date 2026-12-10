package ec.gestiondocente.piloto;

import static androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG;
import static androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL;

import android.app.KeyguardManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.SystemClock;

import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.Lifecycle;
import androidx.lifecycle.LifecycleOwner;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.function.Consumer;
import java.util.function.Supplier;

import javax.crypto.Cipher;

/** UI-thread coordinator. Proof and the scoped, temporary result are kept in native memory. */
final class PilotNativeUnlock {
    private static final long MAX_UNLOCK_MS = 60_000;
    private final FragmentActivity activity;
    private final Supplier<String> currentBinding;
    private final KeyguardManager keyguard;
    private final BiometricManager biometrics;
    private final BroadcastReceiver screenOff;
    private final DefaultLifecycleObserver lifecycle = new DefaultLifecycleObserver() {
        @Override public void onPause(LifecycleOwner owner) { grant = null; }
    };
    private BiometricPrompt activePrompt;
    private Request pending;
    private Grant grant;

    private record Request(String binding, PilotUnlockKey.Mode mode, Cipher operation, Consumer<String> completed) {}
    private record Grant(String binding, PilotUnlockKey.Mode mode, long until) {}

    PilotNativeUnlock(FragmentActivity activity, Supplier<String> currentBinding) {
        this.activity = activity;
        this.currentBinding = currentBinding;
        this.keyguard = activity.getSystemService(KeyguardManager.class);
        this.biometrics = BiometricManager.from(activity);
        screenOff = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) { lock(); }
        };
        activity.getLifecycle().addObserver(lifecycle);
        ContextCompat.registerReceiver(activity, screenOff, new IntentFilter(Intent.ACTION_SCREEN_OFF),
            ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    String availability() {
        if (keyguard == null || !keyguard.isDeviceSecure()) return "noCredential";
        PilotUnlockKey.Mode mode = mode();
        if (mode == null) return "unavailable";
        return mode == PilotUnlockKey.Mode.BIOMETRIC ? "biometric" : "credential";
    }

    String status() {
        if (grant != null && (!foreground() || keyguard == null || keyguard.isDeviceLocked()
            || !grant.binding().equals(currentBinding.get()) || SystemClock.elapsedRealtime() >= grant.until()
            || grant.mode() != mode() || !PilotUnlockKey.exists(activity, grant.mode()))) {
            grant = null;
        }
        return grant == null ? "locked" : "unlocked";
    }

    void request(Consumer<String> completed) {
        if (pending != null) {
            completed.accept("busy");
            return;
        }
        grant = null;
        if (!foreground()) {
            completed.accept("locked");
            return;
        }
        String binding = currentBinding.get();
        if (binding == null) {
            completed.accept("noPermit");
            return;
        }
        PilotUnlockKey.Mode mode = mode();
        if (mode == null) {
            completed.accept(availability());
            return;
        }
        try {
            Cipher operation = PilotUnlockKey.operation(activity, mode, true);
            Request request = new Request(binding, mode, operation, completed);
            BiometricPrompt authenticate = new BiometricPrompt(activity, ContextCompat.getMainExecutor(activity),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        if (pending != request) return;
                        verify(request, result.getCryptoObject());
                    }

                    @Override public void onAuthenticationError(int code, CharSequence ignored) {
                        if (pending != request) return;
                        finish(request, switch (code) {
                            case BiometricPrompt.ERROR_NEGATIVE_BUTTON, BiometricPrompt.ERROR_USER_CANCELED,
                                 BiometricPrompt.ERROR_CANCELED -> "cancelled";
                            case BiometricPrompt.ERROR_LOCKOUT, BiometricPrompt.ERROR_LOCKOUT_PERMANENT -> "lockout";
                            default -> "unavailable";
                        });
                    }
                });
            BiometricPrompt.PromptInfo.Builder prompt = new BiometricPrompt.PromptInfo.Builder()
                .setTitle("Desbloqueo local de prueba")
                .setAllowedAuthenticators(authenticator(mode));
            if (mode == PilotUnlockKey.Mode.BIOMETRIC) prompt.setNegativeButtonText("Cancelar");
            pending = request;
            activePrompt = authenticate;
            authenticate.authenticate(prompt.build(), new BiometricPrompt.CryptoObject(operation));
        } catch (GeneralSecurityException | IOException | RuntimeException failure) {
            pending = null;
            activePrompt = null;
            completed.accept("keyUnavailable");
        }
    }

    private void verify(Request request, BiometricPrompt.CryptoObject crypto) {
        if (!foreground() || keyguard == null || keyguard.isDeviceLocked() ||
            request.mode() != mode() || !request.binding().equals(currentBinding.get())) {
            finish(request, "locked");
            return;
        }
        byte[] context = request.binding().getBytes(StandardCharsets.UTF_8);
        byte[] nonce = new byte[32];
        new SecureRandom().nextBytes(nonce);
        byte[] witness = null;
        try {
            if (crypto == null || crypto.getCipher() != request.operation()) {
                finish(request, "keyUnavailable");
                return;
            }
            request.operation().updateAAD(context);
            witness = request.operation().doFinal(nonce);
            if (witness.length != nonce.length + 16 || !request.binding().equals(currentBinding.get())) {
                finish(request, "locked");
                return;
            }
        } catch (GeneralSecurityException | RuntimeException failure) {
            finish(request, "keyUnavailable");
            return;
        } finally {
            Arrays.fill(nonce, (byte) 0);
            if (witness != null) Arrays.fill(witness, (byte) 0);
        }
        grant = new Grant(request.binding(), request.mode(), SystemClock.elapsedRealtime() + MAX_UNLOCK_MS);
        finish(request, "unlocked");
    }

    void lock() {
        grant = null;
        Request request = pending;
        BiometricPrompt prompt = activePrompt;
        pending = null;
        activePrompt = null;
        if (prompt != null) prompt.cancelAuthentication();
        if (request != null) request.completed().accept("cancelled");
    }

    void close() {
        lock();
        activity.getLifecycle().removeObserver(lifecycle);
        activity.unregisterReceiver(screenOff);
    }

    private void finish(Request request, String status) {
        pending = null;
        activePrompt = null;
        request.completed().accept(status);
    }

    private PilotUnlockKey.Mode mode() {
        if (keyguard == null || !keyguard.isDeviceSecure()) return null;
        boolean biometric = biometrics.canAuthenticate(BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS;
        boolean credential = Build.VERSION.SDK_INT >= 30 &&
            biometrics.canAuthenticate(DEVICE_CREDENTIAL) == BiometricManager.BIOMETRIC_SUCCESS;
        if (PilotUnlockKey.enrollment(activity, PilotUnlockKey.Mode.BIOMETRIC).exists()) {
            return biometric ? PilotUnlockKey.Mode.BIOMETRIC : null;
        }
        if (PilotUnlockKey.enrollment(activity, PilotUnlockKey.Mode.CREDENTIAL).exists()) {
            return credential ? PilotUnlockKey.Mode.CREDENTIAL : null;
        }
        if (biometric) return PilotUnlockKey.Mode.BIOMETRIC;
        return credential ? PilotUnlockKey.Mode.CREDENTIAL : null;
    }

    private static int authenticator(PilotUnlockKey.Mode mode) {
        return mode == PilotUnlockKey.Mode.BIOMETRIC ? BIOMETRIC_STRONG : DEVICE_CREDENTIAL;
    }

    private boolean foreground() {
        return activity.getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED);
    }
}
