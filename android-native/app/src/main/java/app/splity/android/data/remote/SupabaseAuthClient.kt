package app.splity.android.data.remote

import app.splity.android.BuildConfig
import app.splity.android.core.SplityLogger
import app.splity.android.data.model.ApiErrorResponse
import app.splity.android.data.model.AuthSession
import app.splity.android.data.model.AuthenticatedUser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

@Serializable
private data class SupabaseTokenResponse(
    @SerialName("access_token") val accessToken: String? = null,
    @SerialName("refresh_token") val refreshToken: String? = null,
    @SerialName("expires_in") val expiresIn: Long? = null,
    @SerialName("expires_at") val expiresAt: Long? = null,
    val user: SupabaseUserPayload? = null,
)

@Serializable
private data class SupabaseUserPayload(
    val id: String,
    val email: String? = null,
    @SerialName("user_metadata") val userMetadata: JsonObject? = null,
)

@Serializable
private data class PasswordSignInBody(
    val email: String,
    val password: String,
)

@Serializable
private data class SignUpDataBody(
    @SerialName("full_name") val fullName: String,
)

@Serializable
private data class SignUpBody(
    val email: String,
    val password: String,
    val data: SignUpDataBody,
)

@Serializable
private data class MagicLinkBody(
    val email: String,
    @SerialName("create_user") val createUser: Boolean = true,
)

@Serializable
private data class RefreshBody(
    @SerialName("refresh_token") val refreshToken: String,
)

sealed class AuthOutcome {
    data class Authenticated(val session: AuthSession) : AuthOutcome()
    data class InfoMessage(val message: String) : AuthOutcome()
}

class SupabaseAuthClient {
    private val json = Json {
        ignoreUnknownKeys = true
        coerceInputValues = true
        isLenient = true
    }
    private val mediaType = "application/json; charset=utf-8".toMediaType()
    private val client = OkHttpClient.Builder()
        .dns(ResilientDns)
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    private val baseUrl = BuildConfig.SUPABASE_URL.trimEnd('/')
    private val apiKey = BuildConfig.SUPABASE_PUBLISHABLE_KEY
    private val emailRedirectTo: String
        get() = URLEncoder.encode(
            "${BuildConfig.PROD_API_BASE_URL.trimEnd('/')}/auth/callback",
            "UTF-8",
        )

