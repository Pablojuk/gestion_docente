package ec.gestiondocente.piloto;

import static java.nio.charset.StandardCharsets.US_ASCII;
import static java.nio.charset.StandardCharsets.UTF_8;

import android.content.Context;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.X509EncodedKeySpec;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

final class PilotOfflinePermit {
    static final long MAX_AGE_SECONDS = 72 * 60 * 60;
    static final int MAX_WIRE_LENGTH = 64 * 1024;
    private static final int FLAGS = Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING;

    static PublicKey pinnedKey(Context context) throws IOException, GeneralSecurityException {
        try (InputStream input = context.getAssets().open("pilot-permit-signer.der")) {
            ByteArrayOutputStream encoded = new ByteArrayOutputStream();
            byte[] buffer = new byte[512];
            int count;
            while ((count = input.read(buffer)) != -1) {
                if (encoded.size() + count > 1024) throw new GeneralSecurityException("Clave de firma inválida");
                encoded.write(buffer, 0, count);
            }
            return KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(encoded.toByteArray()));
        }
    }

    record Verified(long issuedAt, long expiresAt, String compact) {
        Verified(long issuedAt, long expiresAt) { this(issuedAt, expiresAt, ""); }
    }

    static Verified verify(String compact, PublicKey pinned, JSONObject identity, String session, String key,
                       String nonce) throws GeneralSecurityException, JSONException {
        JSONObject claims = verifiedClaims(compact, pinned);
        if (claims.length() != 14 || number(claims, "v") != 1
                || !"gd-mobile-pilot-issuer".equals(claims.opt("iss"))
                || !"gd-android-offline".equals(claims.opt("aud"))
                || !"gd-isolated-ci".equals(claims.opt("env"))
                || !identity.getString("userId").equals(claims.opt("sub"))
                || !identity.getJSONObject("institution").getString("id").equals(claims.opt("institution"))
                || !"docente".equals(claims.opt("role")) || !"docente".equals(identity.opt("role"))
                || !session.equals(claims.opt("session")) || !key.equals(claims.opt("device"))
                || !nonce.equals(claims.opt("nonce"))) throw denied();

        String id = claims.getString("jti");
        try {
            if (!UUID.fromString(id).toString().equals(id)) throw denied();
        } catch (IllegalArgumentException invalidId) {
            throw denied();
        }

        JSONArray scoped = claims.getJSONArray("scope");
        JSONArray assignments = identity.getJSONArray("assignments");
        Set<String> allowed = new HashSet<>();
        for (int i = 0; i < assignments.length(); i++) allowed.add(assignments.getJSONObject(i).getString("id"));
        if (scoped.length() != allowed.size()) throw denied();
        for (int i = 0; i < scoped.length(); i++) {
            if (!allowed.remove(scoped.get(i))) throw denied();
        }

        long issued = number(claims, "iat");
        long expires = number(claims, "exp");
        // The signed issuance of the fresh challenge is the time authority.
        if (issued <= 0 || expires <= issued || expires - issued > MAX_AGE_SECONDS) throw denied();
        return new Verified(issued, expires, compact);
    }

    record Access(String binding, String user, String institution, String jti, Set<String> assignments) {}

    static Access recheckForStorage(Context context, Verified anchor)
        throws GeneralSecurityException, IOException, JSONException {
        JSONObject claims = verifiedClaims(anchor.compact(), pinnedKey(context));
        if (number(claims, "iat") != anchor.issuedAt() || number(claims, "exp") != anchor.expiresAt()
            || !fingerprint(PilotDeviceKey.existingPublicKey()).equals(claims.opt("device"))) throw denied();
        // Only the successful online verification seals these claims into the time anchor.
        JSONArray binding = new JSONArray();
        for (String field : new String[] { "jti", "sub", "institution", "device" }) {
            Object value = claims.opt(field);
            if (!(value instanceof String) || ((String) value).isEmpty()) throw denied();
            binding.put(value);
        }
        Set<String> assignments = new HashSet<>();
        JSONArray scope = claims.getJSONArray("scope");
        for (int i = 0; i < scope.length(); i++) {
            Object entry = scope.get(i);
            if (!(entry instanceof String) || !assignments.add((String) entry)) throw denied();
        }
        if (number(claims, "v") != 1 || !"gd-mobile-pilot-issuer".equals(claims.opt("iss"))
                || !"gd-android-offline".equals(claims.opt("aud")) || !"gd-isolated-ci".equals(claims.opt("env"))
                || !"docente".equals(claims.opt("role"))) throw denied();
        return new Access(fingerprint(binding.toString().getBytes(UTF_8)), claims.getString("sub"),
            claims.getString("institution"), claims.getString("jti"), java.util.Collections.unmodifiableSet(assignments));
    }

    private static JSONObject verifiedClaims(String compact, PublicKey pinned)
        throws GeneralSecurityException, JSONException {
        if (!(pinned instanceof RSAPublicKey) || ((RSAPublicKey) pinned).getModulus().bitLength() < 2048
                || compact.length() > MAX_WIRE_LENGTH) throw denied();
        String[] parts = compact.split("\\.", -1);
        if (parts.length != 3 || parts[0].length() > 256) throw denied();

        JSONObject header = new JSONObject(new String(decode(parts[0]), UTF_8));
        if (header.length() != 3 || !"gd-offline+jwt".equals(header.opt("typ"))
                || !"RS256".equals(header.opt("alg"))
                || !fingerprint(pinned.getEncoded()).equals(header.opt("kid"))) throw denied();
        Signature signature = Signature.getInstance("SHA256withRSA");
        signature.initVerify(pinned);
        signature.update((parts[0] + "." + parts[1]).getBytes(US_ASCII));
        byte[] signed = decode(parts[2]);
        if (signed.length != (((RSAPublicKey) pinned).getModulus().bitLength() + 7) / 8
                || !signature.verify(signed)) throw denied();

        return new JSONObject(new String(decode(parts[1]), UTF_8));
    }

    static String fingerprint(byte[] data) throws GeneralSecurityException {
        return encode(MessageDigest.getInstance("SHA-256").digest(data));
    }

    static String encode(byte[] data) {
        return Base64.encodeToString(data, FLAGS);
    }

    private static byte[] decode(String part) throws GeneralSecurityException {
        if (!part.matches("[A-Za-z0-9_-]+")) throw denied();
        try {
            byte[] data = Base64.decode(part, FLAGS);
            if (!encode(data).equals(part)) throw denied();
            return data;
        } catch (IllegalArgumentException failure) {
            throw denied();
        }
    }

    private static long number(JSONObject claims, String name) throws JSONException, GeneralSecurityException {
        Object value = claims.get(name);
        if (!(value instanceof Integer) && !(value instanceof Long)) throw denied();
        return ((Number) value).longValue();
    }

    private static GeneralSecurityException denied() {
        return new GeneralSecurityException("Permiso de prueba rechazado");
    }
}
