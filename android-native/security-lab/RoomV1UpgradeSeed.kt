package com.example

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.example.data.local.AcademicStore
import com.example.data.local.DeviceVault
import com.example.data.local.OutboxRow
import com.example.data.local.SnapshotRow
import kotlinx.coroutines.runBlocking
import org.junit.Test
import org.junit.runner.RunWith

/** Se compila exclusivamente contra el APK de laboratorio de A2. */
@RunWith(AndroidJUnit4::class)
class RoomV1UpgradeSeed {
    @Test fun writeSyntheticDataWithRoomV1() = runBlocking<Unit> {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val owner = "room-v1-a3-fixture"
        val vault = DeviceVault(context)
        val room = AcademicStore.open(context)
        try {
            room.academic().snapshot(SnapshotRow(owner, vault.seal(owner, "snapshot",
                """{"period":{"id_periodo":"historico","modelo_evaluacion":"vigente"},"nota":825,"asistencia":"P"}""")))
            room.academic().enqueue(OutboxRow("a3-v1-1", owner, vault.seal(owner, "a3-v1-1", "borrador anterior"), 1L))
            room.academic().enqueue(OutboxRow("a3-v1-2", owner, vault.seal(owner, "a3-v1-2", "recibo anterior"), 2L, "confirming"))
        } finally {
            room.close()
        }
    }
}
