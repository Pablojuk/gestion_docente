package ec.gestiondocente.piloto;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private Runnable attendanceInteraction = () -> {};

    void attendanceInteraction(Runnable action) { attendanceInteraction = action; }

    @Override public void onUserInteraction() {
        super.onUserInteraction();
        attendanceInteraction.run();
    }

    @Override public void onCreate(Bundle savedInstanceState) {
        PilotPlugins.register(this);
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            getWindow().setNavigationBarColor(Color.rgb(48, 37, 70));
        }
        applyTextScale(getResources().getConfiguration());
    }

    @Override public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        applyTextScale(configuration);
    }

    private void applyTextScale(Configuration configuration) {
        if (getBridge() != null) {
            getBridge().getWebView().getSettings().setTextZoom(Math.round(configuration.fontScale * 100));
        }
    }
}
