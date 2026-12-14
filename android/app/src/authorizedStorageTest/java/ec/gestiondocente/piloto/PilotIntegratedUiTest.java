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
            click(activity, "Horario");
            click(activity, "Horario académico");
            click(activity, "Actualizar horario académico");
            await(activity, "Boolean(document.querySelector('[aria-label=\"Horario académico descargado\"]'))",
                "downloaded encrypted academic context");
            await(activity, "document.body.textContent.includes('Lengua sintética')", "authorized class");
            click(activity, "Sesiones de prueba M3");
            click(activity, "Calendario");
            await(activity, "Boolean(document.querySelector('.month-grid button[aria-pressed=true]'))", "selected date");
            String day = evaluate(activity, "document.querySelector('.month-grid button[aria-pressed=true]').getAttribute('aria-label')");
            clickLabel(activity, "Asistencia sintética 2");
            click(activity, "Abrir asistencia");
            await(activity, "Boolean(document.querySelector('#pilot-attendance') && !document.querySelector('.bottom-nav'))",
                "full screen attendance editor");
            clickLabel(activity, "Editar estado y observación de Estudiante sintético 1");
            await(activity, "Boolean(document.querySelector('dialog[open]'))", "individual attendance selector");
            PilotUnlockTest.shell("input keyevent 4");
            await(activity, "!document.querySelector('dialog[open]') && !!document.querySelector('#pilot-attendance')",
                "Android Back closes the selector first");

            await(activity, "document.querySelector('[data-testid=pilot-quick-mark]')?.dataset.mark === 'P'",
                "P restored from the previously saved storage fixture");
            for (String state : new String[]{"FI", "AT", "FJ", "P"}) {
                evaluate(activity, "document.querySelector('[data-testid=pilot-quick-mark]').click()");
                await(activity, "document.querySelector('[data-testid=pilot-quick-mark]')?.dataset.mark === " +
                    JSONObject.quote(state), "quick mark " + state);
            }
            editObservation(activity);
            await(activity, "Boolean(document.querySelector('textarea'))", "observation field");
            activity.onActivity(current -> current.getBridge().getWebView().getSettings().setTextZoom(145));
            await(activity, "document.documentElement.scrollWidth <= innerWidth && " +
                "document.querySelector('.attendance-actions button').getBoundingClientRect().height >= 48",
                "attendance fits enlarged text with accessible save control");
            evaluate(activity, String.format(Locale.ROOT, """
                (() => {
                    const field = document.querySelector('textarea');
                    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, %s);
                    field.dispatchEvent(new Event('input', { bubbles: true }));
                })()
                """, JSONObject.quote(NOTE)));
            click(activity, "Aplicar a este estudiante");
            click(activity, "Guardar borrador");
            status(activity, "storage", "Borrador guardado en este dispositivo.");
            clickLabel(activity, "Cerrar asistencia");
            await(activity, "document.activeElement?.textContent.includes('Asistencia sintética 2') && " +
                "JSON.stringify(document.querySelector('.month-grid button[aria-pressed=true]')?.getAttribute('aria-label')) === " +
                JSONObject.quote(day), "X restores calendar date, view and focus");
            clickLabel(activity, "Asistencia sintética 2");
            click(activity, "Abrir asistencia");
            status(activity, "storage", "Borrador recuperado.");
            PilotUnlockTest.shell("input keyevent 4");
            await(activity, "Boolean(document.querySelector('.month-grid button[aria-pressed=true]'))",
                "Android Back returns to the calendar");
            clickLabel(activity, "Asistencia sintética 2");
            click(activity, "Abrir asistencia");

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
            var idle = PilotAuthorizedStorageTest.controlledUnlockClock(activity);
            open(activity, pin);
            clickLabel(activity, "Asistencia sintética 2");
            click(activity, "Abrir asistencia");
            status(activity, "storage", "Borrador recuperado.");
            await(activity, "document.querySelector('[data-testid=pilot-quick-mark]')?.dataset.mark === 'FJ'",
                "FJ restored from the encrypted draft");
            clickLabel(activity, "Editar estado y observación de Estudiante sintético 1");
            await(activity, "document.querySelector('input[name=mark]:checked')?.value === 'FJ' && " +
                "document.querySelector('textarea')?.value === " + JSONObject.quote(NOTE), "encrypted draft restored without server");
            clickLabel(activity, "Cerrar selector");
            clickLabel(activity, "Cerrar asistencia");
            click(activity, "Horario");
            click(activity, "Horario académico");
            await(activity, "document.body.textContent.includes('Lengua sintética')",
                "authorized academic context restored offline");
            click(activity, "Sesiones de prueba M3");
            idle.addAndGet(PilotNativeUnlock.STORAGE_IDLE_MS);
            await(activity, ACADEMIC + " === null", "automatic removal of attendance at the native deadline");
            status(activity, "storage", "Aplicación bloqueada.");
            assertProtectedContentAbsent(activity);
        }
    }

    @Test public void mobileQueueRetriesAndConfirmsAfterLostResponse() throws Exception {
        Context context = PilotAuthSessionTest.context();
        JSONObject account = readAccounts(context).getJSONObject("two");
        String pin = PilotUnlockTest.readFixturePin(context);
        unlockDeviceIfNeeded(context, pin);
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity, "session", START);
            login(activity, account.getString("email"), account.getString("password"));
            status(activity, "session", "Sesión verificada en el servidor.");
            click(activity, "Obtener autorización sin conexión");
            status(activity, "permit", "Autorización sin conexión vigente.");
            open(activity, pin);
            click(activity, "Horario");
            click(activity, "Horario académico");
            click(activity, "Actualizar horario académico");
            await(activity, "document.body.textContent.includes('Lengua sintética')", "academic occurrence");
            evaluate(activity, "document.querySelector('button .session-text strong')?.closest('button')?.click()");
            click(activity, "Abrir asistencia académica");
            await(activity, "Boolean(document.querySelector('#pilot-attendance'))", "authenticated context opens the editor");
            await(activity, "Boolean(document.querySelector('[data-mark=AT]'))", "official initial revision and mark");
            evaluate(activity, "document.querySelector('[data-mark=AT]').click()");
            await(activity, "Boolean(document.querySelector('[data-mark=FJ]'))", "explicit local change");
            click(activity, "Guardar solo como borrador");
            status(activity, "storage", "Borrador guardado");
            click(activity, "Guardar asistencia");
            await(activity, "document.body.textContent.includes('Asistencia confirmada')", "verified server receipt", 50_000);
            await(activity, "document.body.textContent.includes('· Oficial')", "official row after receipt");
            clickLabel(activity, "Cerrar asistencia");
            click(activity, "Perfil");
            click(activity, "Cerrar sesión");
            status(activity, "session", START);
        }
    }

    @Test public void gradeDraftQueuesAndUpdatesTheOfficialNotebook() throws Exception {
        Context context = PilotAuthSessionTest.context();
        JSONObject account = readAccounts(context).getJSONObject("two");
        String pin = PilotUnlockTest.readFixturePin(context);
        unlockDeviceIfNeeded(context,pin);
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity,"session",START);
            login(activity,account.getString("email"),account.getString("password"));
            status(activity,"session","Sesión verificada en el servidor.");
            click(activity,"Obtener autorización sin conexión");
            status(activity,"permit","Autorización sin conexión vigente.");
            open(activity,pin);
            click(activity,"Notas");
            String assignment = "Array.from(document.querySelectorAll('select')).find(s=>[...s.options].some(o=>o.value==='m6-assignment'))";
            await(activity,"Boolean("+assignment+")","authorized gradebook assignment");
            evaluate(activity,"(()=>{const s="+assignment+"; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'m6-assignment'); s.dispatchEvent(new Event('change',{bubbles:true}))})()");
            String term = "Array.from(document.querySelectorAll('select')).find(s=>[...s.options].some(o=>o.value==='m42-trim'))";
            await(activity,"Boolean("+term+")","terms in the permitted assignment");
            evaluate(activity,"(()=>{const s="+term+"; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'m42-trim'); s.dispatchEvent(new Event('change',{bubbles:true}))})()");
            await(activity,"Boolean(document.querySelector('input[inputmode=decimal]'))","editable grade input");
            evaluate(activity,"""
                (()=>{const input=document.querySelector('input[inputmode=decimal]');
                      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'7.50');
                      input.dispatchEvent(new Event('input',{bubbles:true}));})()
                """);
            click(activity,"Guardar solo como borrador");
            await(activity,"document.body.textContent.includes('Borrador cifrado guardado')","grade draft saved");
            click(activity,"Guardar calificaciones");
            await(activity,"document.body.textContent.includes('Calificaciones confirmadas')","transactional grade receipt",35_000);
            click(activity,"Perfil");
            click(activity,"Cerrar sesión");
            status(activity,"session",START);
        }
    }

    @Test public void gradesRecoverOfflineAndDetectTwoSuccessiveWebChanges() throws Exception {
        Context context = PilotAuthSessionTest.context();
        JSONObject account = readAccounts(context).getJSONObject("two");
        String pin = PilotUnlockTest.readFixturePin(context);
        unlockDeviceIfNeeded(context,pin);
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity,"session",START);
            login(activity,account.getString("email"),account.getString("password"));
            status(activity,"session","Sesión verificada en el servidor.");
            click(activity,"Obtener autorización sin conexión");
            status(activity,"permit","Autorización sin conexión vigente.");
            open(activity,pin);
            click(activity,"Notas");
            select(activity,"m6-assignment");
            select(activity,"m42-trim");
            select(activity,"m6-student-2");
            expectFirstGrade(activity,"");
            gradeBarrier(context,"downloaded");

            editFirstGrade(activity,"9.10");
            click(activity,"Guardar solo como borrador");
            awaitText(activity,"Borrador cifrado guardado");
            click(activity,"Guardar calificaciones");
            await(activity,"/Pendiente de sincronización|Sincronizando|Error recuperable/.test(document.body.textContent)",
                "encrypted operation pending without the gateway");
            activity.recreate();
            open(activity,pin);
            click(activity,"Notas");
            expectFirstGrade(activity,"9,10");
            await(activity,"[...document.querySelectorAll('select')].some(s=>s.value==='m6-student-2')",
                "the encrypted workspace restores the previous student");
            gradeBarrier(context,"queued");

            reviewGrade(activity,"Sin registro","9,10","5,25");
            gradeBarrier(context,"comparing");
            applyGradeChoice(activity);
            reviewGrade(activity,"5,25","9,10","5,75");
            gradeBarrier(context,"compared-again");
            applyGradeChoice(activity);
            awaitText(activity,"Calificaciones confirmadas");
            expectFirstGrade(activity,"9,10");

            select(activity,"m6-student-3");
            editFirstGrade(activity,"8.25");
            click(activity,"Guardar solo como borrador");
            awaitText(activity,"Borrador cifrado guardado");
            gradeBarrier(context,"draft");
            click(activity,"Actualizar cuaderno");
            awaitText(activity,"Borrador de la revisión 7");
            click(activity,"Guardar solo como borrador");
            awaitText(activity,"Borrador cifrado guardado");
            awaitText(activity,"Borrador de la revisión 7");
            click(activity,"Guardar calificaciones");
            reviewGrade(activity,"Sin registro","8,25","4,25");
            click(activity,"Conservar versión oficial");
            awaitText(activity,"Versión oficial conservada");
            expectFirstGrade(activity,"4,25");
            click(activity,"Perfil");
            click(activity,"Cerrar sesión");
            status(activity,"session",START);
        }
    }

    private static void select(ActivityScenario<MainActivity> activity, String option) throws Exception {
        String element = "[...document.querySelectorAll('select:enabled')].find(s=>[...s.options].some(o=>o.value==="
            + JSONObject.quote(option) + "))";
        await(activity,"Boolean("+element+")","enabled option " + option);
        evaluate(activity,"(()=>{const s="+element+";s.value="+JSONObject.quote(option)
            +";s.dispatchEvent(new Event('change',{bubbles:true}))})()");
    }

    private static void editFirstGrade(ActivityScenario<MainActivity> activity, String value) throws Exception {
        evaluate(activity,String.format(Locale.ROOT,"""
            (()=>{const input=document.querySelector('input[inputmode=decimal]');
                  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,%s);
                  input.dispatchEvent(new Event('input',{bubbles:true}));})()
            """,JSONObject.quote(value)));
    }

    private static void expectFirstGrade(ActivityScenario<MainActivity> activity, String value) throws Exception {
        await(activity,"document.querySelector('input[inputmode=decimal]:enabled')?.value === " + JSONObject.quote(value),
            "first displayed grade is " + value);
    }

    private static void reviewGrade(ActivityScenario<MainActivity> activity, String original, String local, String official)
            throws Exception {
        awaitText(activity,"Conflicto de revisión");
        click(activity,"Revisar sincronización");
        await(activity,"[...document.querySelectorAll('dl')].some(dl=>dl.textContent.includes('Versión oficial') && "
            +"JSON.stringify([...dl.querySelectorAll('dd')].map(d=>d.textContent))==="
            +JSONObject.quote(new org.json.JSONArray(java.util.List.of(original,local,official)).toString())+")",
            "three versions " + original + " / " + local + " / " + official,35_000);
        click(activity,"Consultar comprobante");
        await(activity,"Boolean(document.querySelector('input[type=checkbox]:enabled'))","explicit grade choice");
    }

    private static void applyGradeChoice(ActivityScenario<MainActivity> activity) throws Exception {
        evaluate(activity,"document.querySelector('input[type=checkbox]:enabled').click()");
        click(activity,"Confirmar nueva operación");
    }

    private static void awaitText(ActivityScenario<MainActivity> activity, String text) throws Exception {
        await(activity,"document.body.textContent.includes("+JSONObject.quote(text)+")",text,50_000);
    }

    private static void gradeBarrier(Context context, String phase) throws Exception {
        File dir = context.getNoBackupFilesDir();
        Files.write(new File(dir,"m56-phase").toPath(),phase.getBytes(StandardCharsets.UTF_8));
        File release = new File(dir,"m56-release");
        long limit = SystemClock.elapsedRealtime() + 60_000;
        while (SystemClock.elapsedRealtime() < limit) {
            if (release.isFile() && phase.equals(new String(Files.readAllBytes(release.toPath()),StandardCharsets.UTF_8))) return;
            SystemClock.sleep(100);
        }
        fail("CI did not release grade phase " + phase);
    }

    @Test public void revalidatesAfterReconnectThenRevokesChangesAccountAndSignsOut() throws Exception {
        Context context = PilotAuthSessionTest.context();
        JSONObject accounts = readAccounts(context);
        String pin = PilotUnlockTest.readFixturePin(context);
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            status(activity, "session", "Sesión recuperada y verificada.");
            status(activity, "permit", "Autorización sin conexión vigente.");
            open(activity, pin);
            clickLabel(activity, "Asistencia sintética 2");
            click(activity, "Abrir asistencia");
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
            clickLabel(activity, "Asistencia sintética 2");
            click(activity, "Abrir asistencia");
            status(activity, "storage", "Borrador recuperado.");
            clickLabel(activity, "Cerrar asistencia");
            click(activity, "Perfil");
            click(activity, "Cambiar de cuenta");
            assertProtectedContentAbsent(activity);
            status(activity, "session", START);

            JSONObject first = accounts.getJSONObject("one");
            login(activity, first.getString("email"), first.getString("password"));
            status(activity, "session", "Sesión verificada en el servidor.");
            assertProtectedContentAbsent(activity);
            click(activity, "Perfil");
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
            status(activity, "permit", "La autorización sin conexión venció. Los borradores guardados permanecen cifrados.", 35_000);
            assertProtectedContentAbsent(activity);
            assertEquals("true", evaluate(activity, "![...document.querySelectorAll('button')].some(b => b.textContent === "
                + JSONObject.quote(UNLOCK) + ")"));
            click(activity, "Perfil");
            click(activity, "Cerrar sesión");
            status(activity, "session", START);
        }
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
        PilotUnlockTest.waitForCredentialInput(new CompletableFuture<>());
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

    private static void editObservation(ActivityScenario<MainActivity> activity) throws Exception {
        clickLabel(activity, "Editar estado y observación de Estudiante sintético 1");
        await(activity, "Boolean(document.querySelector('dialog[open] input[value=FJ]'))", "selector of marks");
        evaluate(activity, "document.querySelector('dialog[open] input[value=FJ]').click()");
    }

    private static void clickLabel(ActivityScenario<MainActivity> activity, String label) throws Exception {
        String find = "Array.from(document.querySelectorAll('button')).find(b => !b.disabled && b.getAttribute('aria-label') === " +
            JSONObject.quote(label) + ")";
        await(activity, "Boolean(" + find + ")", "enabled button " + label);
        evaluate(activity, "(" + find + ").click()");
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
