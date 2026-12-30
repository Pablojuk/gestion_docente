package com.example

import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.data.remote.AnnualGrade
import com.example.data.remote.AnnualGradebook
import com.example.data.remote.AnnualStatus
import com.example.data.remote.remedialValue
import com.example.data.remote.validRemedial
import com.example.ui.screens.AnnualNotebook
import com.example.data.pdfShareChooser
import com.example.ui.theme.GestionDocenteTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class AnnualAndSharingTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    @Test fun annualShowsPendingAndAllowsAnAuthorizedRemedialGrade() {
        val row = AnnualGrade("m", "Estudiante sintético", 680, 680, 680, 680, null, false, null)
        val book = mutableStateOf(AnnualGradebook(AnnualStatus.DRAFT, 0, false, true, true, listOf(row)))
        var saved: String? = null
        compose.setContent {
            GestionDocenteTheme {
                Column {
                    AnnualNotebook(book.value, null, false, onRefresh = {},
                        onSave = { id, value, result ->
                            saved = "$id:$value"
                            book.value = book.value.copy(grades = listOf(row.copy(remedial = 725, final = 700)))
                            result(null)
                        })
                }
            }
        }
        compose.onNodeWithText("Cierre ordinario pendiente").assertIsDisplayed()
        compose.onNodeWithText("Registrar").assertDoesNotExist()
        compose.runOnIdle { book.value = book.value.copy(status = AnnualStatus.REMEDIAL, editable = true) }
        compose.onNodeWithText("Registrar").performScrollTo().performClick()
        compose.onNodeWithText("Nota de 0 a 10").performTextInput("7,25")
        compose.onNodeWithText("Guardar supletorio").performClick()
        compose.runOnIdle { assertEquals("m:7,25", saved) }
        compose.runOnIdle { book.value = book.value.copy(status = AnnualStatus.CLOSED) }
        compose.onNodeWithText("Cierre definitivo").assertIsDisplayed()
        compose.onNodeWithText("Registrar").assertDoesNotExist()
        assertFalse(validRemedial("10,01"))
        assertEquals(725, remedialValue("7,25"))
    }

    @Test fun nativePdfChooserCarriesOnlyAContentUriAndReadAccess() {
        val uri = Uri.parse("content://example.test/synthetic.pdf")
        val chooser = pdfShareChooser(uri)
        assertEquals(Intent.ACTION_CHOOSER, chooser.action)
        @Suppress("DEPRECATION")
        val send = if (Build.VERSION.SDK_INT >= 33) chooser.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
            else chooser.getParcelableExtra(Intent.EXTRA_INTENT)
        val intent = checkNotNull(send)
        assertEquals(Intent.ACTION_SEND, intent.action)
        assertEquals("application/pdf", intent.type)
        assertEquals(uri, intent.clipData?.getItemAt(0)?.uri)
        assertTrue(intent.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION != 0)
        assertEquals(0, intent.flags and Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
    }
}
