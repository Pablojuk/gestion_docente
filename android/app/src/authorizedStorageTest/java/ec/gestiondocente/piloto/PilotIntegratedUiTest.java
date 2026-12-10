package ec.gestiondocente.piloto;

import static org.junit.Assert.*;

import android.app.KeyguardManager;
import android.content.Context;
import android.os.SystemClock;

import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Locale;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

@RunWith(AndroidJUnit4.class)
public final class PilotIntegratedUiTest {
    private static final String NOTE = "synthetic-m23-h-ui-draft";
    private static final String ACADEMIC = "document.querySelector('[data-testid=pilot-academic]')";
    private static final String START = "Inicia sesión con tu cuenta sintética.";
    private static final String UNLOCK = "Desbloquear con Android";

    @Test public void loginCancelSaveAndBackgroundFromTheForm() throws Exception {
        Context context = PilotAuthSessionTest.context();
        JSONObject accounts = readAccounts(context);
        String pin = PilotUnlockTest.readFixturePin(context);
        unlockDeviceIfNeeded(context, pin);
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity, "session", START);
            JSONObject account = accounts.getJSONObject("two");
            login(activity, account.getString("email"), "wrong-password-for-synthetic-account");
            status(activity, "session", "El correo o la contraseña son incorrectos.");
            JSONObject noRole = accounts.getJSONObject("no-role");
            login(activity, noRole.getString("email"), noRole.getString("password"));
            status(activity, "session", "Esta cuenta no tiene permisos de docente en el piloto.");
            login(activity, account.getString("email"), account.getString("password"));
            status(activity, "session", "Sesión verificada en el servidor.");
            click(activity, "Obtener autorización sin conexión");
            status(activity, "permit", "Autorización sin conexión vigente.");

            confirm(activity, null);
            status(activity, "storage", "Desbloqueo cancelado.");
            assertProtectedContentAbsent(activity);
            activity.recreate();
            status(activity, "session", "Sesión recuperada y verificada.");
            open(activity, pin);
            click(activity, "Asistencia sintética 2");
            await(activity, "Boolean(document.querySelector('#screen-title') && document.querySelector('select'))",
                "attendance editor");
            evaluate(activity, """
                (() => {
                    const field = document.querySelector('select');
                    field.value = 'FJ';
                    field.dispatchEvent(new Event('change', { bubbles: true }));
                })()
                """);
            await(activity, "Boolean(document.querySelector('textarea'))", "observation field");
            evaluate(activity, String.format(Locale.ROOT, """
                (() => {
                    const field = document.querySelector('textarea');
                    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, %s);
                    field.dispatchEvent(new Event('input', { bubbles: true }));
                })()
                """, JSONObject.quote(NOTE)));
            click(activity, "Guardar borrador");
            status(activity, "storage", "Borrador guardado en este dispositivo.");

