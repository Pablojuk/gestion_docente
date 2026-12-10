package ec.gestiondocente.piloto;

final class PilotPlugins {
    static void register(MainActivity activity) {
        activity.registerPlugin(AttendanceLocalPlugin.class);
    }
}
