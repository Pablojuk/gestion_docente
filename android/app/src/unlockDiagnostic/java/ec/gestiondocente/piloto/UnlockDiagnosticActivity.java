package ec.gestiondocente.piloto;

import android.os.Bundle;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

public final class UnlockDiagnosticActivity extends AppCompatActivity {
    private PilotNativeUnlock unlock;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        unlock = new PilotNativeUnlock(this, () -> "diagnostico-criptografico-sintetico-v1");
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        ViewCompat.setOnApplyWindowInsetsListener(content, (view, insets) -> {
            var safe = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            view.setPadding(pad + safe.left, pad + safe.top, pad + safe.right, pad + safe.bottom);
            return insets;
        });
        TextView result = new TextView(this);
        result.setText("Prueba de Android Keystore con datos sintéticos");
        content.addView(result);
        Button check = new Button(this);
        check.setText("Consultar método");
        check.setOnClickListener(view -> result.setText(display(unlock.availability())));
        content.addView(check);
        Button open = new Button(this);
        open.setText("Probar desbloqueo");
        open.setOnClickListener(view -> unlock.request(status -> result.setText(display(status))));
        content.addView(open);
        Button status = new Button(this);
        status.setText("Consultar estado");
        status.setOnClickListener(view -> result.setText(display(unlock.status())));
        content.addView(status);
        Button lock = new Button(this);
        lock.setText("Bloquear");
        lock.setOnClickListener(view -> {
            unlock.lock();
            result.setText(display(unlock.status()));
        });
        content.addView(lock);
        setContentView(content);
    }

    private static String display(String status) {
        return switch (status) {
            case "biometric" -> "Biometría fuerte disponible";
            case "credential" -> "Credencial segura disponible";
            case "unlocked" -> "Prueba criptográfica completada";
            case "cancelled" -> "Desbloqueo cancelado";
            case "locked" -> "Bloqueado";
            case "lockout" -> "Método bloqueado por Android";
            case "keyUnavailable" -> "La clave no está disponible";
            case "noCredential" -> "Configura una credencial segura";
            case "busy" -> "Continúa en el diálogo de Android";
            default -> "Método no disponible";
        };
    }

    @Override protected void onDestroy() {
        unlock.close();
        super.onDestroy();
    }
}
