package com.example.data.local

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.preferencesDataStore
import com.example.model.PersonalPreferences
import kotlinx.coroutines.flow.map

private val Context.preferences by preferencesDataStore("docente_preferences")

internal class TeacherPreferences(private val context: Context) {
    fun flow(accountKey: String) = context.preferences.data.map {
        PersonalPreferences(
            compactTables = it[booleanPreferencesKey("${accountKey}_compact")] ?: false,
            showDecimals = it[booleanPreferencesKey("${accountKey}_decimals")] ?: true,
            confirmBeforeExit = it[booleanPreferencesKey("${accountKey}_confirm")] ?: true,
            largeLabels = it[booleanPreferencesKey("${accountKey}_large")] ?: false,
        )
    }

    suspend fun save(accountKey: String, values: PersonalPreferences) {
        context.preferences.edit {
            it[booleanPreferencesKey("${accountKey}_compact")] = values.compactTables
            it[booleanPreferencesKey("${accountKey}_decimals")] = values.showDecimals
            it[booleanPreferencesKey("${accountKey}_confirm")] = values.confirmBeforeExit
            it[booleanPreferencesKey("${accountKey}_large")] = values.largeLabels
        }
    }
}
