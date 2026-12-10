package ec.gestiondocente.piloto;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import androidx.fragment.app.FragmentActivity;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;

/** Owns foreground revalidation independently of the WebView. */
final class PilotAuthLifecycle implements DefaultLifecycleObserver, AutoCloseable {
    private static final long FOREGROUND_INTERVAL_MS = 30_000;
    private static final long COALESCE_MS = 1_000;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final FragmentActivity activity;
    private final ConnectivityManager connectivity;
    private final Runnable revalidate;
    private final Runnable poll = this::dispatch;
    private boolean registered;
    private boolean resumed;
    private boolean closed;
    private long generation;
    private long lastDispatch = -COALESCE_MS;
    private Network validated;

    private final ConnectivityManager.NetworkCallback network = new ConnectivityManager.NetworkCallback() {
        @Override public void onCapabilitiesChanged(Network current, NetworkCapabilities capabilities) {
            boolean reachable = capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
            handler.post(() -> {
                if (closed) return;
                if (reachable && !current.equals(validated)) {
                    validated = current;
                    schedule();
                } else if (!reachable && current.equals(validated)) {
                    validated = null;
                }
            });
        }

        @Override public void onLost(Network old) {
            handler.post(() -> { if (!closed && old.equals(validated)) validated = null; });
        }
    };

    PilotAuthLifecycle(FragmentActivity activity, Runnable revalidate) {
        this.activity = activity;
        this.revalidate = revalidate;
        connectivity = activity.getSystemService(ConnectivityManager.class);
        activity.getLifecycle().addObserver(this);
        if (connectivity != null) {
            try {
                connectivity.registerDefaultNetworkCallback(network);
                registered = true;
            } catch (SecurityException | IllegalArgumentException ignored) {
                // Foreground entry and the timed recheck still protect the active session.
            }
        }
    }

    boolean isForeground() {
        return resumed && !closed;
    }

    long generation() { return generation; }

    @Override public void onResume(LifecycleOwner owner) {
        generation++;
        resumed = true;
        schedule();
    }

    @Override public void onPause(LifecycleOwner owner) {
        generation++;
        resumed = false;
        handler.removeCallbacks(poll);
    }

    private void schedule() {
        if (!isForeground()) return;
        handler.removeCallbacks(poll);
        long delay = Math.max(0, COALESCE_MS - (SystemClock.elapsedRealtime() - lastDispatch));
        handler.postDelayed(poll, delay);
    }

    private void dispatch() {
        if (!isForeground()) return;
        lastDispatch = SystemClock.elapsedRealtime();
        revalidate.run();
        handler.postDelayed(poll, FOREGROUND_INTERVAL_MS);
    }

    @Override public void close() {
        closed = true;
        handler.removeCallbacksAndMessages(null);
        activity.getLifecycle().removeObserver(this);
        if (registered) {
            connectivity.unregisterNetworkCallback(network);
            registered = false;
        }
    }
}
