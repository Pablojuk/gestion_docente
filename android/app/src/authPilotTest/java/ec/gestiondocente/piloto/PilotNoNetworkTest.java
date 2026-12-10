package ec.gestiondocente.piloto;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;

import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public final class PilotNoNetworkTest {
    @Test public void firstSignInRequiresSupabase() throws Exception {
        PilotAuthSession session = new PilotAuthSession(PilotAuthSessionTest.context());
        JSONObject result = session.signIn("mobile-qa-one@example.test", "unusable-input");
        assertEquals("unavailable", result.getString("status"));
        assertFalse(result.has("identity"));
        assertEquals("signedOut", session.validate().getString("status"));
    }
}
