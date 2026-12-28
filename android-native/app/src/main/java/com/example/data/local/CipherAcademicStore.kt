package com.example.data.local

import android.content.Context
import android.database.Cursor
import android.database.DatabaseErrorHandler
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteDatabaseCorruptException
import android.util.AtomicFile
import androidx.room.Room
import androidx.sqlite.db.SupportSQLiteDatabase
import java.io.Closeable
import java.io.File
import java.io.FileNotFoundException
import java.security.SecureRandom
import net.zetetic.database.sqlcipher.SQLiteConnection
import net.zetetic.database.sqlcipher.SQLiteDatabaseHook
import net.zetetic.database.sqlcipher.SupportOpenHelperFactory

internal class LocalStorageUnavailable(cause: Exception) : Exception(cause)
internal class LegacyOriginRequired : Exception()

internal class CipherAcademicStore private constructor(val database: AcademicStore, private val key: ByteArray) : Closeable {
    override fun close() {
        try {
            database.close()
        } finally {
            key.fill(0)
        }
    }

    companion object {
        const val LEGACY_NAME = "gestion-docente.db"
        const val STORE_NAME = "gestion-docente.sqlcipher"
        const val KEY_NAME = "academic-key-v1"
        private const val LEGACY_IDENTITY = "464b794f1f30bcce69f786f86b12ce69"
        private val preserveCorruptLegacy = DatabaseErrorHandler {
            throw SQLiteDatabaseCorruptException("El archivo Room anterior no es legible.")
        }
        private val inMemoryTemp = object : SQLiteDatabaseHook {
            override fun preKey(connection: SQLiteConnection) = Unit
            override fun postKey(connection: SQLiteConnection) {
                connection.execute("PRAGMA temp_store = MEMORY", null, null)
            }
        }

        @Synchronized
        fun open(context: Context, scope: StorageScope, vault: DeviceVault,
                 legacy: File = context.getDatabasePath(LEGACY_NAME), afterCopiedRow: () -> Unit = {}): CipherAcademicStore {
            val target = File(scope.directory, STORE_NAME)
            val activation = AtomicFile(File(scope.directory, "activated-v1"))
            var opened: CipherAcademicStore? = null
            try {
                if (scope.legacyUnbound && legacy.exists()) throw LegacyOriginRequired()
                val active = try {
                    check(activation.readFully().contentEquals(byteArrayOf(1)))
                    true
                } catch (_: FileNotFoundException) {
                    false
                }
                check(!active || target.isFile) { "El almacén cifrado activado no está disponible." }
                val key = loadKey(scope, vault, target.exists() || active)
                try {
                    System.loadLibrary("sqlcipher")
                    // The pinned driver's corruption handler leaves files intact with the codec enabled.
                    check(SQLiteConnection.hasCodec())
                    val room = Room.databaseBuilder(context, AcademicStore::class.java, target.absolutePath)
                        .openHelperFactory(SupportOpenHelperFactory(key, inMemoryTemp, false)).build()
                    opened = CipherAcademicStore(room, key)
                } catch (failure: Throwable) {
                    key.fill(0)
                    throw failure
                }
                val db = opened.database.openHelper.writableDatabase
                check(db.query("PRAGMA cipher_version").use { it.moveToFirst() && it.getString(0).isNotBlank() })
                val ready = db.query("select id from academic_store_state where id = 1").use { it.moveToFirst() }
                if (!ready) {
                    check(!active) { "Falta la validación de la migración en el almacén activo." }
                    initialize(db, legacy.takeIf { scope.ownsLegacy && it.exists() }, afterCopiedRow)
                }
                if (!active) {
                    db.query("PRAGMA integrity_check").use(::requireIntegrity)
                    db.query("PRAGMA cipher_integrity_check").use { check(!it.moveToFirst()) }
                    activation.persist(byteArrayOf(1))
                }
                return opened
            } catch (failure: Exception) {
                runCatching { opened?.close() }
                if (failure is LegacyOriginRequired) throw failure
                throw LocalStorageUnavailable(failure)
            } catch (failure: LinkageError) {
                runCatching { opened?.close() }
                throw LocalStorageUnavailable(IllegalStateException(failure))
            }
        }

        private fun loadKey(scope: StorageScope, vault: DeviceVault, occupied: Boolean): ByteArray {
            val envelope = AtomicFile(File(scope.directory, KEY_NAME))
            val owner = "sqlcipher-${scope.id}"
            val purpose = "academic-sqlcipher-v1:${scope.id}"
            return try {
                vault.openBytes(owner, purpose, envelope.readFully()).also { check(it.size == 32) }
            } catch (_: FileNotFoundException) {
                check(!occupied) { "Falta la clave protegida del almacén existente." }
                val key = ByteArray(32).also(SecureRandom()::nextBytes)
                try {
                    envelope.persist(vault.sealBytes(owner, purpose, key))
                    key
                } catch (failure: Exception) {
                    key.fill(0)
                    throw failure
                }
            }
        }

        private fun initialize(target: SupportSQLiteDatabase, legacy: File?, afterCopiedRow: () -> Unit) {
            target.beginTransaction()
            try {
                for (table in listOf("academic_snapshot", "academic_outbox", "academic_period_snapshot")) {
                    target.query("select 1 from $table limit 1").use { check(!it.moveToFirst()) }
                }
                if (legacy != null) {
                    SQLiteDatabase.openDatabase(legacy.absolutePath, null,
                        SQLiteDatabase.OPEN_READONLY or SQLiteDatabase.NO_LOCALIZED_COLLATORS,
                        preserveCorruptLegacy).use { source ->
                        source.rawQuery("PRAGMA integrity_check", null).use(::requireIntegrity)
                        check(source.version == 1 && source.rawQuery(
                            "select identity_hash from room_master_table where id=42", null
                        ).use { it.moveToFirst() && it.getString(0) == LEGACY_IDENTITY })
                        copyAndVerify(source, target, "academic_snapshot", "owner,encrypted", "owner", afterCopiedRow)
                        copyAndVerify(source, target, "academic_outbox", "id,owner,encrypted,created,status", "id", afterCopiedRow)
                    }
                }
                target.execSQL("insert into academic_store_state (id) values (1)")
                target.setTransactionSuccessful()
            } finally {
                target.endTransaction()
            }
        }

        private fun copyAndVerify(source: SQLiteDatabase, target: SupportSQLiteDatabase, table: String,
                                  columns: String, order: String, afterCopiedRow: () -> Unit) {
            val query = "select $columns from $table order by $order"
            val placeholders = columns.split(',').joinToString(",") { "?" }
            source.rawQuery(query, null).use { rows ->
                while (rows.moveToNext()) {
                    val values = Array(rows.columnCount) { rows.value(it) }
                    target.execSQL("insert into $table ($columns) values ($placeholders)", values)
                    afterCopiedRow()
                }
            }
            source.rawQuery(query, null).use { original ->
                target.query(query).use { copy ->
                    while (original.moveToNext()) {
                        check(copy.moveToNext())
                        repeat(original.columnCount) { index ->
                            val expected = original.value(index)
                            val actual = copy.value(index)
                            check(if (expected is ByteArray) actual is ByteArray && expected.contentEquals(actual)
                                else expected == actual)
                        }
                    }
                    check(!copy.moveToNext())
                }
            }
        }

        private fun Cursor.value(index: Int): Any = when (getType(index)) {
            Cursor.FIELD_TYPE_STRING -> getString(index)
            Cursor.FIELD_TYPE_INTEGER -> getLong(index)
            Cursor.FIELD_TYPE_BLOB -> getBlob(index)
            else -> error("La migración encontró un campo local no válido.")
        }

        private fun requireIntegrity(result: Cursor) {
            check(result.moveToFirst() && result.getString(0) == "ok" && !result.moveToNext())
        }
    }
}
