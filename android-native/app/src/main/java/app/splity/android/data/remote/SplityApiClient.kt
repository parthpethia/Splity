package app.splity.android.data.remote

import android.util.LruCache
import app.splity.android.BuildConfig
import app.splity.android.core.SplityLogger
import app.splity.android.data.local.SessionStore
import app.splity.android.data.model.AddFriendRequest
import app.splity.android.data.model.AddFriendResponse
import app.splity.android.data.model.ApiErrorResponse
import app.splity.android.data.model.AuthSession
import app.splity.android.data.model.AvatarResponse
import app.splity.android.data.model.BootstrapResponse
import app.splity.android.data.model.CreateCommentRequest
import app.splity.android.data.model.CreateCommentResponse
import app.splity.android.data.model.CreateExpenseRequest
import app.splity.android.data.model.CreateGroupRequest
import app.splity.android.data.model.ExpenseDetailResponse
import app.splity.android.data.model.ExpenseIdResponse
import app.splity.android.data.model.FriendDetailResponse
import app.splity.android.data.model.GroupCreateResponse
import app.splity.android.data.model.GroupScreenResponse
import app.splity.android.data.model.InviteParticipantRequest
import app.splity.android.data.model.MatchContactsRequest
import app.splity.android.data.model.MatchContactsResponse
import app.splity.android.data.model.MobileAuthRequest
import app.splity.android.data.model.MobileAuthResponse
import app.splity.android.data.model.PaginatedExpensesResponse
import app.splity.android.data.model.PatchGroupRequest
import app.splity.android.data.model.SendInviteResponse
import app.splity.android.data.model.UpdateProfileRequest
import app.splity.android.data.model.UpdateProfileResponse
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import okhttp3.Cache
import okhttp3.ConnectionPool
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

class UnauthorizedException(message: String = "Session expired. Please sign in again.") :
    Exception(message)

