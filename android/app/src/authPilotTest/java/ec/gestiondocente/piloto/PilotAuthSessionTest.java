package ec.gestiondocente.piloto;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONObject;
import org.junit.BeforeClass;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;

@RunWith(AndroidJUnit4.class)
public final class PilotAuthSessionTest {
    private static JSONObject accounts;

    @BeforeClass public static void loadFixture() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        File file = new File(context.getNoBackupFilesDir(), "ci-auth-fixture.json");
        try (Reader reader = new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8)) {
            StringBuilder contents = new StringBuilder();
            char[] buffer = new char[512];
            int count;
            while ((count = reader.read(buffer)) != -1) contents.append(buffer, 0, count);
            accounts = new JSONObject(contents.toString());
        } finally {
            if (file.exists()) assertTrue(file.delete());
        }
    }

    @Test public void authorizesOnlyOwnAssignmentAndAllowsChangingAccounts() throws Exception {
        PilotAuthSession session = new PilotAuthSession();
        assertEquals("signedOut", session.validate().getString("status"));
        JSONObject first = accounts.getJSONObject("one");
        JSONObject second = accounts.getJSONObject("two");
        assertIdentity(signIn(session, first), first, "mobile-assignment-one");
        assertEquals("signOutFirst", signIn(session, second).getString("status"));
        assertTrue(session.signOut().getBoolean("remoteClosed"));
        assertEquals("signedOut", session.validate().getString("status"));
        assertIdentity(signIn(session, second), second, "mobile-assignment-two");
        assertTrue(session.signOut().getBoolean("remoteClosed"));
    }

    @Test public void rejectsInvalidPasswordAndValidAccountWithoutRole() throws Exception {
        PilotAuthSession session = new PilotAuthSession();
        assertEquals("credentials", session.signIn(accounts.getJSONObject("one").getString("email"),
            "incorrect-test-password").getString("status"));
        assertEquals("revoked", signIn(session, accounts.getJSONObject("no-role")).getString("status"));
        assertFalse(session.validate().has("identity"));
    }

    @Test public void issuesAndVerifiesPermitWithKeystoreAndRealSupabase() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        PilotAuthSession session = new PilotAuthSession();
        assertEquals("blocked", session.requestOfflinePermit(context).getString("status"));
        JSONObject account = accounts.getJSONObject("one");
        assertIdentity(signIn(session, account), account, "mobile-assignment-one");
        JSONObject receipt = session.requestOfflinePermit(context);
        assertEquals("verified", receipt.getString("status"));
        assertTrue(receipt.getLong("expiresAt") > System.currentTimeMillis() / 1000L);
        assertFalse(receipt.has("permit"));
        assertFalse(receipt.has("accessToken"));
        assertTrue(session.signOut().getBoolean("remoteClosed"));
        assertEquals("blocked", session.requestOfflinePermit(context).getString("status"));
    }

    @Test public void doesNotRegisterTheStorageBridgeInTheAuthApk() {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                assertNotNull(activity.getBridge().getPlugin("PilotAuth"));
                assertNull(activity.getBridge().getPlugin("AttendanceLocal"));
            });
        }
    }

    private static JSONObject signIn(PilotAuthSession session, JSONObject account) throws Exception {
        return session.signIn(account.getString("email"), account.getString("password"));
    }

    private static void assertIdentity(JSONObject result, JSONObject account, String assignment) throws Exception {
        assertEquals("online", result.getString("status"));
        assertFalse(result.has("accessToken"));
        JSONObject identity = result.getJSONObject("identity");
        assertEquals(account.getString("userId"), identity.getString("userId"));
        assertEquals("docente", identity.getString("role"));
        assertEquals("Institución sintética M2.3", identity.getJSONObject("institution").getString("name"));
        assertEquals(1, identity.getJSONArray("assignments").length());
        assertEquals(assignment, identity.getJSONArray("assignments").getJSONObject(0).getString("id"));
    }
}
