package app.splity.android.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import app.splity.android.data.model.AuthSession
import app.splity.android.data.model.AuthenticatedUser
import app.splity.android.data.model.BootstrapResponse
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
        val USER_AVATAR_URL = stringPreferencesKey("user_avatar_url")
        val USER_UPI_ID = stringPreferencesKey("user_upi_id")
        val USER_PHONE_NUMBER = stringPreferencesKey("user_phone_number")
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val SAVED_UPI_MAP = stringPreferencesKey("saved_upi_map")
        val BOOTSTRAP_CACHE_USER_ID = stringPreferencesKey("bootstrap_cache_user_id")
        val BOOTSTRAP_CACHE_JSON = stringPreferencesKey("bootstrap_cache_json")
    }

    private val json = Json {
        ignoreUnknownKeys = true
        coerceInputValues = true
        isLenient = true
        encodeDefaults = true
        explicitNulls = false
    }

    @Volatile
    private var cachedSession: AuthSession? = null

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
                avatarUrl = prefs[Keys.USER_AVATAR_URL],
                upiId = prefs[Keys.USER_UPI_ID],
                phoneNumber = prefs[Keys.USER_PHONE_NUMBER],
            ),
        ).also { cachedSession = it }
    }

    val themeModeFlow: Flow<String> = context.dataStore.data.map { prefs ->
        prefs[Keys.THEME_MODE] ?: "system"
    }

    val savedUpiMapFlow: Flow<Map<String, String>> = context.dataStore.data.map { prefs ->
        val raw = prefs[Keys.SAVED_UPI_MAP] ?: return@map emptyMap()
        runCatching { json.decodeFromString<Map<String, String>>(raw) }.getOrDefault(emptyMap())
    }

    suspend fun getSession(): AuthSession? = cachedSession ?: sessionFlow.first()

    suspend fun saveSession(session: AuthSession) {
        cachedSession = session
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
            if (session.user.avatarUrl != null) {
                prefs[Keys.USER_AVATAR_URL] = session.user.avatarUrl
            } else {
                prefs.remove(Keys.USER_AVATAR_URL)
            }
            if (session.user.upiId != null) {
                prefs[Keys.USER_UPI_ID] = session.user.upiId
            } else {
                prefs.remove(Keys.USER_UPI_ID)
            }
            if (session.user.phoneNumber != null) {
                prefs[Keys.USER_PHONE_NUMBER] = session.user.phoneNumber
            } else {
                prefs.remove(Keys.USER_PHONE_NUMBER)
            }
        }
    }

    suspend fun updateUser(user: AuthenticatedUser) {
        cachedSession = cachedSession?.copy(user = user)
        context.dataStore.edit { prefs ->
            prefs[Keys.USER_ID] = user.id
            if (user.email != null) prefs[Keys.USER_EMAIL] = user.email else prefs.remove(Keys.USER_EMAIL)
            if (user.fullName != null) prefs[Keys.USER_FULL_NAME] = user.fullName else prefs.remove(Keys.USER_FULL_NAME)
            if (user.avatarUrl != null) prefs[Keys.USER_AVATAR_URL] = user.avatarUrl else prefs.remove(Keys.USER_AVATAR_URL)
            if (user.upiId != null) prefs[Keys.USER_UPI_ID] = user.upiId else prefs.remove(Keys.USER_UPI_ID)
            if (user.phoneNumber != null) prefs[Keys.USER_PHONE_NUMBER] = user.phoneNumber else prefs.remove(Keys.USER_PHONE_NUMBER)
        }
    }

    suspend fun clearSession() {
        cachedSession = null
        context.dataStore.edit { prefs ->
            prefs.remove(Keys.ACCESS_TOKEN)
            prefs.remove(Keys.REFRESH_TOKEN)
            prefs.remove(Keys.EXPIRES_AT)
            prefs.remove(Keys.USER_ID)
            prefs.remove(Keys.USER_EMAIL)
            prefs.remove(Keys.USER_FULL_NAME)
            prefs.remove(Keys.USER_AVATAR_URL)
            prefs.remove(Keys.USER_UPI_ID)
            prefs.remove(Keys.USER_PHONE_NUMBER)
            prefs.remove(Keys.BOOTSTRAP_CACHE_USER_ID)
            prefs.remove(Keys.BOOTSTRAP_CACHE_JSON)
        }
    }

    suspend fun getCachedBootstrap(userId: String): BootstrapResponse? {
        val prefs = context.dataStore.data.first()
        if (prefs[Keys.BOOTSTRAP_CACHE_USER_ID] != userId) return null
        val raw = prefs[Keys.BOOTSTRAP_CACHE_JSON] ?: return null
        return runCatching { json.decodeFromString(BootstrapResponse.serializer(), raw) }.getOrNull()
    }

    suspend fun saveBootstrapCache(userId: String, response: BootstrapResponse) {
        val encoded = runCatching { json.encodeToString(BootstrapResponse.serializer(), response) }.getOrNull()
            ?: return
        context.dataStore.edit { prefs ->
            prefs[Keys.BOOTSTRAP_CACHE_USER_ID] = userId
            prefs[Keys.BOOTSTRAP_CACHE_JSON] = encoded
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
