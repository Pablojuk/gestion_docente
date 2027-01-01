package com.example.data.local

import androidx.room.Database
import androidx.room.Dao
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "academic_snapshot")
internal data class SnapshotRow(@PrimaryKey val owner: String, val encrypted: ByteArray)

@Entity(tableName = "academic_period_snapshot", primaryKeys = ["owner", "period"])
internal data class PeriodSnapshotRow(val owner: String, val period: String, val encrypted: ByteArray)

@Entity(tableName = "academic_store_state")
internal data class StoreState(@PrimaryKey val id: Int)

@Entity(tableName = "academic_outbox")
internal data class OutboxRow(
    @PrimaryKey val id: String,
    val owner: String,
    val encrypted: ByteArray,
    val created: Long,
    val status: String = "pending",
)

@Dao
internal interface AcademicDao {
    @Query("select * from academic_snapshot where owner = :owner")
    suspend fun snapshot(owner: String): SnapshotRow?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun snapshot(row: SnapshotRow)

    @Query("delete from academic_snapshot where owner = :owner")
    suspend fun clearSnapshot(owner: String)

    @Query("select * from academic_period_snapshot where owner = :owner and period = :period")
    suspend fun periodSnapshot(owner: String, period: String): PeriodSnapshotRow?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun periodSnapshot(row: PeriodSnapshotRow)

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun preservePeriod(row: PeriodSnapshotRow)

    @Query("delete from academic_period_snapshot where owner = :owner")
    suspend fun clearPeriods(owner: String)

    @Insert
    suspend fun enqueue(row: OutboxRow)

    @Query("select * from academic_outbox where owner = :owner order by created, id")
    fun observe(owner: String): Flow<List<OutboxRow>>

    @Query("select * from academic_outbox where owner = :owner order by created, id")
    suspend fun operations(owner: String): List<OutboxRow>

    @Query("update academic_outbox set status = :status where owner = :owner and id = :id")
    suspend fun status(owner: String, id: String, status: String)

    @Query("delete from academic_outbox where owner = :owner and id = :id")
    suspend fun remove(owner: String, id: String)
}

@Database(entities = [SnapshotRow::class, PeriodSnapshotRow::class, StoreState::class, OutboxRow::class], version = 2)
internal abstract class AcademicStore : RoomDatabase() {
    abstract fun academic(): AcademicDao
}
