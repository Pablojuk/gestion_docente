package com.example

import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Text
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.ui.components.PrimaryActionButton
import com.example.ui.theme.GestionDocenteTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class PrimaryActionContrastTest {
    @get:Rule val compose = createComposeRule()

    @Test fun enabledBlueActionProvidesWhiteToTextAndIcons() {
        var content = Color.Unspecified
        var text = Color.Unspecified
        compose.setContent {
            GestionDocenteTheme {
                PrimaryActionButton(onClick = {}) {
                    content = LocalContentColor.current
                    text = LocalTextStyle.current.color
                    Text("Acción")
                }
            }
        }
        compose.onNodeWithText("Acción").assertIsEnabled()
        compose.runOnIdle {
            assertEquals(Color.White, content)
            assertEquals(Color.White, text)
        }
    }
}
