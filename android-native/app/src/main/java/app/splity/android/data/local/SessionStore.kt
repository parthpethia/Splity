package app.splity.android.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import app.splity.android.BuildConfig
import app.splity.android.data.model.AuthSession
import app.splity.android.data.model.AuthenticatedUser
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "splity_prefs")

class SessionStore(private val context: Context) {

    private object Keys {
        val ACCESS_TOKEN = stringPreferencesKey("access_token")
        val REFRESH_TOKEN = stringPreferencesKey("refresh_token")
        val EXPIRES_AT = longPreferencesKey("expires_at")
        val USER_ID = stringPreferencesKey("user_id")
        val USER_EMAIL = stringPreferencesKey("user_email")
        val USER_FULL_NAME = stringPreferencesKey("user_full_name")
        val API_BASE_URL = stringPreferencesKey("api_base_url")
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val SAVED_UPI_MAP = stringPreferencesKey("saved_upi_map")
    }

    private val json = Json { ignoreUnknownKeys = true }

    val sessionFlow: Flow<AuthSession?> = context.dataStore.data.map { prefs ->
        val access = prefs[Keys.ACCESS_TOKEN] ?: return@map null
        val refresh = prefs[Keys.REFRESH_TOKEN] ?: return@map null
        val userId = prefs[Keys.USER_ID] ?: return@map null
        AuthSession(
            accessToken = access,
            refreshToken = refresh,
            expiresAtEpochSec = prefs[Keys.EXPIRES_AT] ?: 0L,
            user = AuthenticatedUser(
                id = userId,
                email = prefs[Keys.USER_EMAIL],
                fullName = prefs[Keys.USER_FULL_NAME],
            ),
        )
    }

    val apiBaseUrlFlow: Flow<String> = context.dataStore.data.map { prefs ->
        val raw = prefs[Keys.API_BASE_URL]?.takeIf { it.isNotBlank() } ?: BuildConfig.DEFAULT_API_BASE_URL
        if (raw.equals("https://splity.pethiya.com", ignoreCase = true)) {
            BuildConfig.PROD_API_BASE_URL
        } else {
            raw
        }
    }

    val themeModeFlow: Flow<String> = context.dataStore.data.map { prefs ->
        prefs[Keys.THEME_MODE] ?: "system"
    }

    val savedUpiMapFlow: Flow<Map<String, String>> = context.dataStore.data.map { prefs ->
        val raw = prefs[Keys.SAVED_UPI_MAP] ?: return@map emptyMap()
        runCatching { json.decodeFromString<Map<String, String>>(raw) }.getOrDefault(emptyMap())
    }

    suspend fun getSession(): AuthSession? = sessionFlow.first()

    suspend fun getApiBaseUrl(): String = apiBaseUrlFlow.first().trimEnd('/')

    suspend fun saveSession(session: AuthSession) {
        context.dataStore.edit { prefs ->
            prefs[Keys.ACCESS_TOKEN] = session.accessToken
            prefs[Keys.REFRESH_TOKEN] = session.refreshToken
            prefs[Keys.EXPIRES_AT] = session.expiresAtEpochSec
            prefs[Keys.USER_ID] = session.user.id
            if (session.user.email != null) {
                prefs[Keys.USER_EMAIL] = session.user.email
            } else {
                prefs.remove(Keys.USER_EMAIL)
            }
            if (session.user.fullName != null) {
                prefs[Keys.USER_FULL_NAME] = session.user.fullName
            } else {
                prefs.remove(Keys.USER_FULL_NAME)
            }
        }
    }

    suspend fun clearSession() {
        context.dataStore.edit { prefs ->
            prefs.remove(Keys.ACCESS_TOKEN)
            prefs.remove(Keys.REFRESH_TOKEN)
            prefs.remove(Keys.EXPIRES_AT)
            prefs.remove(Keys.USER_ID)
            prefs.remove(Keys.USER_EMAIL)
            prefs.remove(Keys.USER_FULL_NAME)
        }
    }

    suspend fun setApiBaseUrl(url: String) {
        val cleaned = url.trim().trimEnd('/')
        context.dataStore.edit { prefs ->
            if (cleaned.isEmpty()) {
                prefs.remove(Keys.API_BASE_URL)
            } else {
                prefs[Keys.API_BASE_URL] = cleaned
            }
        }
    }

    suspend fun setThemeMode(mode: String) {
        context.dataStore.edit { prefs ->
            prefs[Keys.THEME_MODE] = mode
        }
    }

    suspend fun saveUpiId(recipientKey: String, upiId: String) {
        val current = savedUpiMapFlow.first().toMutableMap()
        current[recipientKey.lowercase()] = upiId.trim()
        context.dataStore.edit { prefs ->
            prefs[Keys.SAVED_UPI_MAP] = json.encodeToString(current)
        }
    }
}
