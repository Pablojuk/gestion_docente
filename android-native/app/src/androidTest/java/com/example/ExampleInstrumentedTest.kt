package com.example

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import android.net.Uri
import com.example.auth.TeacherOAuth
import com.example.data.TeacherPdf
import java.security.MessageDigest
import java.util.Base64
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
            app.onAllNodes(androidx.compose.ui.test.hasTestTag("teacher_login_button")).fetchSemanticsNodes().isNotEmpty()
        }
        app.onNodeWithTag("teacher_login_button").assertIsDisplayed()
        if (BuildConfig.ANDROID_OAUTH_CLIENT_ID.isEmpty()) {
            app.onNodeWithText("Correo institucional").assertIsDisplayed()
        }
        app.onNodeWithContentDescription("Escudo Unidad Educativa Emiliano Hinostroza").assertIsDisplayed()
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

    @Test fun oauthCallbackVerifiesStateAndSurvivesProcessRecreation() = runBlocking<Unit> {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val vault = DeviceVault(context)
        val client = "00000000-0000-4000-8000-000000000036"
        val portal = "https://docente.example.test"
        val start = TeacherOAuth(vault, client, portal).begin()
        val resumed = TeacherOAuth(DeviceVault(context), client, portal)
        try {
            val state = start.getQueryParameter("state")
            val callback = Uri.parse(resumed.redirect).buildUpon().appendQueryParameter("code", "synthetic-code").build()
            assertNull(resumed.consume(callback.buildUpon().appendQueryParameter("state", "otra-solicitud").build()))
            val accepted = callback.buildUpon().appendQueryParameter("state", state).build()
            val fields = requireNotNull(resumed.consume(accepted))
            val digest = MessageDigest.getInstance("SHA-256").digest(fields.getValue("code_verifier").toByteArray())
            assertEquals(start.getQueryParameter("code_challenge"), Base64.getUrlEncoder().withoutPadding().encodeToString(digest))
            assertEquals("synthetic-code", fields["code"])
            assertNull(resumed.consume(accepted))
        } finally {
            vault.clearAuthorization()
        }
    }

    @Test fun institutionalReportEmbedsPackagedCrest() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val pdf = TeacherPdf.generate(context, "escudo-test", "Consulta", "Datos ficticios", emptyList(),
            listOf("Asignatura"), listOf(listOf("Prueba")), "Uso docente")
        try {
            val crest = androidx.core.content.ContextCompat.getDrawable(context, R.drawable.escudo_ueeh)!!
            assertTrue(crest.intrinsicHeight > crest.intrinsicWidth)
            val contents = pdf.readBytes().toString(Charsets.ISO_8859_1)
            assertTrue(contents.startsWith("%PDF"))
            assertTrue(contents.contains("/Subtype /Image"))
        } finally {
            pdf.delete()
        }
    }

}
