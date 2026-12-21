package app.splity.android.ui.viewmodel

import android.content.Context
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import app.splity.android.core.DeviceContact
import app.splity.android.core.SplityLogger
import app.splity.android.core.readDeviceContacts
import app.splity.android.data.local.SessionStore
import app.splity.android.data.model.ActivityDto
import app.splity.android.data.model.AddFriendRequest
import app.splity.android.data.model.AuthSession
import app.splity.android.data.model.CategoryDto
import app.splity.android.data.model.ContactMatchInput
import app.splity.android.data.model.CreateGroupParticipantInput
import app.splity.android.data.model.CreateGroupRequest
import app.splity.android.data.model.FriendDto
import app.splity.android.data.model.GroupSummaryDto
import app.splity.android.data.model.MatchContactsRequest
import app.splity.android.data.model.MatchedContactDto
import app.splity.android.data.model.MobileAuthRequest
import app.splity.android.data.model.UpdateProfileRequest
import app.splity.android.data.remote.AuthOutcome
import app.splity.android.data.remote.SplityApiClient
import app.splity.android.data.remote.SupabaseAuthClient
import app.splity.android.data.remote.UnauthorizedException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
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
    val isCreatingGroup: Boolean = false,
    val isAddingFriend: Boolean = false,
    val isProfileSaving: Boolean = false,
    val isAvatarBusy: Boolean = false,
    val busyGroupIds: Set<String> = emptySet(),
    val busyFriendIds: Set<String> = emptySet(),
    val busyContactIds: Set<String> = emptySet(),
    val isSyncingContacts: Boolean = false,
    val contactsSyncedOnce: Boolean = false,
    val contactsError: String? = null,
    val deviceContacts: List<DeviceContact> = emptyList(),
    val matchedContacts: List<MatchedContactDto> = emptyList(),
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

    val themeMode: StateFlow<String> = sessionStore.themeModeFlow
        .stateIn(viewModelScope, SharingStarted.Eagerly, "system")

    val savedUpiMap: StateFlow<Map<String, String>> = sessionStore.savedUpiMapFlow
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyMap())

    private val _uiState = MutableStateFlow(MainUiState())
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

    private var prefetchJob: Job? = null

    init {
        viewModelScope.launch {
            sessionStore.sessionFlow.collect { currentSession ->
                _uiState.value = _uiState.value.copy(isCheckingAuth = false)
                if (currentSession != null) {
                    if (_uiState.value.groups.isEmpty() && !_uiState.value.isBootstrapping) {
                        val cached = sessionStore.getCachedBootstrap(currentSession.user.id)
                        if (cached != null) {
                            _uiState.value = _uiState.value.copy(
                                isBootstrapping = false,
                                groups = cached.groups,
                                friends = cached.friends,
                                categories = cached.categories,
                                activities = cached.activities,
                            )
                            schedulePrefetch(cached.groups)
                            loadBootstrap(initial = false)
                        } else {
                            loadBootstrap(initial = true)
                        }
                    }
                } else {
                    prefetchJob?.cancel()
                    apiClient.clearMemoryCaches()
                    _uiState.value = MainUiState(isCheckingAuth = false)
                }
            }
        }
    }

    private fun schedulePrefetch(groups: List<GroupSummaryDto>) {
        val candidates = groups
            .asSequence()
            .filter { !it.isArchived }
            .sortedByDescending { it.isStarred }
            .take(3)
            .map { it.id }
            .toList()
        if (candidates.isEmpty()) return
        prefetchJob?.cancel()
        prefetchJob = viewModelScope.launch(Dispatchers.IO) {
            delay(350)
            for (gid in candidates) {
                apiClient.prefetchGroupDetail(gid)
                delay(150)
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

    fun signIn(identifier: String, password: String) {
        if (_uiState.value.isAuthBusy) return
        _uiState.value = _uiState.value.copy(isAuthBusy = true, authError = null, authInfo = null)
        viewModelScope.launch {
            runCatching {
                apiClient.mobileAuth(
                    MobileAuthRequest(
                        action = "sign_in",
                        identifier = identifier.trim(),
                        password = password,
                    ),
                )
            }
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

    fun signUp(fullName: String, email: String, phoneNumber: String, password: String) {
        if (_uiState.value.isAuthBusy) return
        _uiState.value = _uiState.value.copy(isAuthBusy = true, authError = null, authInfo = null)
        viewModelScope.launch {
            runCatching {
                apiClient.mobileAuth(
                    MobileAuthRequest(
                        action = "sign_up",
                        fullName = fullName.trim(),
                        email = email.trim(),
                        phoneNumber = phoneNumber.trim(),
                        password = password,
                    ),
                )
            }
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

    fun sendMagicLink(identifier: String) {
        if (_uiState.value.isAuthBusy) return
        _uiState.value = _uiState.value.copy(isAuthBusy = true, authError = null, authInfo = null)
        viewModelScope.launch {
            runCatching {
                val res = apiClient.mobileAuth(
                    MobileAuthRequest(
                        action = "magic_link",
                        identifier = identifier.trim(),
                    ),
                )
                when (res) {
                    is AuthOutcome.InfoMessage -> res.message
                    is AuthOutcome.Authenticated -> "Signed in!"
                }
            }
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

    fun sendForgotPassword(identifier: String) {
        if (_uiState.value.isAuthBusy) return
        _uiState.value = _uiState.value.copy(isAuthBusy = true, authError = null, authInfo = null)
        viewModelScope.launch {
            runCatching {
                val res = apiClient.mobileAuth(
                    MobileAuthRequest(
                        action = "forgot_password",
                        identifier = identifier.trim(),
                    ),
                )
                when (res) {
                    is AuthOutcome.InfoMessage -> res.message
                    is AuthOutcome.Authenticated -> "Reset link sent!"
                }
            }
                .onSuccess { msg ->
                    _uiState.value = _uiState.value.copy(isAuthBusy = false, authInfo = msg)
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(
                        isAuthBusy = false,
                        authError = err.message ?: "Could not send password reset email.",
                    )
                }
        }
    }

    fun signOut() {
        viewModelScope.launch {
            prefetchJob?.cancel()
            val token = session.value?.accessToken
            if (token != null) authClient.signOut(token)
            apiClient.clearMemoryCaches()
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
                    sessionStore.updateUser(data.user)
                    sessionStore.saveBootstrapCache(data.user.id, data)
                    _uiState.value = _uiState.value.copy(
                        isBootstrapping = false,
                        isRefreshing = false,
                        dataError = null,
                        groups = data.groups,
                        friends = data.friends,
                        categories = data.categories,
                        activities = data.activities,
                    )
                    schedulePrefetch(data.groups)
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
        if (_uiState.value.isCreatingGroup) return
        _uiState.value = _uiState.value.copy(isCreatingGroup = true)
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
                    _uiState.value = _uiState.value.copy(isCreatingGroup = false)
                    showToast("Created \"${res.group.name}\"")
                    loadBootstrap()
                    onCreated(res.group.id)
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isCreatingGroup = false)
                    showToast(err.message ?: "Could not create group")
                }
        }
    }

    fun onGroupDeleted(groupId: String) {
        val remainingGroups = _uiState.value.groups.filterNot { it.id == groupId }
        val remainingActivities = _uiState.value.activities.filterNot { it.groupId == groupId }
        _uiState.value = _uiState.value.copy(
            groups = remainingGroups,
            activities = remainingActivities,
        )
        loadBootstrap()
    }

    fun addFriend(name: String, email: String?, onDone: () -> Unit = {}) {
        if (_uiState.value.isAddingFriend) return
        _uiState.value = _uiState.value.copy(isAddingFriend = true)
        viewModelScope.launch {
            runCatching {
                apiClient.addFriend(AddFriendRequest(name = name.trim(), email = email?.trim()?.ifEmpty { null }))
            }
                .onSuccess { res ->
                    _uiState.value = _uiState.value.copy(isAddingFriend = false)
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
                    _uiState.value = _uiState.value.copy(isAddingFriend = false)
                    showToast(err.message ?: "Could not add friend")
                }
        }
    }

    fun syncDeviceContacts(context: Context, force: Boolean = false) {
        if (_uiState.value.isSyncingContacts) return
        if (!force && _uiState.value.contactsSyncedOnce) return
        val appContext = context.applicationContext
        _uiState.value = _uiState.value.copy(isSyncingContacts = true, contactsError = null)
        viewModelScope.launch {
            runCatching {
                val contacts = readDeviceContacts(appContext)
                if (contacts.isEmpty()) {
                    contacts to emptyList<MatchedContactDto>()
                } else {
                    val payload = MatchContactsRequest(
                        contacts = contacts.map { c ->
                            ContactMatchInput(
                                id = c.id,
                                name = c.name,
                                phones = c.normalizedPhones,
                                emails = c.emails,
                            )
                        },
                    )
                    val matched = apiClient.matchContacts(payload).matches
                    contacts to matched
                }
            }
                .onSuccess { (contacts, matched) ->
                    _uiState.value = _uiState.value.copy(
                        isSyncingContacts = false,
                        contactsSyncedOnce = true,
                        contactsError = null,
                        deviceContacts = contacts,
                        matchedContacts = matched,
                    )
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(
                        isSyncingContacts = false,
                        contactsSyncedOnce = true,
                        contactsError = err.message ?: "Could not check contacts right now.",
                    )
                }
        }
    }

    fun addFriendFromContact(
        contactId: String,
        name: String,
        email: String?,
        friendUserId: String?,
        onDone: () -> Unit = {},
    ) {
        if (contactId in _uiState.value.busyContactIds) return
        _uiState.value = _uiState.value.copy(
            busyContactIds = _uiState.value.busyContactIds + contactId,
        )
        viewModelScope.launch {
            runCatching {
                apiClient.addFriend(
                    AddFriendRequest(
                        name = name.trim(),
                        email = email?.trim()?.ifEmpty { null },
                        friendUserId = friendUserId,
                    ),
                )
            }
                .onSuccess { res ->
                    val updatedMatches = _uiState.value.matchedContacts.map { m ->
                        if (m.contactId == contactId || (friendUserId != null && m.splitsyUserId == friendUserId)) {
                            m.copy(alreadyFriend = true, friendId = res.friend.id)
                        } else {
                            m
                        }
                    }
                    _uiState.value = _uiState.value.copy(
                        busyContactIds = _uiState.value.busyContactIds - contactId,
                        matchedContacts = updatedMatches,
                    )
                    val note = when {
                        res.inviteResult?.sent == true -> " · Invite email sent"
                        res.friend.friendUserId != null -> " · Added & linked on Splitsy"
                        else -> ""
                    }
                    showToast("${res.friend.name}$note")
                    loadBootstrap()
                    onDone()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(
                        busyContactIds = _uiState.value.busyContactIds - contactId,
                    )
                    showToast(err.message ?: "Could not add contact")
                }
        }
    }

    fun sendFriendInvite(friendId: String) {
        if (friendId in _uiState.value.busyFriendIds) return
        _uiState.value = _uiState.value.copy(busyFriendIds = _uiState.value.busyFriendIds + friendId)
        viewModelScope.launch {
            runCatching { apiClient.sendFriendInvite(friendId) }
                .onSuccess { res ->
                    _uiState.value = _uiState.value.copy(busyFriendIds = _uiState.value.busyFriendIds - friendId)
                    val msg = when {
                        res.inviteResult.sent -> "Invite email sent!"
                        res.inviteResult.alreadyJoined -> res.inviteResult.reason ?: "Already on Splitsy!"
                        else -> res.inviteResult.reason ?: res.inviteResult.error ?: "Could not send invite."
                    }
                    showToast(msg)
                    loadBootstrap()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(busyFriendIds = _uiState.value.busyFriendIds - friendId)
                    showToast(err.message ?: "Failed to send invite")
                }
        }
    }

    fun removeFriend(friendId: String) {
        if (friendId in _uiState.value.busyFriendIds) return
        _uiState.value = _uiState.value.copy(busyFriendIds = _uiState.value.busyFriendIds + friendId)
        viewModelScope.launch {
            runCatching { apiClient.removeFriend(friendId) }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(
                        busyFriendIds = _uiState.value.busyFriendIds - friendId,
                        friends = _uiState.value.friends.filterNot { it.id == friendId },
                    )
                    showToast("Friend removed")
                    loadBootstrap()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(busyFriendIds = _uiState.value.busyFriendIds - friendId)
                    showToast(err.message ?: "Could not remove friend")
                }
        }
    }

    fun toggleStarGroup(groupId: String, currentStarred: Boolean) {
        if (groupId in _uiState.value.busyGroupIds) return
        _uiState.value = _uiState.value.copy(busyGroupIds = _uiState.value.busyGroupIds + groupId)
        viewModelScope.launch {
            runCatching {
                apiClient.patchGroup(
                    groupId,
                    app.splity.android.data.model.PatchGroupRequest(isStarred = !currentStarred),
                )
            }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(busyGroupIds = _uiState.value.busyGroupIds - groupId)
                    loadBootstrap()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(busyGroupIds = _uiState.value.busyGroupIds - groupId)
                    showToast(err.message ?: "Update failed")
                }
        }
    }

    fun toggleArchiveGroup(groupId: String, currentArchived: Boolean) {
        if (groupId in _uiState.value.busyGroupIds) return
        _uiState.value = _uiState.value.copy(busyGroupIds = _uiState.value.busyGroupIds + groupId)
        viewModelScope.launch {
            runCatching {
                apiClient.patchGroup(
                    groupId,
                    app.splity.android.data.model.PatchGroupRequest(isArchived = !currentArchived),
                )
            }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(busyGroupIds = _uiState.value.busyGroupIds - groupId)
                    showToast(if (!currentArchived) "Group archived" else "Group unarchived")
                    loadBootstrap()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(busyGroupIds = _uiState.value.busyGroupIds - groupId)
                    showToast(err.message ?: "Update failed")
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

    fun updateProfile(
        fullName: String,
        upiId: String?,
        phoneNumber: String?,
        onDone: (() -> Unit)? = null,
    ) {
        if (_uiState.value.isProfileSaving) return
        _uiState.value = _uiState.value.copy(isProfileSaving = true)
        viewModelScope.launch {
            runCatching {
                apiClient.updateProfile(
                    UpdateProfileRequest(
                        fullName = fullName.trim(),
                        upiId = upiId?.trim()?.ifEmpty { null },
                        phoneNumber = phoneNumber?.trim()?.ifEmpty { null },
                    ),
                )
            }
                .onSuccess { res ->
                    sessionStore.updateUser(res.user)
                    _uiState.value = _uiState.value.copy(isProfileSaving = false)
                    showToast(res.message ?: "Profile saved!")
                    loadBootstrap()
                    onDone?.invoke()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isProfileSaving = false)
                    showToast(err.message ?: "Failed to save profile")
                }
        }
    }

    fun uploadAvatar(bytes: ByteArray, mimeType: String, fileName: String) {
        if (_uiState.value.isAvatarBusy) return
        _uiState.value = _uiState.value.copy(isAvatarBusy = true)
        viewModelScope.launch {
            runCatching { apiClient.uploadAvatar(bytes, mimeType, fileName) }
                .onSuccess { res ->
                    val currentUser = session.value?.user
                    if (currentUser != null) {
                        sessionStore.updateUser(currentUser.copy(avatarUrl = res.avatarUrl))
                    }
                    _uiState.value = _uiState.value.copy(isAvatarBusy = false)
                    showToast("Profile picture updated!")
                    loadBootstrap()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isAvatarBusy = false)
                    showToast(err.message ?: "Could not upload picture")
                }
        }
    }

    fun removeAvatar() {
        if (_uiState.value.isAvatarBusy) return
        _uiState.value = _uiState.value.copy(isAvatarBusy = true)
        viewModelScope.launch {
            runCatching { apiClient.removeAvatar() }
                .onSuccess {
                    val currentUser = session.value?.user
                    if (currentUser != null) {
                        sessionStore.updateUser(currentUser.copy(avatarUrl = null))
                    }
                    _uiState.value = _uiState.value.copy(isAvatarBusy = false)
                    showToast("Profile picture removed")
                    loadBootstrap()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isAvatarBusy = false)
                    showToast(err.message ?: "Could not remove picture")
                }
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
