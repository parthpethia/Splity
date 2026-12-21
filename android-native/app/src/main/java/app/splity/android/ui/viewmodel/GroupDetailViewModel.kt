package app.splity.android.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import app.splity.android.core.todayIsoDate
import app.splity.android.data.model.CreateCommentRequest
import app.splity.android.data.model.CreateExpenseRequest
import app.splity.android.data.model.CreateGroupParticipantInput
import app.splity.android.data.model.CreateGroupRequest
import app.splity.android.data.model.ExpenseDetailDto
import app.splity.android.data.model.ExpenseFormValuesPayload
import app.splity.android.data.model.GroupScreenResponse
import app.splity.android.data.model.PaidForShareInput
import app.splity.android.data.model.PatchGroupRequest
import app.splity.android.data.remote.SplityApiClient
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class GroupDetailUiState(
    val isLoading: Boolean = true,
    val isRefreshing: Boolean = false,
    val isLoadingMoreExpenses: Boolean = false,
    val isSaving: Boolean = false,
    val isSubmittingComment: Boolean = false,
    val invitingParticipantIds: Set<String> = emptySet(),
    val error: String? = null,
    val data: GroupScreenResponse? = null,
    val selectedExpense: ExpenseDetailDto? = null,
    val isLoadingExpense: Boolean = false,
)

