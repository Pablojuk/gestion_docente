package com.example

import android.content.Intent
import androidx.activity.viewModels
import com.example.update.AppUpdates
import android.os.Bundle
import androidx.compose.runtime.mutableStateOf
import androidx.fragment.app.FragmentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import android.graphics.Color as AndroidColor
import com.example.auth.TeacherEntry
import com.example.ui.theme.GestionDocenteTheme

class MainActivity : FragmentActivity() {
    private val updates: AppUpdates by viewModels()

    override fun onStart() {
        super.onStart()
        updates.start()
    }

    override fun onResume() {
        super.onResume()
        updates.check()
    }

    override fun onStop() {
        updates.stop()
        super.onStop()
    }

    private val callback = mutableStateOf<Intent?>(null)

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        callback.value = intent.takeIf { it.action == Intent.ACTION_VIEW }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        setTheme(R.style.Theme_MyApplication)
        super.onCreate(savedInstanceState)
        callback.value = intent.takeIf { it.action == Intent.ACTION_VIEW }
        window.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(
                scrim = AndroidColor.TRANSPARENT,
                darkScrim = AndroidColor.TRANSPARENT
            ),
            navigationBarStyle = SystemBarStyle.light(
                scrim = AndroidColor.TRANSPARENT,
                darkScrim = AndroidColor.TRANSPARENT
            )
        )
        setContent {
            GestionDocenteTheme {
                TeacherEntry(callback.value, updates = updates)
            }
        }
    }
}