            activity.moveToState(Lifecycle.State.CREATED);
            activity.moveToState(Lifecycle.State.RESUMED);
            status(activity, "storage", "Aplicación bloqueada.");
            assertProtectedContentAbsent(activity);
            assertNoSecretInWebView(activity, account.getString("password"));
            String logs = PilotUnlockTest.shell("logcat -d -v raw --pid=" + android.os.Process.myPid());
            assertFalse(logs.contains(NOTE));
            assertFalse(logs.contains(pin));
            assertFalse(logs.contains(account.getString("password")));
        }
    }

    @Test public void recoversDraftInNewProcessWithoutServerAndHidesItAtTimeout() throws Exception {
        String pin = PilotUnlockTest.readFixturePin(PilotAuthSessionTest.context());
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity, "session", "El servidor está fuera de alcance.");
            status(activity, "permit", "Autorización sin conexión vigente.");
            assertProtectedContentAbsent(activity);
            open(activity, pin);
            click(activity, "Asistencia sintética 2");
            status(activity, "storage", "Borrador recuperado.");
            await(activity, "document.querySelector('select')?.value === 'FJ' && document.querySelector('textarea')?.value === "
                + JSONObject.quote(NOTE), "encrypted draft restored without server");
            await(activity, ACADEMIC + " === null", "automatic removal of attendance at the native deadline", 65_000);
            status(activity, "storage", "Aplicación bloqueada.");
            assertProtectedContentAbsent(activity);
        }
    }

    @Test public void revalidatesAfterReconnectThenRevokesChangesAccountAndSignsOut() throws Exception {
        Context context = PilotAuthSessionTest.context();
        JSONObject accounts = readAccounts(context);
        String pin = PilotUnlockTest.readFixturePin(context);
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity, "session", "Sesión recuperada y verificada.");
            status(activity, "permit", "Autorización sin conexión vigente.");
            open(activity, pin);
            click(activity, "Asistencia sintética 2");
            status(activity, "storage", "Borrador recuperado.");
            // Close the actual Supabase session with its native credential. Nothing is read in JavaScript.
            var saved = new PilotSessionVault(context).read();
            assertNotNull(saved);
            PilotAuthSession.request("/logout-refresh", null,
                new JSONObject().put("refreshToken", saved.refreshToken()));
            status(activity, "session", "La sesión fue revocada. Vuelve a iniciar sesión.", 40_000);
            assertProtectedContentAbsent(activity);
            status(activity, "permit", "Sin autorización para trabajar sin conexión.");

            JSONObject second = accounts.getJSONObject("two");
            login(activity, second.getString("email"), second.getString("password"));
            status(activity, "session", "Sesión verificada en el servidor.");
            click(activity, "Obtener autorización sin conexión");
            status(activity, "permit", "Autorización sin conexión vigente.");
            open(activity, pin);
            click(activity, "Asistencia sintética 2");
            status(activity, "storage", "Borrador recuperado.");
            click(activity, "Cambiar de cuenta");
            assertProtectedContentAbsent(activity);
            status(activity, "session", START);

            JSONObject first = accounts.getJSONObject("one");
            login(activity, first.getString("email"), first.getString("password"));
            status(activity, "session", "Sesión verificada en el servidor.");
            assertProtectedContentAbsent(activity);
            click(activity, "Cerrar sesión");
            status(activity, "session", START);
            assertProtectedContentAbsent(activity);
            status(activity, "permit", "Sin autorización para trabajar sin conexión.");
        }
    }

    @Test public void warnsAndExpiresUsingAnActuallySignedShortGrant() throws Exception {
        JSONObject account = readAccounts(PilotAuthSessionTest.context()).getJSONObject("two");
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity, "session", START);
            login(activity, account.getString("email"), account.getString("password"));
            status(activity, "session", "Sesión verificada en el servidor.");
            click(activity, "Obtener autorización sin conexión");
            status(activity, "permit", "La autorización sin conexión está próxima a vencer.");
            status(activity, "permit", "La autorización sin conexión venció.", 35_000);
            assertProtectedContentAbsent(activity);
            assertEquals("true", evaluate(activity, "![...document.querySelectorAll('button')].some(b => b.textContent === "
                + JSONObject.quote(UNLOCK) + ")"));
            click(activity, "Cerrar sesión");
            status(activity, "session", START);
        }
    }

    @Test public void writesOfficialSessionAndSavesSecondClassOfflineDraft() throws Exception {
        Context context = PilotAuthSessionTest.context();
        JSONObject accounts = readAccounts(context);
        JSONObject teacher = accounts.getJSONObject("academic");
        String pin = PilotUnlockTest.readFixturePin(context);
        unlockDeviceIfNeeded(context, pin);
        assertTrue(new PilotAuthSession(context).signOut().getBoolean("localInvalidated"));
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity, "session", START);
            login(activity, teacher.getString("email"), teacher.getString("password"));
            status(activity, "session", "Sesión verificada en el servidor.");
            click(activity, "Obtener autorización sin conexión");
            status(activity, "permit", "Autorización sin conexión vigente.");
            open(activity, pin);
            String area = "document.querySelector('[aria-label=\"Horario académico Android\"]')";
            evaluate(activity, """
                (() => {
                    const input = document.querySelector('input[type=date]');
                    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, %s);
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                })()
                """.formatted(JSONObject.quote(accounts.getString("academicDate"))));
            click(activity, "Consultar horario");
            status(activity, "timetable", "Horario consultado.");
            await(activity, area + ".querySelectorAll('article').length === 2 && "
                + area + ".textContent.includes('Recreo QA')", "two assigned consecutive classes and break");
            click(activity, "Abrir clase 1");
            status(activity, "timetable", "Clase consultada.");
            setMark(activity, "FI");
            click(activity, "Guardar borrador de clase");
            status(activity, "timetable", "Borrador local guardado.");
            click(activity, "Enviar registro al servidor");
            status(activity, "timetable", "Registro confirmado por el servidor.");
            await(activity, area + ".textContent.includes('Sesión oficial registrada')", "server session");
            click(activity, "Abrir clase 2");
            status(activity, "timetable", "Clase consultada.");
            setMark(activity, "FJ");
            click(activity, "Guardar borrador de clase");
            status(activity, "timetable", "Borrador local guardado.");
            assertNoSecretInWebView(activity, teacher.getString("password"));
        }
    }

    @Test public void recoversContextualDraftAfterForceStopWithoutGateway() throws Exception {
        String pin = PilotUnlockTest.readFixturePin(PilotAuthSessionTest.context());
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity, "session", "El servidor está fuera de alcance.");
            assertProtectedContentAbsent(activity);
            open(activity, pin);
            String button = "[...document.querySelectorAll('button')].find(b => b.textContent.includes('Recuperar borrador')"
                + " && b.textContent.includes('Hora 2'))";
            await(activity, "Boolean(" + button + ")", "protected contextual draft");
            evaluate(activity, "(" + button + ").click()");
            status(activity, "timetable", "Borrador local recuperado.");
            await(activity, "document.querySelector('select[aria-label=\"Marca de Prueba, Estudiante\"]')?.value === 'FJ'"
                + " && [...document.querySelectorAll('button')].some(b => b.textContent === 'Enviar registro al servidor' && b.disabled)",
                "draft available offline and server write blocked");
            click(activity, "Bloquear aplicación");
            assertProtectedContentAbsent(activity);
        }
    }

    @Test public void acceptsConfirmedEmailAndRecoveredPasswordWithoutOpeningOtherDrafts() throws Exception {
        Context context = PilotAuthSessionTest.context();
        JSONObject teacher = readAccounts(context).getJSONObject("academic-peer");
        String pin = PilotUnlockTest.readFixturePin(context);
        assertTrue(new PilotAuthSession(context).signOut().getBoolean("localInvalidated"));
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity, "session", START);
            login(activity, teacher.getString("email"), teacher.getString("password"));
            status(activity, "session", "Sesión verificada en el servidor.");
            click(activity, "Obtener autorización sin conexión");
            status(activity, "permit", "Autorización sin conexión vigente.");
            open(activity, pin);
            await(activity, "document.body.textContent.includes('Sin borradores de clase guardados.')",
                "other user's draft index was queried and isolated");
            assertEquals("true", evaluate(activity,
                "![...document.querySelectorAll('button')].some(b => b.textContent.includes('Recuperar borrador'))"));
            click(activity, "Cerrar sesión");
            status(activity, "session", START);
        }
    }

    private static void setMark(ActivityScenario<MainActivity> activity, String mark) throws Exception {
        await(activity, "Boolean(document.querySelector('select[aria-label=\"Marca de Prueba, Estudiante\"]:enabled')) && "
            + "Boolean(document.querySelector('select[aria-label=\"Marca de Prueba, Futura\"]:disabled'))",
            "editable date scope and exclusion before enrollment");
        evaluate(activity, """
            (() => {
                const field = document.querySelector('select[aria-label="Marca de Prueba, Estudiante"]');
                field.value = %s;
                field.dispatchEvent(new Event('change', { bubbles: true }));
            })()
            """.formatted(JSONObject.quote(mark)));
    }

    private static void unlockDeviceIfNeeded(Context context, String pin) throws Exception {
        var keyguard = context.getSystemService(KeyguardManager.class);
        if (keyguard.isKeyguardLocked()) {
            PilotUnlockTest.shell("wm dismiss-keyguard");
            if (keyguard.isKeyguardLocked()) {
                PilotUnlockTest.waitForCredentialInput(new CompletableFuture<>());
                SystemClock.sleep(300);
                PilotUnlockTest.enterPin(pin);
            }
        }
        long limit = SystemClock.elapsedRealtime() + 8_000;
        while (keyguard.isKeyguardLocked() && SystemClock.elapsedRealtime() < limit) SystemClock.sleep(100);
        assertFalse("The system keyguard must be dismissed", keyguard.isKeyguardLocked());
    }

    private static void login(ActivityScenario<MainActivity> activity, String email, String password) throws Exception {
        await(activity, "Boolean(document.querySelector('button[type=submit]:enabled'))", "login form enabled");
        evaluate(activity, String.format(Locale.ROOT, """
            (() => {
                const form = document.querySelector('input[name=email]').form;
                form.elements.email.value = %s;
                form.elements.password.value = %s;
                form.requestSubmit();
            })()
            """, JSONObject.quote(email), JSONObject.quote(password)));
    }

    private static void confirm(ActivityScenario<MainActivity> activity, String pin) throws Exception {
        click(activity, UNLOCK);
        try {
            PilotUnlockTest.waitForCredentialInput(new CompletableFuture<>());
        } catch (AssertionError missing) {
            String state = evaluate(activity, "document.querySelector('[data-testid=pilot-storage]')?.textContent");
            throw new AssertionError("No apareció la credencial Android. Estado de interfaz: " + state, missing);
        }
        if (pin == null) {
            PilotUnlockTest.shell("input keyevent 4");
        } else {
            SystemClock.sleep(300);
            PilotUnlockTest.enterPin(pin);
        }
    }

    private static void open(ActivityScenario<MainActivity> activity, String pin) throws Exception {
        confirm(activity, pin);
        await(activity, ACADEMIC + " !== null || document.querySelector('[data-testid=pilot-storage]')?.textContent.startsWith('Protección preparada')",
            "protected storage or initial key-envelope confirmation");
        if (!"true".equals(evaluate(activity, ACADEMIC + " !== null"))) confirm(activity, pin);
        status(activity, "storage", "Almacenamiento autorizado.");
    }

    private static void assertProtectedContentAbsent(ActivityScenario<MainActivity> activity) throws Exception {
        await(activity, ACADEMIC + " === null && !document.querySelector('textarea')", "academic content cleared");
    }

    private static void assertNoSecretInWebView(ActivityScenario<MainActivity> activity, String password) throws Exception {
        assertEquals("true", evaluate(activity, String.format(Locale.ROOT, """
            (() => {
                const value = document.documentElement.outerHTML + JSON.stringify(localStorage) + JSON.stringify(sessionStorage);
                return !value.includes(%s) && !value.includes(%s)
                    && !/eyJ[A-Za-z0-9_-]+[.][A-Za-z0-9_-]+[.][A-Za-z0-9_-]+/.test(value);
            })()
            """, JSONObject.quote(password), JSONObject.quote(NOTE))));
    }

    private static JSONObject readAccounts(Context context) throws Exception {
        File fixture = new File(context.getNoBackupFilesDir(), "ci-auth-fixture.json");
        try {
            return new JSONObject(new String(Files.readAllBytes(fixture.toPath()), StandardCharsets.UTF_8));
        } finally {
            assertTrue(fixture.delete());
        }
    }

    private static void status(ActivityScenario<MainActivity> activity, String area, String value) throws Exception {
        status(activity, area, value, 20_000);
    }

    private static void status(ActivityScenario<MainActivity> activity, String area, String value, long timeout) throws Exception {
        await(activity, "document.querySelector('[data-testid=pilot-" + area + "]')?.textContent.trim() === "
            + JSONObject.quote(value), area + " shows " + value, timeout);
    }

    private static void click(ActivityScenario<MainActivity> activity, String label) throws Exception {
        String find = "Array.from(document.querySelectorAll('button')).find(b => !b.disabled && b.textContent.trim() === "
            + JSONObject.quote(label) + ")";
        await(activity, "Boolean(" + find + ")", "enabled button " + label);
        evaluate(activity, "(" + find + ").click()");
    }

    private static void await(ActivityScenario<MainActivity> activity, String expression, String description)
            throws Exception {
        await(activity, expression, description, 20_000);
    }

    private static void await(ActivityScenario<MainActivity> activity, String expression, String description, long timeout)
            throws Exception {
        long limit = SystemClock.elapsedRealtime() + timeout;
        do {
            if ("true".equals(evaluate(activity, expression))) return;
            SystemClock.sleep(150);
        } while (SystemClock.elapsedRealtime() < limit);
        fail(description);
    }

    private static String evaluate(ActivityScenario<MainActivity> activity, String source) throws Exception {
        CompletableFuture<String> result = new CompletableFuture<>();
        activity.onActivity(screen -> screen.getBridge().getWebView().evaluateJavascript(source, result::complete));
        return result.get(5, TimeUnit.SECONDS);
    }
}
