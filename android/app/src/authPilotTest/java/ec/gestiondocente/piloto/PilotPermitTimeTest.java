package ec.gestiondocente.piloto;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import android.content.Context;

import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.nio.file.Files;
import java.security.GeneralSecurityException;

@RunWith(AndroidJUnit4.class)
public final class PilotPermitTimeTest {
    private static final long ISSUED = 1_800_000_000L;
    private static final long LIFETIME = 72 * 60 * 60L;
    private static final long STARTED_MS = 10_000L;

    private final Context context = PilotAuthSessionTest.context();
    private final FakeClock clock = new FakeClock();
    private final PilotPermitTime time = new PilotPermitTime(context, clock);

    @Before public void reset() {
        assertTrue(time.invalidate());
    }

    @After public void clean() {
        assertTrue(time.invalidate());
    }

    @Test public void permitsUntilExactMonotonicLimitThenExpires() throws Exception {
        enable(ISSUED);
        clock.elapsed = STARTED_MS + (LIFETIME - 1) * 1000L - 1;
        assertEquals("valid", time.status());
        clock.elapsed++;
        assertEquals("expired", time.status());
        assertEquals("expired", new PilotPermitTime(context, clock).status());
    }

    @Test public void rejectsOversizedStaleAndAlreadyExpiredExchanges() throws Exception {
        PilotPermitTime.Sample started = time.sample();
        assertThrows(GeneralSecurityException.class, () -> time.accept(grant(ISSUED, LIFETIME + 1), started));
        clock.elapsed += 2_000;
        assertThrows(GeneralSecurityException.class, () -> time.accept(grant(ISSUED, 2), started));
        clock.elapsed += 60_000;
        assertThrows(GeneralSecurityException.class, () -> time.accept(grant(ISSUED, LIFETIME), started));
        assertEquals("blocked", time.status());
    }

    @Test public void restartRollbackAndMissingBootRequireServerAgain() throws Exception {
        enable(ISSUED);
        clock.elapsed += 1000;
        assertEquals("valid", time.status());
        clock.elapsed--;
        assertEquals("blocked", time.status());
        clock.elapsed += 2000;
        assertEquals("blocked", new PilotPermitTime(context, clock).status());

        enable(ISSUED + 1);
        clock.boot++;
        assertEquals("blocked", new PilotPermitTime(context, clock).status());
        enable(ISSUED + 2);
        clock.boot = -1;
        assertEquals("blocked", time.status());
        clock.boot = 2;
        assertEquals("blocked", new PilotPermitTime(context, clock).status());
    }

    @Test public void replacementAndLocalInvalidationRejectOlderCiphertexts() throws Exception {
        File anchor = new File(context.getNoBackupFilesDir(), PilotPermitTime.FILE_NAME);
        enable(ISSUED);
        byte[] previous = Files.readAllBytes(anchor.toPath());
        enable(ISSUED + 1);
        assertThrows(GeneralSecurityException.class, () -> time.accept(grant(ISSUED, LIFETIME), time.sample()));
        Files.write(anchor.toPath(), previous);
        assertEquals("blocked", time.status());

        enable(ISSUED + 2);
        byte[] revoked = Files.readAllBytes(anchor.toPath());
        assertTrue(time.invalidate());
        Files.write(anchor.toPath(), revoked);
        assertEquals("blocked", new PilotPermitTime(context, clock).status());

        enable(ISSUED + 3);
        byte[] lost = Files.readAllBytes(anchor.toPath());
        Files.delete(anchor.toPath());
        assertEquals("blocked", time.status());
        Files.write(anchor.toPath(), lost);
        assertEquals("blocked", time.status());
    }

    private void enable(long issued) throws Exception {
        time.accept(grant(issued, LIFETIME), time.sample());
        assertEquals("valid", time.status());
    }

    private static PilotOfflinePermit.Verified grant(long issued, long lifetime) {
        return new PilotOfflinePermit.Verified(issued, issued + lifetime);
    }

    private static final class FakeClock implements PilotPermitTime.Clock {
        int boot = 1;
        long elapsed = STARTED_MS;

        @Override public PilotPermitTime.Sample read() {
            return new PilotPermitTime.Sample(boot, elapsed);
        }
    }
}
