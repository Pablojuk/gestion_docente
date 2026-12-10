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
    private Runnable onRelock = () -> {};
    private final DefaultLifecycleObserver lifecycle = new DefaultLifecycleObserver() {
        @Override public void onPause(LifecycleOwner owner) { revokeGrant(); }
    };
    private BiometricPrompt activePrompt;
    private Request pending;
    private Grant grant;

    interface KeyOperation {
        void execute(Cipher cipher) throws GeneralSecurityException, IOException;
    }

    private record Request(String binding, PilotUnlockKey.Mode mode, Cipher operation, KeyOperation storage,
                           Consumer<String> completed) {}
    private record Grant(String binding, PilotUnlockKey.Mode mode, long until, boolean witness) {}

    void onRelock(Runnable listener) {
        onRelock = listener;
    }

    private void revokeGrant() {
        grant = null;
        onRelock.run();
    }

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
            || (grant.witness()
                ? grant.mode() != mode() || !PilotUnlockKey.exists(activity, grant.mode())
                : !supported(grant.mode())))) {
            revokeGrant();
        }
        return grant == null ? "locked" : "unlocked";
    }

    boolean permitsStorage(String binding) {
        return "unlocked".equals(status()) && !grant.witness() && grant.binding().equals(binding);
    }

    void request(Consumer<String> completed) {
        if (pending != null) {
            completed.accept("busy");
            return;
        }
        revokeGrant();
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
            launch(new Request(binding, mode, operation, null, completed));
        } catch (GeneralSecurityException | IOException | RuntimeException failure) {
            completed.accept("keyUnavailable");
        }
    }

    void requestStorage(String binding, PilotUnlockKey.Mode mode, Cipher cipher, KeyOperation operation,
                        Consumer<String> completed) {
        if (pending != null) {
            completed.accept("busy");
            return;
        }
        revokeGrant();
        if (!foreground() || !binding.equals(currentBinding.get())) {
            completed.accept("locked");
            return;
        }
        if (!supported(mode)) {
            completed.accept("unavailable");
            return;
        }
        launch(new Request(binding, mode, cipher, operation, completed));
    }

    private void launch(Request request) {
        try {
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
                .setAllowedAuthenticators(authenticator(request.mode()));
            if (request.mode() == PilotUnlockKey.Mode.BIOMETRIC) prompt.setNegativeButtonText("Cancelar");
            pending = request;
            activePrompt = authenticate;
            authenticate.authenticate(prompt.build(), new BiometricPrompt.CryptoObject(request.operation()));
        } catch (RuntimeException failure) {
            pending = null;
            activePrompt = null;
            request.completed().accept("keyUnavailable");
        }
    }

    private void verify(Request request, BiometricPrompt.CryptoObject crypto) {
        if (!foreground() || keyguard == null || keyguard.isDeviceLocked() ||
            (request.storage() == null ? request.mode() != mode() : !supported(request.mode()))
            || !request.binding().equals(currentBinding.get())) {
            finish(request, "locked");
            return;
        }
        if (crypto == null || crypto.getCipher() != request.operation()) {
            finish(request, "keyUnavailable");
            return;
        }
        if (request.storage() != null) {
            try {
                request.storage().execute(crypto.getCipher());
            } catch (GeneralSecurityException | IOException | RuntimeException failure) {
                finish(request, "keyUnavailable");
                return;
            }
            if (!request.binding().equals(currentBinding.get())) {
                finish(request, "locked");
                return;
            }
            grant = new Grant(request.binding(), request.mode(), SystemClock.elapsedRealtime() + MAX_UNLOCK_MS, false);
            finish(request, "unlocked");
            return;
        }
        byte[] context = request.binding().getBytes(StandardCharsets.UTF_8);
        byte[] nonce = new byte[32];
        new SecureRandom().nextBytes(nonce);
        byte[] witness = null;
        try {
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
        grant = new Grant(request.binding(), request.mode(), SystemClock.elapsedRealtime() + MAX_UNLOCK_MS, true);
        finish(request, "unlocked");
    }

    void lock() {
        revokeGrant();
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

    private boolean supported(PilotUnlockKey.Mode mode) {
        return keyguard != null && keyguard.isDeviceSecure() &&
            (mode == PilotUnlockKey.Mode.BIOMETRIC || Build.VERSION.SDK_INT >= 30) &&
            biometrics.canAuthenticate(authenticator(mode)) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    PilotUnlockKey.Mode mode() {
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
