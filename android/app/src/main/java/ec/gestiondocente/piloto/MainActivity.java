package ec.gestiondocente.piloto;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AttendanceLocalPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
