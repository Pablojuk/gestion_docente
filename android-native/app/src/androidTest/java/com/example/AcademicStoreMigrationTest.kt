package com.example

import android.database.sqlite.SQLiteDatabase
import android.system.Os
import android.system.OsConstants
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.example.data.RECEIVED
import com.example.data.local.CipherAcademicStore
import com.example.data.local.DeviceVault
import com.example.data.local.LegacyOriginRequired
import com.example.data.local.LocalStorageUnavailable
import com.example.data.local.OutboxRow
import com.example.data.local.PeriodSnapshotRow
import com.example.data.local.StorageScope
import com.example.data.resumeOutboxDelivery
import java.io.File
import java.io.IOException
import java.util.UUID
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AcademicStoreMigrationTest {
    private val context = InstrumentationRegistry.getInstrumentation().targetContext
    private val first = "https://a3-qa.example.test"
    private val other = "https://a3-other.example.test"

    @Test fun installedUpgradePreservesTheRoomV1Fixture() = runBlocking<Unit> {
        assumeTrue(InstrumentationRegistry.getArguments().getString("a3Upgrade") == "true")
        assertEquals(16384L, Os.sysconf(OsConstants._SC_PAGESIZE))
        val scope = StorageScope.open(context.noBackupFilesDir, BuildConfig.SUPABASE_URL, BuildConfig.LEGACY_SUPABASE_URL)
        val legacy = context.getDatabasePath(CipherAcademicStore.LEGACY_NAME)
        assertTrue(legacy.isFile)
        val vault = DeviceVault(context, scope)
        val owner = "room-v1-a3-fixture"
        CipherAcademicStore.open(context, scope, vault).use { opened ->
            val dao = opened.database.academic()
            val snapshot = requireNotNull(dao.snapshot(owner))
            assertEquals(825, org.json.JSONObject(vault.open(owner, "snapshot", snapshot.encrypted)).getInt("nota"))
            val rows = dao.operations(owner)
            assertEquals(listOf("a3-v1-1", "a3-v1-2"), rows.map { it.id })
            assertEquals(listOf("pending", RECEIVED), rows.map { it.status })
            assertEquals("borrador anterior", vault.open(owner, rows.first().id, rows.first().encrypted))
        }
        assertTrue(legacy.isFile)
    }

    @Test fun reconnectsTheUpgradedQueueWithoutRepeatingItsAcknowledgedWrite() = runBlocking<Unit> {
        assumeTrue(InstrumentationRegistry.getArguments().getString("a3Reconnect") == "true")
        assertEquals(0, android.provider.Settings.Global.getInt(context.contentResolver, "airplane_mode_on"))
        val scope = StorageScope.open(context.noBackupFilesDir, BuildConfig.SUPABASE_URL, BuildConfig.LEGACY_SUPABASE_URL)
        val owner = "room-v1-a3-fixture"
        CipherAcademicStore.open(context, scope, DeviceVault(context, scope)).use { opened ->
            val dao = opened.database.academic()
            val acknowledged = dao.operations(owner).single { it.id == "a3-v1-2" }
            var refreshes = 0
            resumeOutboxDelivery(acknowledged.status, { error("Una confirmación migrada no se debe enviar de nuevo") },
                { dao.status(owner, acknowledged.id, it) }, { refreshes++ }, { dao.remove(owner, acknowledged.id) })
            assertEquals(1, refreshes)
            assertEquals("pending", dao.operations(owner).single().status)
        }
    }

    @Test fun migratesEveryRowAndVerifiesCiphertextWithoutChangingRoomV1() = withFixture { fixture ->
        val (scope, vault) = fixture.scope()
        val before = fixture.legacy.readBytes()
        CipherAcademicStore.open(context, scope, vault, fixture.legacy).use { opened ->
            val dao = opened.database.academic()
            val snapshots = listOf(fixture.owner to fixture.history, fixture.secondOwner to fixture.costa)
            for ((owner, body) in snapshots) {
                val row = requireNotNull(dao.snapshot(owner))
                assertEquals(body, vault.open(owner, "snapshot", row.encrypted))
            }
            val actual = dao.operations(fixture.owner)
            assertEquals(fixture.operations.map { Triple(it.id, it.created, it.status) },
                actual.map { Triple(it.id, it.created, it.status) })
            fixture.operations.zip(actual).forEach { (original, migrated) ->
                assertArrayEquals(original.encrypted, migrated.encrypted)
            }
            assertTrue(dao.operations(fixture.secondOwner).isEmpty())
            assertNull(dao.snapshot("cuenta-ajena"))
            val db = opened.database.openHelper.writableDatabase
            assertEquals(2, db.version)
            db.query("PRAGMA temp_store").use {
                assertTrue(it.moveToFirst())
                assertEquals(2, it.getInt(0))
            }
        }
        val encrypted = File(scope.directory, CipherAcademicStore.STORE_NAME)
        assertFalse(encrypted.readBytes().toString(Charsets.ISO_8859_1).startsWith("SQLite format 3"))
        assertThrows(Exception::class.java) {
            SQLiteDatabase.openDatabase(encrypted.path, null, SQLiteDatabase.OPEN_READONLY).use {
                it.rawQuery("select count(*) from academic_outbox", null).use { rows -> rows.moveToFirst() }
            }
        }
        assertArrayEquals(before, fixture.legacy.readBytes())
    }

    @Test fun resumesAnInterruptedMigrationAndNeverImportsAcknowledgedRowsAgain() = withFixture { fixture ->
        val (scope, vault) = fixture.scope()
        var copied = 0
        assertThrows(LocalStorageUnavailable::class.java) {
            CipherAcademicStore.open(context, scope, vault, fixture.legacy) {
                if (++copied == 3) throw IOException("Interrupción de laboratorio")
            }
        }
        assertEquals(3, copied)
        assertFalse(File(scope.directory, "activated-v1").exists())
        CipherAcademicStore.open(context, scope, vault, fixture.legacy).use { opened ->
            val dao = opened.database.academic()
            assertEquals(fixture.operations.map { it.id }, dao.operations(fixture.owner).map { it.id })
            dao.remove(fixture.owner, fixture.operations.first().id)
        }
        CipherAcademicStore.open(context, scope, vault, fixture.legacy).use { opened ->
            assertEquals(fixture.operations.drop(1).map { it.id },
                opened.database.academic().operations(fixture.owner).map { it.id })
        }
    }

    @Test fun missingKeystoreKeyPreservesBothFilesAndRefusesAnEmptyReplacement() = withFixture { fixture ->
        val (scope, vault) = fixture.scope()
        CipherAcademicStore.open(context, scope, vault, fixture.legacy).close()
        val target = File(scope.directory, CipherAcademicStore.STORE_NAME)
        val targetBefore = target.readBytes()
        val originalBefore = fixture.legacy.readBytes()
        vault.forgetAccount("sqlcipher-${scope.id}")
        assertThrows(LocalStorageUnavailable::class.java) {
            CipherAcademicStore.open(context, scope, vault, fixture.legacy)
        }
        assertArrayEquals(targetBefore, target.readBytes())
        assertArrayEquals(originalBefore, fixture.legacy.readBytes())
    }

    @Test fun corruptFilesAreNeverDeletedOrReplaced() = withFixture { fixture ->
        val (scope, vault) = fixture.scope()
        val original = fixture.legacy.readBytes()
        val damagedSource = original.copyOf().also { it.fill(0, 0, 32) }
        fixture.legacy.writeBytes(damagedSource)
        assertThrows(LocalStorageUnavailable::class.java) {
            CipherAcademicStore.open(context, scope, vault, fixture.legacy)
        }
        assertArrayEquals(damagedSource, fixture.legacy.readBytes())
        fixture.legacy.writeBytes(original)
        CipherAcademicStore.open(context, scope, vault, fixture.legacy).close()

        val target = File(scope.directory, CipherAcademicStore.STORE_NAME)
        val damagedTarget = target.readBytes().also { it.fill(0, 0, 32) }
        target.writeBytes(damagedTarget)
        assertThrows(LocalStorageUnavailable::class.java) {
            CipherAcademicStore.open(context, scope, vault, fixture.legacy)
        }
        assertArrayEquals(damagedTarget, target.readBytes())
        assertArrayEquals(original, fixture.legacy.readBytes())
    }

    @Test fun previousInstallationNeedsConfirmedOriginAndEachEnvironmentKeepsItsOwnData() = withFixture { fixture ->
        val unknown = StorageScope.open(fixture.root, other, null)
        assertThrows(LegacyOriginRequired::class.java) {
            CipherAcademicStore.open(context, unknown, DeviceVault(context, unknown), fixture.legacy)
        }
        val (scope, vault) = fixture.scope()
        CipherAcademicStore.open(context, scope, vault, fixture.legacy).use {
            assertNotNull(it.database.academic().snapshot(fixture.owner))
        }
        val foreign = StorageScope.open(fixture.root, other, other)
        val foreignVault = DeviceVault(context, foreign)
        assertFalse(foreign.ownsLegacy)
        assertNotEquals(scope.directory, foreign.directory)
        CipherAcademicStore.open(context, foreign, foreignVault, fixture.legacy).use {
            assertTrue(it.database.academic().operations(fixture.owner).isEmpty())
            assertNull(it.database.academic().snapshot(fixture.owner))
        }
        val local = vault.seal(fixture.owner, "snapshot", fixture.history)
        assertThrows(Exception::class.java) { foreignVault.open(fixture.owner, "snapshot", local) }
        foreignVault.forgetAccount("sqlcipher-${foreign.id}")
    }

    @Test fun offlinePeriodSnapshotsAndConfirmedDeliverySurviveReopen() = withFixture { fixture ->
        val (scope, vault) = fixture.scope()
        val owner = fixture.owner
        val queued = fixture.operations[1] // already acknowledged by the server
        val costaOfOwner = fixture.costa.replace(fixture.secondOwner, owner)
        CipherAcademicStore.open(context, scope, vault, fixture.legacy).use { opened ->
            val dao = opened.database.academic()
            dao.periodSnapshot(PeriodSnapshotRow(owner, "historico", vault.seal(owner, "snapshot:historico", fixture.history)))
            dao.periodSnapshot(PeriodSnapshotRow(owner, "costa", vault.seal(owner, "snapshot:costa", costaOfOwner)))
            try {
                resumeOutboxDelivery(queued.status, { error("La escritura ya estaba confirmada") },
                    { dao.status(owner, queued.id, it) }, { throw IOException("Red no disponible") },
                    { dao.remove(owner, queued.id) })
                fail("La actualización sin red debía fallar")
            } catch (_: IOException) {
                assertEquals(RECEIVED, dao.operations(owner).single { it.id == queued.id }.status)
            }
        }
        CipherAcademicStore.open(context, scope, vault, fixture.legacy).use { opened ->
            val dao = opened.database.academic()
            val history = requireNotNull(dao.periodSnapshot(owner, "historico"))
            val costa = requireNotNull(dao.periodSnapshot(owner, "costa"))
            assertEquals(fixture.history, vault.open(owner, "snapshot:historico", history.encrypted))
            assertEquals(costaOfOwner, vault.open(owner, "snapshot:costa", costa.encrypted))
            assertNull(dao.periodSnapshot(fixture.secondOwner, "historico"))
            assertNull(dao.periodSnapshot(owner, "otro"))
            assertThrows(Exception::class.java) { vault.open(owner, "snapshot:costa", history.encrypted) }
            var refreshed = 0
            val persisted = dao.operations(owner).single { it.id == queued.id }
            resumeOutboxDelivery(persisted.status, { error("El reintento no debe reenviar") },
                { dao.status(owner, queued.id, it) }, { refreshed++ }, { dao.remove(owner, queued.id) })
            assertEquals(1, refreshed)
            assertFalse(dao.operations(owner).any { it.id == queued.id })
        }
    }

    private fun withFixture(test: suspend (Fixture) -> Unit): Unit = runBlocking {
        val fixture = Fixture()
        try {
            test(fixture)
        } finally {
            fixture.close()
        }
    }

    private inner class Fixture : AutoCloseable {
        val root = File(context.noBackupFilesDir, "a3-${UUID.randomUUID()}").apply { check(mkdirs()) }
        val legacy = File(root, "room-v1.db")
        val owner = UUID.randomUUID().toString()
        val secondOwner = UUID.randomUUID().toString()
        private val vault = DeviceVault(context)
        val history = """{"identity":{"owner":"$owner"},"period":{"id_periodo":"historico","modelo_evaluacion":"vigente"},"sheets":{"A":{"nota":8}},"attendance":{"clase":{"marca":"P"}}}"""
        val costa = """{"identity":{"owner":"$secondOwner"},"period":{"id_periodo":"costa","modelo_evaluacion":"costa_2027"},"sheets":{"B":{"parcial":1,"nota":9}}}"""
        val operations = listOf("pending", RECEIVED, "conflict", "model_review", "error").mapIndexed { index, status ->
            val id = "operacion-$index"
            OutboxRow(id, owner, vault.seal(owner, id, """{"target":"$id","draft":{"nota":8,"marca":"P"}}"""),
                index.toLong(), status)
        }

        init {
            SQLiteDatabase.openOrCreateDatabase(legacy, null).use { db ->
                db.version = 1
                db.execSQL("create table academic_snapshot (owner TEXT NOT NULL PRIMARY KEY, encrypted BLOB NOT NULL)")
                db.execSQL("create table academic_outbox (id TEXT NOT NULL PRIMARY KEY, owner TEXT NOT NULL, encrypted BLOB NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL)")
                db.execSQL("create table room_master_table (id INTEGER PRIMARY KEY, identity_hash TEXT)")
                db.execSQL("insert into room_master_table values (42, '464b794f1f30bcce69f786f86b12ce69')")
                for ((key, body) in listOf(owner to history, secondOwner to costa))
                    db.execSQL("insert into academic_snapshot values (?, ?)", arrayOf(key, vault.seal(key, "snapshot", body)))
                for (row in operations)
                    db.execSQL("insert into academic_outbox values (?, ?, ?, ?, ?)",
                        arrayOf(row.id, row.owner, row.encrypted, row.created, row.status))
            }
        }

        fun scope(): Pair<StorageScope, DeviceVault> =
            StorageScope.open(root, first, first).let { it to DeviceVault(context, it) }

        override fun close() {
            scope().let { (scope, vault) -> vault.forgetAccount("sqlcipher-${scope.id}") }
            vault.forgetAccount(owner)
            vault.forgetAccount(secondOwner)
            root.deleteRecursively()
        }
    }
}