class GroupDetailViewModel(
    private val apiClient: SplityApiClient,
) : ViewModel() {

    private val _uiState = MutableStateFlow(GroupDetailUiState())
    val uiState: StateFlow<GroupDetailUiState> = _uiState.asStateFlow()

    @Volatile
    private var activeGroupId: String? = null

    fun load(groupId: String, refresh: Boolean = false) {
        activeGroupId = groupId
        val isDifferentGroup = _uiState.value.data?.group?.id != groupId
        viewModelScope.launch {
            val cached = if (!refresh && isDifferentGroup) {
                apiClient.getCachedGroupDetail(groupId)
            } else {
                null
            }
            if (activeGroupId != groupId) return@launch

            if (cached != null) {
                _uiState.value = _uiState.value.copy(
                    isLoading = false,
                    isRefreshing = false,
                    data = cached,
                    error = null,
                )
            } else {
                _uiState.value = _uiState.value.copy(
                    isLoading = !refresh && isDifferentGroup,
                    isRefreshing = refresh,
                    data = if (isDifferentGroup) null else _uiState.value.data,
                    error = null,
                )
            }

            runCatching { apiClient.getGroupDetail(groupId) }
                .onSuccess { res ->
                    if (activeGroupId == groupId) {
                        _uiState.value = _uiState.value.copy(
                            isLoading = false,
                            isRefreshing = false,
                            data = res,
                            error = null,
                        )
                    }
                }
                .onFailure { err ->
                    if (activeGroupId == groupId) {
                        _uiState.value = _uiState.value.copy(
                            isLoading = false,
                            isRefreshing = false,
                            error = if (_uiState.value.data == null) {
                                err.message ?: "Failed to load group."
                            } else {
                                null
                            },
                        )
                    }
                }
        }
    }

    fun loadMoreExpenses(groupId: String) {
        val current = _uiState.value.data ?: return
        if (!current.hasMore || _uiState.value.isLoadingMoreExpenses) return

        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isLoadingMoreExpenses = true)
            val offset = if (current.nextOffset > 0) current.nextOffset else current.expenses.size
            runCatching { apiClient.getGroupExpensesPage(groupId, offset = offset, limit = 40) }
                .onSuccess { page ->
                    val existingIds = current.expenses.map { it.id }.toSet()
                    val merged = current.expenses + page.expenses.filter { it.id !in existingIds }
                    _uiState.value = _uiState.value.copy(
                        isLoadingMoreExpenses = false,
                        data = current.copy(
                            expenses = merged,
                            totalExpenseCount = page.totalExpenseCount,
                            hasMore = page.hasMore,
                            nextOffset = page.nextOffset,
                        ),
                    )
                }
                .onFailure {
                    _uiState.value = _uiState.value.copy(isLoadingMoreExpenses = false)
                }
        }
    }

    fun claimParticipant(groupId: String, participantId: String?, onMessage: (String) -> Unit) {
        if (_uiState.value.isSaving) return
        _uiState.value = _uiState.value.copy(isSaving = true)
        viewModelScope.launch {
            runCatching {
                apiClient.patchGroup(groupId, PatchGroupRequest(claimParticipantId = participantId))
            }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    load(groupId, refresh = true)
                    onMessage("Updated your participant link")
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    onMessage(err.message ?: "Could not update participant")
                }
        }
    }

    fun toggleSimplifyDebts(groupId: String, simplify: Boolean, onMessage: (String) -> Unit) {
        if (_uiState.value.isSaving) return
        _uiState.value = _uiState.value.copy(isSaving = true)
        viewModelScope.launch {
            runCatching {
                apiClient.patchGroup(
                    groupId,
                    PatchGroupRequest(
                        simplifyDebts = simplify,
                        participantId = _uiState.value.data?.myParticipantId,
                    ),
                )
            }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    load(groupId, refresh = true)
                    onMessage(if (simplify) "Simplify debts enabled" else "Simplify debts disabled")
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    onMessage(err.message ?: "Update failed")
                }
        }
    }

    fun inviteParticipant(groupId: String, participantId: String, onMessage: (String) -> Unit) {
        if (participantId in _uiState.value.invitingParticipantIds) return
        _uiState.value = _uiState.value.copy(
            invitingParticipantIds = _uiState.value.invitingParticipantIds + participantId,
        )
        viewModelScope.launch {
            runCatching {
                apiClient.inviteGroupParticipant(groupId, participantId)
            }
                .onSuccess { res ->
                    _uiState.value = _uiState.value.copy(
                        invitingParticipantIds = _uiState.value.invitingParticipantIds - participantId,
                    )
                    val r = res.inviteResult
                    val msg = when {
                        r.alreadyJoined -> r.reason ?: "Already on Splitsy — linked!"
                        r.sent -> "Invite email sent!"
                        else -> r.reason ?: "Share the group link directly to invite them."
                    }
                    load(groupId, refresh = true)
                    onMessage(msg)
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(
                        invitingParticipantIds = _uiState.value.invitingParticipantIds - participantId,
                    )
                    onMessage(err.message ?: "Could not send invite")
                }
        }
    }

    fun updateGroup(
        groupId: String,
        name: String,
        groupType: String,
        currency: String,
        currencyCode: String,
        simplifyDebts: Boolean,
        participants: List<CreateGroupParticipantInput>,
        onSuccess: () -> Unit,
        onError: (String) -> Unit,
    ) {
        if (_uiState.value.isSaving) return
        _uiState.value = _uiState.value.copy(isSaving = true)
        viewModelScope.launch {
            runCatching {
                apiClient.patchGroup(
                    groupId,
                    PatchGroupRequest(
                        participantId = _uiState.value.data?.myParticipantId,
                        groupFormValues = CreateGroupRequest(
                            name = name.trim(),
                            currency = currency,
                            currencyCode = currencyCode,
                            groupType = groupType,
                            simplifyDebts = simplifyDebts,
                            participants = participants,
                        ),
                    ),
                )
            }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    load(groupId, refresh = true)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    onError(err.message ?: "Could not update group")
                }
        }
    }

    fun deleteGroup(
        groupId: String,
        onDeleted: () -> Unit,
        onError: (String) -> Unit,
    ) {
        if (_uiState.value.isSaving) return
        _uiState.value = _uiState.value.copy(isSaving = true)
        viewModelScope.launch {
            runCatching { apiClient.deleteGroup(groupId) }
                .onSuccess {
                    activeGroupId = null
                    _uiState.value = _uiState.value.copy(
                        isSaving = false,
                        data = null,
                        selectedExpense = null,
                    )
                    onDeleted()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    onError(err.message ?: "Could not delete group")
                }
        }
    }

    fun recordSettlement(
        groupId: String,
        fromId: String,
        toId: String,
        amountMinor: Long,
        note: String?,
        onDone: (String) -> Unit,
    ) {
        if (_uiState.value.isSaving) return
        _uiState.value = _uiState.value.copy(isSaving = true)
        viewModelScope.launch {
            runCatching {
                apiClient.createExpense(
                    groupId,
                    CreateExpenseRequest(
                        participantId = _uiState.value.data?.myParticipantId,
                        expenseFormValues = ExpenseFormValuesPayload(
                            expenseDate = todayIsoDate(),
                            title = "Settlement payment",
                            category = 1,
                            amount = amountMinor,
                            paidBy = fromId,
                            paidFor = listOf(PaidForShareInput(participant = toId, shares = 1L)),
                            splitMode = "EVENLY",
                            saveDefaultSplittingOptions = false,
                            isReimbursement = true,
                            notes = note?.trim()?.ifEmpty { null },
                            recurrenceRule = "NONE",
                        ),
                    ),
                )
            }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    load(groupId, refresh = true)
                    onDone("Settlement recorded")
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    onDone(err.message ?: "Could not record payment")
                }
        }
    }

    fun saveExpense(
        groupId: String,
        expenseId: String?,
        payload: ExpenseFormValuesPayload,
        onSuccess: () -> Unit,
        onError: (String) -> Unit,
    ) {
        if (_uiState.value.isSaving) return
        _uiState.value = _uiState.value.copy(isSaving = true)
        viewModelScope.launch {
            val request = CreateExpenseRequest(
                participantId = _uiState.value.data?.myParticipantId,
                expenseFormValues = payload,
            )
            runCatching {
                if (expenseId == null) {
                    apiClient.createExpense(groupId, request)
                } else {
                    apiClient.updateExpense(groupId, expenseId, request)
                }
            }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    load(groupId, refresh = true)
                    onSuccess()
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    onError(err.message ?: "Could not save expense")
                }
        }
    }

    fun deleteExpense(groupId: String, expenseId: String, onDone: (String) -> Unit) {
        if (_uiState.value.isSaving) return
        _uiState.value = _uiState.value.copy(isSaving = true)
        viewModelScope.launch {
            runCatching {
                apiClient.deleteExpense(groupId, expenseId, _uiState.value.data?.myParticipantId)
            }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(isSaving = false, selectedExpense = null)
                    load(groupId, refresh = true)
                    onDone("Expense deleted")
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isSaving = false)
                    onDone(err.message ?: "Delete failed")
                }
        }
    }

    fun loadExpenseDetail(groupId: String, expenseId: String) {
        val cached = apiClient.getCachedExpenseDetail(groupId, expenseId)?.expense
        viewModelScope.launch {
            if (cached != null) {
                _uiState.value = _uiState.value.copy(
                    isLoadingExpense = false,
                    selectedExpense = cached,
                )
            } else {
                _uiState.value = _uiState.value.copy(
                    isLoadingExpense = true,
                    selectedExpense = null,
                )
            }
            runCatching { apiClient.getExpenseDetail(groupId, expenseId) }
                .onSuccess { res ->
                    _uiState.value = _uiState.value.copy(
                        isLoadingExpense = false,
                        selectedExpense = res.expense,
                    )
                }
                .onFailure {
                    _uiState.value = _uiState.value.copy(isLoadingExpense = false)
                }
        }
    }

    fun clearSelectedExpense() {
        _uiState.value = _uiState.value.copy(selectedExpense = null)
    }

    fun addComment(groupId: String, expenseId: String, content: String, onError: (String) -> Unit) {
        if (_uiState.value.isSubmittingComment) return
        _uiState.value = _uiState.value.copy(isSubmittingComment = true)
        viewModelScope.launch {
            runCatching {
                apiClient.addComment(
                    groupId,
                    expenseId,
                    CreateCommentRequest(
                        participantId = _uiState.value.data?.myParticipantId,
                        content = content.trim(),
                    ),
                )
            }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(isSubmittingComment = false)
                    loadExpenseDetail(groupId, expenseId)
                    load(groupId, refresh = true)
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isSubmittingComment = false)
                    onError(err.message ?: "Failed to post comment")
                }
        }
    }

    fun deleteComment(groupId: String, expenseId: String, commentId: String, onError: (String) -> Unit) {
        if (_uiState.value.isSubmittingComment) return
        _uiState.value = _uiState.value.copy(isSubmittingComment = true)
        viewModelScope.launch {
            runCatching { apiClient.deleteComment(groupId, expenseId, commentId) }
                .onSuccess {
                    _uiState.value = _uiState.value.copy(isSubmittingComment = false)
                    loadExpenseDetail(groupId, expenseId)
                    load(groupId, refresh = true)
                }
                .onFailure { err ->
                    _uiState.value = _uiState.value.copy(isSubmittingComment = false)
                    onError(err.message ?: "Could not delete comment")
                }
        }
    }

    class Factory(private val apiClient: SplityApiClient) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return GroupDetailViewModel(apiClient) as T
        }
    }
}
