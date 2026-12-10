package ec.gestiondocente.piloto;

import static java.nio.charset.StandardCharsets.US_ASCII;
import static java.nio.charset.StandardCharsets.UTF_8;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.fail;

import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.BeforeClass;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.util.UUID;

@RunWith(AndroidJUnit4.class)
public final class PilotOfflinePermitTest {
    private static final String USER = "synthetic-teacher";
    private static final String INSTITUTION = "synthetic-school";
    private static final String SESSION = "synthetic-session";
    private static final String DEVICE = "synthetic-device";
    private static final String NONCE = "synthetic-nonce";

    private static KeyPair signer;

    @BeforeClass public static void generateSigner() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        signer = generator.generateKeyPair();
    }

    @Test public void verifiesSignatureAndBindingWithoutNetwork() throws Exception {
        JSONObject claims = claims();
        assertEquals(claims.getLong("exp"), verify(sign(header(), claims)));
    }

    @Test public void rejectsTamperingAndUntrustedHeader() throws Exception {
        String[] parts = sign(header(), claims()).split("\\.");
        String alteredSignature = (parts[2].startsWith("A") ? "B" : "A") + parts[2].substring(1);
        rejects(parts[0] + "." + parts[1] + "." + alteredSignature);
        rejects(parts[0] + "." + encode(claims().put("scope", new JSONArray())) + "." + parts[2]);
        rejects(sign(header().put("alg", "none"), claims()));
        rejects(sign(header().put("alg", "HS256"), claims()));
        rejects(sign(header().put("kid", "unknown"), claims()));
    }

    @Test public void rejectsWrongBindingAndExcessiveLifetime() throws Exception {
        rejectsClaim("iss", "other-issuer");
        rejectsClaim("aud", "other-audience");
        rejectsClaim("env", "other-environment");
        rejectsClaim("sub", "other-user");
        rejectsClaim("institution", "other-institution");
        rejectsClaim("role", "other-role");
        rejectsClaim("session", "other-session");
        rejectsClaim("device", "other-device");
        rejectsClaim("nonce", "other-nonce");
        rejectsClaim("v", 2);
        rejectsClaim("scope", new JSONArray().put("assignment-one").put("assignment-two"));
        JSONObject claims = claims();
        rejects(sign(header(), claims.put("exp", claims.getLong("iat") + PilotOfflinePermit.MAX_AGE_SECONDS + 1)));
        rejects(sign(header(), claims.put("exp", claims.getLong("iat"))));
        long expired = System.currentTimeMillis() / 1000L - 1;
        rejects(sign(header(), claims.put("iat", expired - 60).put("exp", expired)));
    }

    private static JSONObject header() throws Exception {
        return new JSONObject().put("typ", "gd-offline+jwt").put("alg", "RS256")
            .put("kid", PilotOfflinePermit.fingerprint(signer.getPublic().getEncoded()));
    }

    private static JSONObject claims() throws Exception {
        long now = System.currentTimeMillis() / 1000L;
        return new JSONObject().put("v", 1).put("jti", UUID.randomUUID().toString())
            .put("iss", "gd-mobile-pilot-issuer").put("aud", "gd-android-offline").put("env", "gd-isolated-ci")
            .put("sub", USER).put("institution", INSTITUTION).put("role", "docente")
            .put("scope", new JSONArray().put("assignment-one")).put("session", SESSION)
            .put("device", DEVICE).put("nonce", NONCE).put("iat", now).put("exp", now + PilotOfflinePermit.MAX_AGE_SECONDS);
    }

    private static long verify(String compact) throws Exception {
        JSONObject identity = new JSONObject().put("userId", USER).put("role", "docente")
            .put("institution", new JSONObject().put("id", INSTITUTION))
            .put("assignments", new JSONArray().put(new JSONObject().put("id", "assignment-one")));
        return PilotOfflinePermit.verify(compact, signer.getPublic(), identity, SESSION, DEVICE, NONCE);
    }

    private static void rejectsClaim(String name, Object wrongValue) throws Exception {
        rejects(sign(header(), claims().put(name, wrongValue)));
    }

    private static void rejects(String compact) throws Exception {
        try {
            verify(compact);
            fail("El verificador aceptó un permiso inválido");
        } catch (GeneralSecurityException expected) {
            // The verifier rejected the token before reporting its expiry.
        }
    }

    private static String sign(JSONObject header, JSONObject claims) throws Exception {
        String content = encode(header) + "." + encode(claims);
        Signature signature = Signature.getInstance("SHA256withRSA");
        signature.initSign(signer.getPrivate());
        signature.update(content.getBytes(US_ASCII));
        return content + "." + PilotOfflinePermit.encode(signature.sign());
    }

    private static String encode(JSONObject value) {
        return PilotOfflinePermit.encode(value.toString().getBytes(UTF_8));
    }
}
