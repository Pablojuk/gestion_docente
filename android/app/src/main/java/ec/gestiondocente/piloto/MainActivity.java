package ec.gestiondocente.piloto;

import android.content.res.Configuration;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        PilotPlugins.register(this);
        super.onCreate(savedInstanceState);
        applyTextScale(getResources().getConfiguration());
    }

    @Override public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        applyTextScale(configuration);
    }

    private void applyTextScale(Configuration configuration) {
        getBridge().getWebView().getSettings().setTextZoom(Math.round(configuration.fontScale * 100));
    }
}
