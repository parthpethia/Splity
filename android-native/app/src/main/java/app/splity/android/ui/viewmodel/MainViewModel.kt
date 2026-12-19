package app.splity.android.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import app.splity.android.core.SplityLogger
import app.splity.android.data.local.SessionStore
import app.splity.android.data.model.ActivityDto
import app.splity.android.data.model.AddFriendRequest
import app.splity.android.data.model.AuthSession
import app.splity.android.data.model.CategoryDto
import app.splity.android.data.model.CreateGroupParticipantInput
import app.splity.android.data.model.CreateGroupRequest
import app.splity.android.data.model.FriendDto
import app.splity.android.data.model.GroupSummaryDto
import app.splity.android.data.remote.AuthOutcome
import app.splity.android.data.remote.SplityApiClient
import app.splity.android.data.remote.SupabaseAuthClient
import app.splity.android.data.remote.UnauthorizedException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class MainUiState(
    val isCheckingAuth: Boolean = true,
    val isBootstrapping: Boolean = false,
    val isRefreshing: Boolean = false,
    val isAuthBusy: Boolean = false,
    val authError: String? = null,
    val authInfo: String? = null,
    val dataError: String? = null,
    val toastMessage: String? = null,
    val groups: List<GroupSummaryDto> = emptyList(),
    val friends: List<FriendDto> = emptyList(),
    val categories: List<CategoryDto> = emptyList(),
    val activities: List<ActivityDto> = emptyList(),
)

