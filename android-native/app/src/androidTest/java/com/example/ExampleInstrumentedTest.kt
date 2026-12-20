package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.room.Room
import com.example.data.local.AcademicStore
import com.example.data.local.OutboxRow
import kotlinx.coroutines.runBlocking
import androidx.test.platform.app.InstrumentationRegistry
import com.example.data.local.DeviceVault
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class InstalledAppTest {
    @get:Rule val app = createAndroidComposeRule<MainActivity>()

    @Test fun opensInstitutionalSignInWithoutStoredAccount() {
        app.waitUntil(timeoutMillis = 8_000) {
            app.onAllNodes(androidx.compose.ui.test.hasText("Ingresar")).fetchSemanticsNodes().isNotEmpty()
        }
        app.onNodeWithTag("teacher_login_button").assertIsDisplayed()
        app.onNodeWithText("Correo institucional").assertIsDisplayed()
    }

    @Test fun encryptedRecordRequiresCorrectOwnerAndPurpose() {
        val vault = DeviceVault(InstrumentationRegistry.getInstrumentation().targetContext)
        try {
            val bytes = vault.seal("instrumentation-lab", "asistencia", "marca ficticia")
            assertEquals("marca ficticia", vault.open("instrumentation-lab", "asistencia", bytes))
            assertThrows(Exception::class.java) { vault.open("instrumentation-lab", "calificaciones", bytes) }
        } finally {
            vault.forgetAccount("instrumentation-lab")
        }
    }

    @Test fun pendingRecordSurvivesOpeningTheDatabaseAgain() = runBlocking<Unit> {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val name = "outbox-instrumentation.db"
        val vault = DeviceVault(context)
        val owner = "test-offline"
        val id = "asistencia-test"
        val encrypted = vault.seal(owner, id, "marca de prueba")
        try {
            val original = Room.databaseBuilder(context, AcademicStore::class.java, name).build()
            try {
                original.academic().enqueue(OutboxRow(id, owner, encrypted, 1L))
                original.academic().status(owner, id, "conflict")
            } finally {
                original.close()
            }
            val reopened = Room.databaseBuilder(context, AcademicStore::class.java, name).build()
            try {
                val row = reopened.academic().operations(owner).single()
                assertEquals("conflict", row.status)
                assertEquals("marca de prueba", vault.open(owner, id, row.encrypted))
                assertTrue(reopened.academic().operations("other-test").isEmpty())
            } finally {
                reopened.close()
            }
        } finally {
            context.deleteDatabase(name)
            vault.forgetAccount(owner)
        }
    }

}