class SplityApiClient(
    private val sessionStore: SessionStore,
    private val authClient: SupabaseAuthClient,
    private val cacheDir: File? = null,
) {
    companion object {
        internal val apiJson = Json {
            ignoreUnknownKeys = true
            coerceInputValues = true
            isLenient = true
            encodeDefaults = true
            explicitNulls = false
        }
    }

    private val json = apiJson
    private val mediaType = "application/json; charset=utf-8".toMediaType()
    private val refreshMutex = Mutex()
    private val baseUrl = BuildConfig.PROD_API_BASE_URL.trimEnd('/')

    private val groupMemoryCache = LruCache<String, GroupScreenResponse>(30)
    private val friendMemoryCache = LruCache<String, FriendDetailResponse>(30)
    private val expenseMemoryCache = LruCache<String, ExpenseDetailResponse>(60)
    private val inFlightGroups = ConcurrentHashMap<String, CompletableDeferred<GroupScreenResponse>>()
    private val inFlightFriends = ConcurrentHashMap<String, CompletableDeferred<FriendDetailResponse>>()
    @Volatile
    private var cachedOwnerUserId: String? = null

    private val client = OkHttpClient.Builder()
        .dns(ResilientDns)
        .connectionPool(ConnectionPool(6, 5, TimeUnit.MINUTES))
        .apply {
            if (cacheDir != null) {
                cache(Cache(File(cacheDir, "splity_http_cache"), 10L * 1024L * 1024L))
            }
        }
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .writeTimeout(25, TimeUnit.SECONDS)
        .build()

    private fun ensureCacheScope(userId: String?) {
        if (userId != null && cachedOwnerUserId != null && cachedOwnerUserId != userId) {
            clearMemoryCaches()
        }
        if (userId != null) {
            cachedOwnerUserId = userId
        }
    }

    fun clearMemoryCaches() {
        groupMemoryCache.evictAll()
        friendMemoryCache.evictAll()
        expenseMemoryCache.evictAll()
    }

    private fun detailCacheFile(userId: String, kind: String, id: String): File? {
        val root = cacheDir ?: return null
        val safeUser = userId.replace(Regex("[^a-zA-Z0-9_-]"), "_")
        val safeId = id.replace(Regex("[^a-zA-Z0-9_-]"), "_")
        val dir = File(root, "detail_cache/$safeUser")
        if (!dir.exists()) dir.mkdirs()
        return File(dir, "${kind}_$safeId.json")
    }

    suspend fun getCachedGroupDetail(groupId: String): GroupScreenResponse? = withContext(Dispatchers.IO) {
        val userId = sessionStore.getSession()?.user?.id ?: return@withContext null
        ensureCacheScope(userId)
        val memKey = "$userId:$groupId"
        groupMemoryCache.get(memKey)?.let { return@withContext it }
        val file = detailCacheFile(userId, "group", groupId) ?: return@withContext null
        if (!file.exists()) return@withContext null
        runCatching {
            json.decodeFromString(GroupScreenResponse.serializer(), file.readText())
        }.getOrNull()?.also { decoded ->
            groupMemoryCache.put(memKey, decoded)
        }
    }

    suspend fun getCachedFriendDetail(friendId: String): FriendDetailResponse? = withContext(Dispatchers.IO) {
        val userId = sessionStore.getSession()?.user?.id ?: return@withContext null
        ensureCacheScope(userId)
        val memKey = "$userId:$friendId"
        friendMemoryCache.get(memKey)?.let { return@withContext it }
        val file = detailCacheFile(userId, "friend", friendId) ?: return@withContext null
        if (!file.exists()) return@withContext null
        runCatching {
            json.decodeFromString(FriendDetailResponse.serializer(), file.readText())
        }.getOrNull()?.also { decoded ->
            friendMemoryCache.put(memKey, decoded)
        }
    }

    fun getCachedExpenseDetail(groupId: String, expenseId: String): ExpenseDetailResponse? {
        val userId = cachedOwnerUserId ?: return null
        return expenseMemoryCache.get("$userId:$groupId:$expenseId")
    }

    suspend fun prefetchGroupDetail(groupId: String) {
        if (getCachedGroupDetail(groupId) != null) return
        runCatching { getGroupDetail(groupId) }
    }

    private fun invalidateGroupCache(groupId: String) {
        val userId = cachedOwnerUserId
        if (userId != null) {
            groupMemoryCache.remove("$userId:$groupId")
            detailCacheFile(userId, "group", groupId)?.delete()
        } else {
            groupMemoryCache.evictAll()
        }
        friendMemoryCache.evictAll()
    }

    private fun invalidateExpenseCache(groupId: String, expenseId: String? = null) {
        val userId = cachedOwnerUserId
        if (userId != null && expenseId != null) {
            expenseMemoryCache.remove("$userId:$groupId:$expenseId")
        } else {
            expenseMemoryCache.evictAll()
        }
        invalidateGroupCache(groupId)
    }

    suspend fun bootstrap(): BootstrapResponse =
        request("GET", "/api/mobile/bootstrap", BootstrapResponse.serializer())

    suspend fun createGroup(body: CreateGroupRequest): GroupCreateResponse =
        request(
            "POST",
            "/api/mobile/groups",
            GroupCreateResponse.serializer(),
            json.encodeToString(CreateGroupRequest.serializer(), body),
        )

    suspend fun getGroupDetail(
        groupId: String,
        offset: Int = 0,
        limit: Int = 60,
    ): GroupScreenResponse {
        if (offset != 0 || limit != 60) {
            return request(
                "GET",
                "/api/mobile/groups/$groupId?offset=$offset&limit=$limit",
                GroupScreenResponse.serializer(),
            )
        }
        val userId = sessionStore.getSession()?.user?.id
        ensureCacheScope(userId)
        val flightKey = "${userId.orEmpty()}:$groupId"
        val created = CompletableDeferred<GroupScreenResponse>()
        val existing = inFlightGroups.putIfAbsent(flightKey, created)
        if (existing != null) {
            return existing.await()
        }
        return try {
            val res = request(
                "GET",
                "/api/mobile/groups/$groupId?offset=$offset&limit=$limit",
                GroupScreenResponse.serializer(),
            )
            if (userId != null) {
                groupMemoryCache.put("$userId:$groupId", res)
                runCatching {
                    detailCacheFile(userId, "group", groupId)
                        ?.writeText(json.encodeToString(GroupScreenResponse.serializer(), res))
                }
            }
            created.complete(res)
            res
        } catch (t: Throwable) {
            created.completeExceptionally(t)
            throw t
        } finally {
            inFlightGroups.remove(flightKey, created)
        }
    }

    suspend fun getGroupExpensesPage(
        groupId: String,
        offset: Int,
        limit: Int = 40,
    ): PaginatedExpensesResponse =
        request(
            "GET",
            "/api/mobile/groups/$groupId/expenses?offset=$offset&limit=$limit",
            PaginatedExpensesResponse.serializer(),
        )

    suspend fun patchGroup(groupId: String, body: PatchGroupRequest) {
        requestUnit(
            "PATCH",
            "/api/mobile/groups/$groupId",
            json.encodeToString(PatchGroupRequest.serializer(), body),
        )
        invalidateGroupCache(groupId)
    }

    suspend fun leaveGroup(groupId: String) {
        requestUnit("DELETE", "/api/mobile/groups/$groupId")
        invalidateGroupCache(groupId)
    }

    suspend fun deleteGroup(groupId: String) {
        requestUnit("DELETE", "/api/mobile/groups/$groupId?mode=delete")
        invalidateGroupCache(groupId)
    }

    suspend fun createExpense(groupId: String, body: CreateExpenseRequest): ExpenseIdResponse =
        request(
            "POST",
            "/api/mobile/groups/$groupId/expenses",
            ExpenseIdResponse.serializer(),
            json.encodeToString(CreateExpenseRequest.serializer(), body),
        ).also { invalidateExpenseCache(groupId) }

    suspend fun getExpenseDetail(groupId: String, expenseId: String): ExpenseDetailResponse {
        val userId = sessionStore.getSession()?.user?.id
        ensureCacheScope(userId)
        val res = request(
            "GET",
            "/api/mobile/groups/$groupId/expenses/$expenseId",
            ExpenseDetailResponse.serializer(),
        )
        if (userId != null) {
            expenseMemoryCache.put("$userId:$groupId:$expenseId", res)
        }
        return res
    }

    suspend fun updateExpense(
        groupId: String,
        expenseId: String,
        body: CreateExpenseRequest,
    ): ExpenseIdResponse =
        request(
            "PATCH",
            "/api/mobile/groups/$groupId/expenses/$expenseId",
            ExpenseIdResponse.serializer(),
            json.encodeToString(CreateExpenseRequest.serializer(), body),
        ).also { invalidateExpenseCache(groupId, expenseId) }

    suspend fun deleteExpense(groupId: String, expenseId: String, participantId: String? = null) {
        val query = if (participantId != null) "?participantId=$participantId" else ""
        requestUnit("DELETE", "/api/mobile/groups/$groupId/expenses/$expenseId$query")
        invalidateExpenseCache(groupId, expenseId)
    }

    suspend fun addComment(
        groupId: String,
        expenseId: String,
        body: CreateCommentRequest,
    ): CreateCommentResponse =
        request(
            "POST",
            "/api/mobile/groups/$groupId/expenses/$expenseId/comments",
            CreateCommentResponse.serializer(),
            json.encodeToString(CreateCommentRequest.serializer(), body),
        ).also { invalidateExpenseCache(groupId, expenseId) }

    suspend fun deleteComment(groupId: String, expenseId: String, commentId: String) {
        requestUnit(
            "DELETE",
            "/api/mobile/groups/$groupId/expenses/$expenseId/comments?commentId=$commentId",
        )
        invalidateExpenseCache(groupId, expenseId)
    }

    suspend fun addFriend(body: AddFriendRequest): AddFriendResponse =
        request(
            "POST",
            "/api/mobile/friends",
            AddFriendResponse.serializer(),
            json.encodeToString(AddFriendRequest.serializer(), body),
        ).also { friendMemoryCache.evictAll() }

    suspend fun matchContacts(body: MatchContactsRequest): MatchContactsResponse =
        request(
            "POST",
            "/api/mobile/contacts/match",
            MatchContactsResponse.serializer(),
            json.encodeToString(MatchContactsRequest.serializer(), body),
        )

    suspend fun sendFriendInvite(friendId: String): SendInviteResponse =
        request(
            "POST",
            "/api/mobile/friends/$friendId/invite",
            SendInviteResponse.serializer(),
            "{}",
        ).also {
            val userId = cachedOwnerUserId
            if (userId != null) {
                friendMemoryCache.remove("$userId:$friendId")
                detailCacheFile(userId, "friend", friendId)?.delete()
            }
        }

    suspend fun inviteGroupParticipant(groupId: String, participantId: String): SendInviteResponse =
        request(
            "POST",
            "/api/mobile/groups/$groupId/invite",
            SendInviteResponse.serializer(),
            json.encodeToString(InviteParticipantRequest.serializer(), InviteParticipantRequest(participantId)),
        ).also { invalidateGroupCache(groupId) }

    suspend fun removeFriend(friendId: String) {
        requestUnit("DELETE", "/api/mobile/friends/$friendId")
        val userId = cachedOwnerUserId
        if (userId != null) {
            friendMemoryCache.remove("$userId:$friendId")
            detailCacheFile(userId, "friend", friendId)?.delete()
        } else {
            friendMemoryCache.evictAll()
        }
    }

    suspend fun getFriendDetail(friendId: String): FriendDetailResponse {
        val userId = sessionStore.getSession()?.user?.id
        ensureCacheScope(userId)
        val flightKey = "${userId.orEmpty()}:$friendId"
        val created = CompletableDeferred<FriendDetailResponse>()
        val existing = inFlightFriends.putIfAbsent(flightKey, created)
        if (existing != null) {
            return existing.await()
        }
        return try {
            val res = request("GET", "/api/mobile/friends/$friendId", FriendDetailResponse.serializer())
            if (userId != null) {
                friendMemoryCache.put("$userId:$friendId", res)
                runCatching {
                    detailCacheFile(userId, "friend", friendId)
                        ?.writeText(json.encodeToString(FriendDetailResponse.serializer(), res))
                }
            }
            created.complete(res)
            res
        } catch (t: Throwable) {
            created.completeExceptionally(t)
            throw t
        } finally {
            inFlightFriends.remove(flightKey, created)
        }
    }

    suspend fun mobileAuth(body: MobileAuthRequest): AuthOutcome = withContext(Dispatchers.IO) {
        val fullUrl = "$baseUrl/api/mobile/auth"
        val jsonBody = json.encodeToString(MobileAuthRequest.serializer(), body)
        SplityLogger.net("--> POST $fullUrl (${body.action})")

        val req = Request.Builder()
            .url(fullUrl)
            .addHeader("Accept", "application/json")
            .post(jsonBody.toRequestBody(mediaType))
            .build()

        val response = try {
            client.newCall(req).execute()
        } catch (e: Exception) {
            SplityLogger.e("NET", "POST /api/mobile/auth network error", e)
            throw IllegalStateException("Cannot reach server at $baseUrl (${e.message ?: "connection error"})")
        }

        response.use { res ->
            val raw = res.body?.string().orEmpty()
            SplityLogger.net("<-- ${res.code} POST /api/mobile/auth")
            if (!res.isSuccessful) {
                throw IllegalStateException(extractErrorMessage(raw, res.code, "Authentication failed"))
            }

            val parsed = decodePayload(MobileAuthResponse.serializer(), raw, "/api/mobile/auth")
            val s = parsed.session
            if (s != null) {
                AuthOutcome.Authenticated(
                    AuthSession(
                        accessToken = s.accessToken,
                        refreshToken = s.refreshToken,
                        expiresAtEpochSec = s.expiresAt,
                        user = s.user,
                    ),
                )
            } else {
                AuthOutcome.InfoMessage(
                    parsed.message ?: "Please check your email inbox to continue.",
                )
            }
        }
    }

    suspend fun getProfile(): UpdateProfileResponse =
        request("GET", "/api/mobile/profile", UpdateProfileResponse.serializer())

    suspend fun updateProfile(body: UpdateProfileRequest): UpdateProfileResponse =
        request(
            "PATCH",
            "/api/mobile/profile",
            UpdateProfileResponse.serializer(),
            json.encodeToString(UpdateProfileRequest.serializer(), body),
        )

    suspend fun uploadAvatar(bytes: ByteArray, mimeType: String, fileName: String): AvatarResponse =
        withContext(Dispatchers.IO) {
            val token = getValidAccessToken()
            val fullUrl = "$baseUrl/api/mobile/profile/avatar"
            val fileMediaType = mimeType.toMediaType()
            val multipart = MultipartBody.Builder()
                .setType(MultipartBody.FORM)
                .addFormDataPart(
                    "avatar",
                    fileName,
                    bytes.toRequestBody(fileMediaType),
                )
                .build()

            val req = Request.Builder()
                .url(fullUrl)
                .addHeader("Authorization", "Bearer $token")
                .addHeader("Accept", "application/json")
                .post(multipart)
                .build()

            val response = try {
                client.newCall(req).execute()
            } catch (e: Exception) {
                throw IllegalStateException("Upload failed (${e.message ?: "connection error"})")
            }

            response.use { res ->
                val raw = res.body?.string().orEmpty()
                if (res.code == 401) {
                    val refreshed = forceRefreshToken()
                    if (refreshed != null) {
                        val retryReq = req.newBuilder()
                            .header("Authorization", "Bearer $refreshed")
                            .build()
                        client.newCall(retryReq).execute().use { retryRes ->
                            val retryRaw = retryRes.body?.string().orEmpty()
                            if (!retryRes.isSuccessful) {
                                throw IllegalStateException(extractErrorMessage(retryRaw, retryRes.code, "Upload failed"))
                            }
                            return@withContext decodePayload(
                                AvatarResponse.serializer(),
                                retryRaw,
                                "/api/mobile/profile/avatar",
                            )
                        }
                    }
                    sessionStore.clearSession()
                    throw UnauthorizedException()
                }
                if (!res.isSuccessful) {
                    throw IllegalStateException(extractErrorMessage(raw, res.code, "Upload failed"))
                }
                decodePayload(AvatarResponse.serializer(), raw, "/api/mobile/profile/avatar")
            }
        }

    suspend fun removeAvatar(): AvatarResponse =
        request("DELETE", "/api/mobile/profile/avatar", AvatarResponse.serializer())

    private suspend fun requestUnit(method: String, path: String, jsonBody: String? = null) {
        request(method, path, String.serializer(), jsonBody, ignoreBody = true)
    }

    private suspend fun <T> request(
        method: String,
        path: String,
        serializer: KSerializer<T>,
        jsonBody: String? = null,
        ignoreBody: Boolean = false,
        retried: Boolean = false,
    ): T = withContext(Dispatchers.IO) {
        val token = getValidAccessToken()
        val fullUrl = "$baseUrl$path"

        val startMs = System.currentTimeMillis()
        SplityLogger.net("--> $method $fullUrl")

        val builder = Request.Builder()
            .url(fullUrl)
            .addHeader("Authorization", "Bearer $token")
            .addHeader("Accept", "application/json")

        val reqBody = jsonBody?.toRequestBody(mediaType)
        when (method) {
            "GET" -> builder.get()
            "POST" -> builder.post(reqBody ?: "{}".toRequestBody(mediaType))
            "PATCH" -> builder.patch(reqBody ?: "{}".toRequestBody(mediaType))
            "DELETE" -> if (reqBody != null) builder.delete(reqBody) else builder.delete()
            else -> builder.method(method, reqBody)
        }

        val response = try {
            client.newCall(builder.build()).execute()
        } catch (e: Exception) {
            SplityLogger.e("NET", "$method $path network error", e)
            throw IllegalStateException("Cannot reach server at $baseUrl (${e.message ?: "connection error"})")
        }

        response.use { res ->
            val elapsed = System.currentTimeMillis() - startMs
            val raw = res.body?.string().orEmpty()
            SplityLogger.net("<-- ${res.code} $method $path (${elapsed}ms)")

            if (res.code == 401 && !retried) {
                SplityLogger.w("AUTH", "401 on $path — attempting token refresh")
                val refreshed = forceRefreshToken()
                if (refreshed != null) {
                    return@withContext request(method, path, serializer, jsonBody, ignoreBody, retried = true)
                }
                sessionStore.clearSession()
                throw UnauthorizedException()
            }

            if (res.code == 401) {
                sessionStore.clearSession()
                throw UnauthorizedException()
            }

            if (!res.isSuccessful) {
                val msg = extractErrorMessage(raw, res.code, "Server error")
                SplityLogger.e("API", "$method $path -> ${res.code}: $msg")
                throw IllegalStateException(msg)
            }

            if (ignoreBody) {
                @Suppress("UNCHECKED_CAST")
                return@withContext "" as T
            }

            return@withContext decodePayload(serializer, raw, path)
        }
    }

    private fun extractErrorMessage(raw: String, code: Int, fallbackPrefix: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty() || trimmed.startsWith("<")) {
            return "$fallbackPrefix (HTTP $code)"
        }
        return runCatching {
            val err = json.decodeFromString(ApiErrorResponse.serializer(), trimmed)
            err.error ?: err.message ?: err.errorDescription ?: err.msg ?: "$fallbackPrefix (HTTP $code)"
        }.getOrDefault("$fallbackPrefix (HTTP $code)")
    }

    private fun <T> decodePayload(serializer: KSerializer<T>, raw: String, path: String): T {
        val trimmed = raw.trim()
        if (trimmed.startsWith("<")) {
            SplityLogger.e("JSON", "Received HTML instead of JSON from $path")
            throw IllegalStateException("Server returned an HTML error page for $path. Please try again.")
        }
        return try {
            json.decodeFromString(serializer, trimmed)
        } catch (e: Exception) {
            val snippet = trimmed.take(220)
            SplityLogger.e("JSON", "Failed decoding $path: ${e.message} | raw=$snippet", e)
            throw IllegalStateException("Could not read server data (${e.message?.take(80) ?: "format mismatch"}). Please update or retry.")
        }
    }

    private suspend fun getValidAccessToken(): String {
        val session = sessionStore.getSession() ?: throw UnauthorizedException()
        val nowSec = System.currentTimeMillis() / 1000
        if (session.expiresAtEpochSec - nowSec > 60) {
            return session.accessToken
        }
        return forceRefreshToken() ?: session.accessToken
    }

    private suspend fun forceRefreshToken(): String? = refreshMutex.withLock {
        val session = sessionStore.getSession() ?: return null
        val nowSec = System.currentTimeMillis() / 1000
        if (session.expiresAtEpochSec - nowSec > 90) {
            return session.accessToken
        }
        return runCatching {
            val updated = authClient.refreshSession(session.refreshToken)
            val merged = updated.copy(
                user = updated.user.copy(
                    fullName = updated.user.fullName ?: session.user.fullName,
                    avatarUrl = updated.user.avatarUrl ?: session.user.avatarUrl,
                    upiId = updated.user.upiId ?: session.user.upiId,
                    phoneNumber = updated.user.phoneNumber ?: session.user.phoneNumber,
                ),
            )
            sessionStore.saveSession(merged)
            SplityLogger.i("AUTH", "Refreshed Supabase access token")
            merged.accessToken
        }.onFailure {
            SplityLogger.e("AUTH", "Token refresh failed", it)
        }.getOrNull()
    }
}