class MainViewModel(
    private val sessionStore: SessionStore,
    private val authClient: SupabaseAuthClient,
    val apiClient: SplityApiClient,
) : ViewModel() {

    val session: StateFlow<AuthSession?> = sessionStore.sessionFlow
        .stateIn(viewModelScope, SharingStarted.Eagerly, null)

    val apiBaseUrl: StateFlow<String> = sessionStore.apiBaseUrlFlow
        .stateIn(viewModelScope, SharingStarted.Eagerly, "http://127.0.0.1:3000")

    val themeMode: StateFlow<String> = sessionStore.themeModeFlow
        .stateIn(viewModelScope, SharingStarted.Eagerly, "system")

    val savedUpiMap: StateFlow<Map<String, String>> = sessionStore.savedUpiMapFlow
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyMap())

    private val _uiState = MutableStateFlow(MainUiState())
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            sessionStore.sessionFlow.collect { currentSession ->
                _uiState.value = _uiState.value.copy(isCheckingAuth = false)
                if (currentSession != null) {
                    if (_uiState.value.groups.isEmpty() && !_uiState.value.isBootstrapping) {
                        loadBootstrap(initial = true)
                    }
                } else {
                    _uiState.value = MainUiState(isCheckingAuth = false)
                }
            }
        }
    }

    fun clearToast() {
        _uiState.value = _uiState.value.copy(toastMessage = null)
    }

    fun clearAuthFeedback() {
        _uiState.value = _uiState.value.copy(authError = null, authInfo = null)
    }

    fun showToast(message: String) {
        _uiState.value = _uiState.value.copy(toastMessage = message)
    }

    fun signIn(email: String, password: String) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isAuthBusy = true, authError = null, authInfo = null)
            runCatching { authClient.signInWithPassword(email, password) }
                .onSuccess { outcome ->
                    when (outcome) {
                        is AuthOutcome.Authenticated -> {
                            sessionStore.saveSession(outcome.session)
                            SplityLogger.i("AUTH", "Signed in as ${outcome.session.user.email}")
                            _uiState.value = _uiState.value.copy(isAuthBusy = false)
                        }
                        is AuthOutcome.InfoMessage -> {
                            _uiState.value = _uiState.value.copy(isAuthBusy = false, authInfo = outcome.message)
                        }
                    }
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(
                        isAuthBusy = false,
                        authError = err.message ?: "Sign in failed.",
                    )
                }
        }
    }

    fun signUp(fullName: String, email: String, password: String) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isAuthBusy = true, authError = null, authInfo = null)
            runCatching { authClient.signUp(fullName, email, password) }
                .onSuccess { outcome ->
                    when (outcome) {
                        is AuthOutcome.Authenticated -> {
                            sessionStore.saveSession(outcome.session)
                            SplityLogger.i("AUTH", "Signed up as ${outcome.session.user.email}")
                            _uiState.value = _uiState.value.copy(isAuthBusy = false)
                        }
                        is AuthOutcome.InfoMessage -> {
                            _uiState.value = _uiState.value.copy(isAuthBusy = false, authInfo = outcome.message)
                        }
                    }
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(
                        isAuthBusy = false,
                        authError = err.message ?: "Sign up failed.",
                    )
                }
        }
    }

    fun sendMagicLink(email: String) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isAuthBusy = true, authError = null, authInfo = null)
            runCatching { authClient.sendMagicLink(email) }
                .onSuccess { msg ->
                    _uiState.value = _uiState.value.copy(isAuthBusy = false, authInfo = msg)
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(
                        isAuthBusy = false,
                        authError = err.message ?: "Could not send link.",
                    )
                }
        }
    }

    fun signOut() {
        viewModelScope.launch {
            val token = session.value?.accessToken
            if (token != null) authClient.signOut(token)
            sessionStore.clearSession()
            _uiState.value = MainUiState(isCheckingAuth = false)
            SplityLogger.i("AUTH", "Signed out")
        }
    }

    fun loadBootstrap(initial: Boolean = false) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(
                isBootstrapping = initial && _uiState.value.groups.isEmpty(),
                isRefreshing = !initial,
                dataError = null,
            )
            runCatching { apiClient.bootstrap() }
                .onSuccess { data ->
                    _uiState.value = _uiState.value.copy(
                        isBootstrapping = false,
                        isRefreshing = false,
                        dataError = null,
                        groups = data.groups,
                        friends = data.friends,
                        categories = data.categories,
                        activities = data.activities,
                    )
                }
                .onFailure { err ->
                    if (err is UnauthorizedException) {
                        _uiState.value = _uiState.value.copy(
                            isBootstrapping = false,
                            isRefreshing = false,
                            authError = err.message,
                        )
                    } else {
                        _uiState.value = _uiState.value.copy(
                            isBootstrapping = false,
                            isRefreshing = false,
                            dataError = err.message ?: "Failed to load data.",
                        )
                    }
                }
        }
    }

    fun createGroup(
        name: String,
        groupType: String,
        currency: String,
        currencyCode: String,
        simplifyDebts: Boolean,
        participants: List<CreateGroupParticipantInput>,
        onCreated: (String) -> Unit,
    ) {
        viewModelScope.launch {
            runCatching {
                apiClient.createGroup(
                    CreateGroupRequest(
                        name = name.trim(),
                        currency = currency,
                        currencyCode = currencyCode,
                        groupType = groupType,
                        simplifyDebts = simplifyDebts,
                        participants = participants,
                    ),
                )
            }
                .onSuccess { res ->
                    showToast("Created \"${res.group.name}\"")
                    loadBootstrap()
                    onCreated(res.group.id)
                }
                .onFailure { err ->
                    showToast(err.message ?: "Could not create group")
                }
        }
    }

    fun addFriend(name: String, email: String?, onDone: () -> Unit = {}) {
        viewModelScope.launch {
            runCatching {
                apiClient.addFriend(AddFriendRequest(name = name.trim(), email = email?.trim()?.ifEmpty { null }))
            }
                .onSuccess { res ->
                    val inviteNote = when {
                        res.inviteResult?.sent == true -> " · Invite email sent"
                        res.friend.friendUserId != null -> " · Linked on Splitsy"
                        else -> ""
                    }
                    showToast("Added ${res.friend.name}$inviteNote")
                    loadBootstrap()
                    onDone()
                }
                .onFailure { err ->
                    showToast(err.message ?: "Could not add friend")
                }
        }
    }

    fun sendFriendInvite(friendId: String) {
        viewModelScope.launch {
            runCatching { apiClient.sendFriendInvite(friendId) }
                .onSuccess { res ->
                    val msg = when {
                        res.inviteResult.sent -> "Invite email sent!"
                        res.inviteResult.alreadyJoined -> res.inviteResult.reason ?: "Already on Splitsy!"
                        else -> res.inviteResult.reason ?: res.inviteResult.error ?: "Could not send invite."
                    }
                    showToast(msg)
                    loadBootstrap()
                }
                .onFailure { err ->
                    showToast(err.message ?: "Failed to send invite")
                }
        }
    }

    fun removeFriend(friendId: String) {
        viewModelScope.launch {
            runCatching { apiClient.removeFriend(friendId) }
                .onSuccess {
                    showToast("Friend removed")
                    loadBootstrap()
                }
                .onFailure { err ->
                    showToast(err.message ?: "Could not remove friend")
                }
        }
    }

    fun toggleStarGroup(groupId: String, currentStarred: Boolean) {
        viewModelScope.launch {
            runCatching {
                apiClient.patchGroup(
                    groupId,
                    app.splity.android.data.model.PatchGroupRequest(isStarred = !currentStarred),
                )
            }
                .onSuccess { loadBootstrap() }
                .onFailure { err -> showToast(err.message ?: "Update failed") }
        }
    }

    fun toggleArchiveGroup(groupId: String, currentArchived: Boolean) {
        viewModelScope.launch {
            runCatching {
                apiClient.patchGroup(
                    groupId,
                    app.splity.android.data.model.PatchGroupRequest(isArchived = !currentArchived),
                )
            }
                .onSuccess {
                    showToast(if (!currentArchived) "Group archived" else "Group unarchived")
                    loadBootstrap()
                }
                .onFailure { err -> showToast(err.message ?: "Update failed") }
        }
    }

    fun updateApiBaseUrl(url: String) {
        viewModelScope.launch {
            sessionStore.setApiBaseUrl(url)
            SplityLogger.i("CFG", "API server URL set to $url")
            showToast("Server updated to ${url.trim().trimEnd('/')}")
            if (session.value != null) {
                loadBootstrap()
            }
        }
    }

    fun setThemeMode(mode: String) {
        viewModelScope.launch { sessionStore.setThemeMode(mode) }
    }

    fun saveUpiId(recipientKey: String, upiId: String) {
        viewModelScope.launch {
            sessionStore.saveUpiId(recipientKey, upiId)
        }
    }

    class Factory(
        private val sessionStore: SessionStore,
        private val authClient: SupabaseAuthClient,
        private val apiClient: SplityApiClient,
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return MainViewModel(sessionStore, authClient, apiClient) as T
        }
    }
}
