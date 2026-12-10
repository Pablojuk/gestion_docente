package ec.gestiondocente.piloto;

import android.view.WindowManager;

final class PilotPlugins {
    static void register(MainActivity activity) {
        activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        activity.registerPlugin(PilotAuthPlugin.class);
        activity.registerPlugin(PilotAuthorizedStoragePlugin.class);
    }
}
