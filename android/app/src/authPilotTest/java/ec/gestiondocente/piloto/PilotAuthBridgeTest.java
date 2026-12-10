package ec.gestiondocente.piloto;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;

import android.util.Log;
import android.webkit.WebView;

import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

@RunWith(AndroidJUnit4.class)
public final class PilotAuthBridgeTest {
    @Test public void initializesPlatformWebView() {
        var instrumentation = InstrumentationRegistry.getInstrumentation();
        instrumentation.runOnMainSync(() -> {
            Log.i("PilotWebViewProbe", "platform constructor entered");
            WebView view = new WebView(instrumentation.getTargetContext());
            view.destroy();
            Log.i("PilotWebViewProbe", "platform constructor returned");
        });
    }

    @Test public void doesNotRegisterTheStorageBridgeInTheAuthApk() throws Exception {
        Log.i("PilotWebViewProbe", "activity launch entered");
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            Log.i("PilotWebViewProbe", "activity launch returned");
            scenario.onActivity(activity -> {
                assertNotNull(activity.getBridge().getPlugin("PilotAuth"));
                assertNull(activity.getBridge().getPlugin("AttendanceLocal"));
            });
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(30);
            while (!"\"function\"".equals(evaluate(scenario, "typeof window.Capacitor?.nativePromise"))
                && System.nanoTime() < deadline) Thread.sleep(100);
            assertEquals("true", evaluate(scenario, """
                Boolean(window.Capacitor?.isPluginAvailable('PilotAuth')
                  && !window.Capacitor.isPluginAvailable('AttendanceLocal'))
                """));
            evaluate(scenario, """
                window.Capacitor.nativePromise('AttendanceLocal', 'open', {})
                  .then(() => { window.pilotBridgeProbe = 'unexpected'; },
                        () => { window.pilotBridgeProbe = 'denied'; });
                """);
            String result;
            do {
                result = evaluate(scenario, "window.pilotBridgeProbe");
                if (!"null".equals(result)) break;
                Thread.sleep(100);
            } while (System.nanoTime() < deadline);
            assertEquals("\"denied\"", result);
            evaluate(scenario, """
                window.Capacitor.nativePromise('PilotAuth', 'requestLocalUnlock',
                  {authenticated:true, status:'unlocked', user:'fake', expiresAt:99999999999})
                    .then(value => { window.pilotLocalProbe = value.status; },
                          () => { window.pilotLocalProbe = 'failed'; });
                """);
            do {
                result = evaluate(scenario, "window.pilotLocalProbe");
                if (!"null".equals(result)) break;
                Thread.sleep(100);
            } while (System.nanoTime() < deadline);
            assertEquals("\"noPermit\"", result);
        }
    }

    private static String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CompletableFuture<String> value = new CompletableFuture<>();
        scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(script, value::complete));
        return value.get(5, TimeUnit.SECONDS);
    }
}