    suspend fun signInWithPassword(email: String, password: String): AuthOutcome =
        withContext(Dispatchers.IO) {
            val payload = json.encodeToString(
                PasswordSignInBody.serializer(),
                PasswordSignInBody(email.trim(), password),
            )
            SplityLogger.net("POST /auth/v1/token (password)")
            val req = Request.Builder()
                .url("$baseUrl/auth/v1/token?grant_type=password")
                .addHeader("apikey", apiKey)
                .addHeader("Content-Type", "application/json")
                .post(payload.toRequestBody(mediaType))
                .build()

            client.newCall(req).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                if (!res.isSuccessful) {
                    val err = parseError(raw, "Sign in failed (${res.code})")
                    SplityLogger.e("AUTH", "Sign in failed: $err")
                    throw IllegalStateException(err)
                }
                val parsed = json.decodeFromString(SupabaseTokenResponse.serializer(), raw)
                AuthOutcome.Authenticated(toSession(parsed))
            }
        }

    suspend fun signUp(fullName: String, email: String, password: String): AuthOutcome =
        withContext(Dispatchers.IO) {
            val payload = json.encodeToString(
                SignUpBody.serializer(),
                SignUpBody(email.trim(), password, SignUpDataBody(fullName.trim())),
            )
            SplityLogger.net("POST /auth/v1/signup")
            val req = Request.Builder()
                .url("$baseUrl/auth/v1/signup?redirect_to=$emailRedirectTo")
                .addHeader("apikey", apiKey)
                .addHeader("Content-Type", "application/json")
                .post(payload.toRequestBody(mediaType))
                .build()

            client.newCall(req).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                if (!res.isSuccessful) {
                    val err = parseError(raw, "Sign up failed (${res.code})")
                    SplityLogger.e("AUTH", "Sign up failed: $err")
                    throw IllegalStateException(err)
                }
                val parsed = json.decodeFromString(SupabaseTokenResponse.serializer(), raw)
                if (!parsed.accessToken.isNullOrBlank() && !parsed.refreshToken.isNullOrBlank() && parsed.user != null) {
                    AuthOutcome.Authenticated(toSession(parsed))
                } else {
                    AuthOutcome.InfoMessage(
                        "Account created! Check your email inbox to confirm your account, then sign in."
                    )
                }
            }
        }

    suspend fun sendMagicLink(email: String): String =
        withContext(Dispatchers.IO) {
            val payload = json.encodeToString(
                MagicLinkBody.serializer(),
                MagicLinkBody(email.trim()),
            )
            SplityLogger.net("POST /auth/v1/otp")
            val req = Request.Builder()
                .url("$baseUrl/auth/v1/otp?redirect_to=$emailRedirectTo")
                .addHeader("apikey", apiKey)
                .addHeader("Content-Type", "application/json")
                .post(payload.toRequestBody(mediaType))
                .build()

            client.newCall(req).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                if (!res.isSuccessful) {
                    val err = parseError(raw, "Could not send sign-in link (${res.code})")
                    SplityLogger.e("AUTH", "OTP failed: $err")
                    throw IllegalStateException(err)
                }
                "Magic link sent! Open the link from your email, or sign in with password."
            }
        }

    suspend fun refreshSession(refreshToken: String): AuthSession =
        withContext(Dispatchers.IO) {
            val payload = json.encodeToString(
                RefreshBody.serializer(),
                RefreshBody(refreshToken),
            )
            SplityLogger.net("POST /auth/v1/token (refresh)")
            val req = Request.Builder()
                .url("$baseUrl/auth/v1/token?grant_type=refresh_token")
                .addHeader("apikey", apiKey)
                .addHeader("Content-Type", "application/json")
                .post(payload.toRequestBody(mediaType))
                .build()

            client.newCall(req).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                if (!res.isSuccessful) {
                    val err = parseError(raw, "Session expired (${res.code})")
                    SplityLogger.e("AUTH", "Refresh failed: $err")
                    throw IllegalStateException(err)
                }
                val parsed = json.decodeFromString(SupabaseTokenResponse.serializer(), raw)
                toSession(parsed)
            }
        }

    suspend fun signOut(accessToken: String) = withContext(Dispatchers.IO) {
        runCatching {
            val req = Request.Builder()
                .url("$baseUrl/auth/v1/logout")
                .addHeader("apikey", apiKey)
                .addHeader("Authorization", "Bearer $accessToken")
                .post("{}".toRequestBody(mediaType))
                .build()
            client.newCall(req).execute().close()
        }
    }

    private fun toSession(res: SupabaseTokenResponse): AuthSession {
        val access = res.accessToken ?: throw IllegalStateException("Missing access token")
        val refresh = res.refreshToken ?: throw IllegalStateException("Missing refresh token")
        val userPayload = res.user ?: throw IllegalStateException("Missing user info")
        val nowSec = System.currentTimeMillis() / 1000
        val expiresAt = res.expiresAt ?: (nowSec + (res.expiresIn ?: 3600L))
        val meta = userPayload.userMetadata
        val fullName = meta?.get("full_name")?.jsonPrimitive?.contentOrNull
            ?: meta?.get("name")?.jsonPrimitive?.contentOrNull

        return AuthSession(
            accessToken = access,
            refreshToken = refresh,
            expiresAtEpochSec = expiresAt,
            user = AuthenticatedUser(
                id = userPayload.id,
                email = userPayload.email,
                fullName = fullName,
            ),
        )
    }

    private fun parseError(raw: String, fallback: String): String {
        if (raw.isBlank()) return fallback
        return runCatching {
            val parsed = json.decodeFromString(ApiErrorResponse.serializer(), raw)
            parsed.errorDescription ?: parsed.msg ?: parsed.message ?: parsed.error ?: fallback
        }.getOrDefault(fallback)
    }
}
