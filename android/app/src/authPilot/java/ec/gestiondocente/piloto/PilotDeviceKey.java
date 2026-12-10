package ec.gestiondocente.piloto;

import static java.nio.charset.StandardCharsets.US_ASCII;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;

final class PilotDeviceKey {
    private static final String ALIAS = "gd-m23-permit-device-v1";
    private static final String PROOF_DOMAIN = "gestion-docente/m23/device-possession/v1\n";
    private final KeyStore.PrivateKeyEntry key;

    private PilotDeviceKey(KeyStore.PrivateKeyEntry key) {
        this.key = key;
    }

    static synchronized PilotDeviceKey load() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (!store.containsAlias(ALIAS)) {
            KeyPairGenerator generator = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore");
            generator.initialize(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_SIGN)
                .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
                .build());
            generator.generateKeyPair();
        }
        KeyStore.Entry entry = store.getEntry(ALIAS, null);
        if (!(entry instanceof KeyStore.PrivateKeyEntry)) {
            throw new GeneralSecurityException("Clave local no disponible");
        }
        return new PilotDeviceKey((KeyStore.PrivateKeyEntry) entry);
    }

    static synchronized byte[] existingPublicKey() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        var certificate = store.getCertificate(ALIAS);
        if (certificate == null || !store.isKeyEntry(ALIAS)) throw new GeneralSecurityException("Clave local no disponible");
        return certificate.getPublicKey().getEncoded();
    }

    byte[] publicKey() {
        return key.getCertificate().getPublicKey().getEncoded();
    }

    String prove(String nonce) throws GeneralSecurityException {
        if (!nonce.matches("[A-Za-z0-9_-]{43}")) throw new GeneralSecurityException("Desafío inválido");
        Signature signature = Signature.getInstance("SHA256withECDSA");
        signature.initSign(key.getPrivateKey());
        signature.update((PROOF_DOMAIN + nonce).getBytes(US_ASCII));
        return PilotOfflinePermit.encode(signature.sign());
    }
}
