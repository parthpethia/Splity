package app.splity.android.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class AuthenticatedUser(
    val id: String,
    val email: String? = null,
    val fullName: String? = null,
    val avatarUrl: String? = null,
    val upiId: String? = null,
    val phoneNumber: String? = null,
)

@Serializable
data class ParticipantProfileDto(
    val userId: String? = null,
    val fullName: String? = null,
    val email: String? = null,
    val avatarUrl: String? = null,
    val upiId: String? = null,
    val phoneNumber: String? = null,
)

@Serializable
data class AuthSession(
    val accessToken: String,
    val refreshToken: String,
    val expiresAtEpochSec: Long,
    val user: AuthenticatedUser,
)

@Serializable
data class ParticipantDto(
    val id: String,
    val name: String,
    val userId: String? = null,
    val email: String? = null,
    val groupId: String? = null,
)

@Serializable
data class GroupSummaryDto(
    val id: String,
    val name: String,
    val currency: String = "₹",
    val currencyCode: String? = "INR",
    val groupType: String = "other",
    val simplifyDebts: Boolean = true,
    val createdAt: String = "",
    val deleteAt: String? = null,
    val participantCount: Int = 0,
    val expenseCount: Int = 0,
    val participants: List<ParticipantDto> = emptyList(),
    val isStarred: Boolean = false,
    val isArchived: Boolean = false,
    val myParticipantId: String? = null,
    val myBalance: Long? = null,
)

@Serializable
data class CategoryDto(
    val id: Int,
    val grouping: String,
    val name: String,
)

@Serializable
data class ExpenseParticipantRefDto(
    val id: String = "",
    val name: String = "Member",
)

@Serializable
data class ExpensePayerDto(
    val participantId: String = "",
    val amount: Long = 0,
    val participant: ExpenseParticipantRefDto? = null,
)

@Serializable
data class ExpensePaidForDto(
    val participant: ExpenseParticipantRefDto,
    val shares: Long = 1,
)

@Serializable
data class ExpenseCountsDto(
    val documents: Int = 0,
    val comments: Int = 0,
)

@Serializable
data class ExpenseDto(
    val id: String,
    val title: String,
    val amount: Long,
    val expenseDate: String = "",
    val createdAt: String = "",
    val isReimbursement: Boolean = false,
    val splitMode: String = "EVENLY",
    val recurrenceRule: String? = "NONE",
    val notes: String? = null,
    val originalAmount: Long? = null,
    val originalCurrency: String? = null,
    val category: CategoryDto? = null,
    val paidBy: ExpenseParticipantRefDto = ExpenseParticipantRefDto(),
    val payers: List<ExpensePayerDto> = emptyList(),
    val paidFor: List<ExpensePaidForDto> = emptyList(),
    @SerialName("_count") val count: ExpenseCountsDto? = null,
)

@Serializable
data class ExpenseCommentDto(
    val id: String,
    val expenseId: String,
    val participantId: String? = null,
    val userId: String? = null,
    val authorName: String,
    val content: String,
    val createdAt: String = "",
)

@Serializable
data class ExpensePaidForDetailDto(
    val expenseId: String = "",
    val participantId: String,
    val shares: Long = 1,
)

@Serializable
data class ExpenseDetailDto(
    val id: String,
    val groupId: String,
    val title: String,
    val amount: Long,
    val categoryId: Int = 0,
    val expenseDate: String = "",
    val createdAt: String = "",
    val isReimbursement: Boolean = false,
    val splitMode: String = "EVENLY",
    val recurrenceRule: String? = "NONE",
    val notes: String? = null,
    val paidById: String = "",
    val paidBy: ParticipantDto = ParticipantDto(id = "", name = "Member"),
    val payers: List<ExpensePayerDto> = emptyList(),
    val paidFor: List<ExpensePaidForDetailDto> = emptyList(),
    val category: CategoryDto? = null,
    val comments: List<ExpenseCommentDto> = emptyList(),
)

@Serializable
data class BalanceEntryDto(
    val paid: Long = 0,
    val paidFor: Long = 0,
    val total: Long = 0,
)

@Serializable
data class ReimbursementDto(
    val from: String,
    val to: String,
    val amount: Long,
)

@Serializable
data class ActivityDto(
    val id: String,
    val groupId: String,
    val time: String = "",
    val activityType: String,
    val participantId: String? = null,
    val expenseId: String? = null,
    val data: String? = null,
    val groupName: String? = null,
    val isDirect: Boolean = false,
    val participantName: String? = null,
)

@Serializable
data class FriendBalanceDto(
    val currency: String = "₹",
    val currencyCode: String? = "INR",
    val amount: Long = 0,
)

@Serializable
data class FriendDto(
    val id: String,
    val userId: String,
    val friendUserId: String? = null,
    val name: String,
    val email: String? = null,
    val avatarUrl: String? = null,
    val upiId: String? = null,
    val directGroupId: String? = null,
    val createdAt: String = "",
    val balances: List<FriendBalanceDto> = emptyList(),
    val directBalances: List<FriendBalanceDto> = emptyList(),
)

@Serializable
data class SharedFriendExpenseDto(
    val id: String,
    val groupId: String,
    val groupName: String,
    val currency: String = "₹",
    val currencyCode: String? = "INR",
    val title: String,
    val amount: Long,
    val expenseDate: String = "",
    val isReimbursement: Boolean = false,
    val paidByName: String = "",
    val bilateralAmount: Long = 0,
)

@Serializable
data class SharedFriendGroupDto(
    val groupId: String,
    val groupName: String,
    val groupType: String = "other",
    val currency: String = "₹",
    val currencyCode: String? = "INR",
    val netBalance: Long = 0,
    val myParticipantId: String = "",
    val friendParticipantId: String = "",
    val expenses: List<SharedFriendExpenseDto> = emptyList(),
)

@Serializable
data class FriendDetailsPayloadDto(
    val friend: FriendDto,
    val directGroup: GroupRecordDto? = null,
    val directExpenses: List<ExpenseDto> = emptyList(),
    val directBalance: Long = 0,
    val totalBalances: List<FriendBalanceDto> = emptyList(),
    val sharedGroups: List<SharedFriendGroupDto> = emptyList(),
    val participantProfiles: Map<String, ParticipantProfileDto> = emptyMap(),
)

@Serializable
data class FriendDetailResponse(
    val details: FriendDetailsPayloadDto,
)

@Serializable
data class InviteResultDto(
    val sent: Boolean = false,
    val alreadyJoined: Boolean = false,
    val reason: String? = null,
    val error: String? = null,
    val signupUrl: String? = null,
)

@Serializable
data class InviteParticipantRequest(
    val participantId: String,
)

@Serializable
data class LargestExpenseDto(
    val title: String = "",
    val amount: Long = 0,
)

@Serializable
data class SpendingSummaryDto(
    val expenseCount: Int = 0,
    val totalSpending: Long = 0,
    val averageExpense: Long = 0,
    val largestExpense: LargestExpenseDto? = null,
    val firstDate: String? = null,
    val lastDate: String? = null,
)

@Serializable
data class CategorySpendDto(
    val categoryId: Int = 0,
    val grouping: String = "Uncategorized",
    val name: String = "General",
    val total: Long = 0,
)

@Serializable
data class ParticipantSpendDto(
    val participantId: String = "",
    val name: String = "Member",
    val paid: Long = 0,
    val paidCount: Int = 0,
    val share: Long = 0,
)

@Serializable
data class GroupStatsDto(
    val totalGroupSpending: Long = 0,
    val myPaid: Long = 0,
    val myShare: Long = 0,
    val summary: SpendingSummaryDto = SpendingSummaryDto(),
    val byCategory: List<CategorySpendDto> = emptyList(),
    val byParticipant: List<ParticipantSpendDto> = emptyList(),
)

@Serializable
data class GroupRecordDto(
    val id: String,
    val name: String,
    val information: String? = null,
    val currency: String = "₹",
    val currencyCode: String? = "INR",
    val groupType: String = "other",
    val simplifyDebts: Boolean = true,
    val isDirect: Boolean = false,
    val createdByUserId: String? = null,
    val createdAt: String = "",
    val deleteAt: String? = null,
    val participants: List<ParticipantDto> = emptyList(),
)

@Serializable
data class BootstrapResponse(
    val user: AuthenticatedUser,
    val groups: List<GroupSummaryDto> = emptyList(),
    val friends: List<FriendDto> = emptyList(),
    val categories: List<CategoryDto> = emptyList(),
    val activities: List<ActivityDto> = emptyList(),
)

@Serializable
data class GroupScreenResponse(
    val group: GroupRecordDto,
    val participantProfiles: Map<String, ParticipantProfileDto> = emptyMap(),
    val isAdmin: Boolean = false,
    val adminUserId: String? = null,
    val myParticipantId: String? = null,
    val expenses: List<ExpenseDto> = emptyList(),
    val totalExpenseCount: Int = 0,
    val hasMore: Boolean = false,
    val nextOffset: Int = 0,
    val balances: Map<String, BalanceEntryDto> = emptyMap(),
    val reimbursements: List<ReimbursementDto> = emptyList(),
    val simplifiedReimbursements: List<ReimbursementDto> = emptyList(),
    val pairwiseReimbursements: List<ReimbursementDto> = emptyList(),
    val activities: List<ActivityDto> = emptyList(),
    val categories: List<CategoryDto> = emptyList(),
    val stats: GroupStatsDto = GroupStatsDto(),
)

@Serializable
data class CreateGroupParticipantInput(
    val id: String? = null,
    val name: String,
    val email: String? = null,
    val userId: String? = null,
)

@Serializable
data class CreateGroupRequest(
    val name: String,
    val information: String? = null,
    val currency: String = "₹",
    val currencyCode: String? = "INR",
    val groupType: String = "other",
    val simplifyDebts: Boolean = true,
    val participants: List<CreateGroupParticipantInput>,
)

@Serializable
data class GroupCreateResponse(
    val group: GroupRecordDto,
)

@Serializable
data class PaidForShareInput(
    val participant: String,
    val shares: Long,
)

@Serializable
data class PayerAmountInput(
    val participant: String,
    val amount: Long,
)

@Serializable
data class ExpenseFormValuesPayload(
    val expenseDate: String,
    val title: String,
    val category: Int = 0,
    val amount: Long,
    val paidBy: String,
    val payers: List<PayerAmountInput>? = null,
    val paidFor: List<PaidForShareInput>,
    val splitMode: String = "EVENLY",
    val saveDefaultSplittingOptions: Boolean = false,
    val isReimbursement: Boolean = false,
    val notes: String? = null,
    val recurrenceRule: String = "NONE",
)

@Serializable
data class CreateExpenseRequest(
    val participantId: String? = null,
    val expenseFormValues: ExpenseFormValuesPayload,
)

@Serializable
data class ExpenseIdResponse(
    val expenseId: String,
)

@Serializable
data class PaginatedExpensesResponse(
    val expenses: List<ExpenseDto> = emptyList(),
    val totalExpenseCount: Int = 0,
    val hasMore: Boolean = false,
    val nextOffset: Int = 0,
)

@Serializable
data class ExpenseDetailResponse(
    val expense: ExpenseDetailDto,
)

@Serializable
data class AddFriendRequest(
    val name: String,
    val email: String? = null,
    val friendUserId: String? = null,
)

@Serializable
data class ContactMatchInput(
    val id: String,
    val name: String,
    val phones: List<String> = emptyList(),
    val emails: List<String> = emptyList(),
)

@Serializable
data class MatchContactsRequest(
    val contacts: List<ContactMatchInput>,
)

@Serializable
data class MatchedContactDto(
    val contactId: String,
    val splitsyUserId: String,
    val splitsyName: String? = null,
    val email: String? = null,
    val phoneNumber: String? = null,
    val avatarUrl: String? = null,
    val upiId: String? = null,
    val alreadyFriend: Boolean = false,
    val friendId: String? = null,
)

@Serializable
data class MatchContactsResponse(
    val matches: List<MatchedContactDto> = emptyList(),
)

@Serializable
data class AddFriendResponse(
    val friend: FriendDto,
    val inviteResult: InviteResultDto? = null,
)

@Serializable
data class SendInviteResponse(
    val inviteResult: InviteResultDto,
)

@Serializable
data class PatchGroupRequest(
    val isStarred: Boolean? = null,
    val isArchived: Boolean? = null,
    val simplifyDebts: Boolean? = null,
    val claimParticipantId: String? = null,
    val participantId: String? = null,
    val groupFormValues: CreateGroupRequest? = null,
)

@Serializable
data class CreateCommentRequest(
    val participantId: String? = null,
    val content: String,
)

@Serializable
data class CreateCommentResponse(
    val comment: ExpenseCommentDto,
)

@Serializable
data class ApiErrorResponse(
    val error: String? = null,
    val message: String? = null,
    @SerialName("error_description") val errorDescription: String? = null,
    val msg: String? = null,
)

@Serializable
data class MobileAuthRequest(
    val action: String,
    val identifier: String? = null,
    val email: String? = null,
    val fullName: String? = null,
    val phoneNumber: String? = null,
    val password: String? = null,
)

@Serializable
data class MobileAuthSessionDto(
    val accessToken: String,
    val refreshToken: String,
    val expiresAt: Long = 0,
    val user: AuthenticatedUser,
)

@Serializable
data class MobileAuthResponse(
    val session: MobileAuthSessionDto? = null,
    val message: String? = null,
    val error: String? = null,
)

@Serializable
data class UpdateProfileRequest(
    val fullName: String,
    val upiId: String? = null,
    val phoneNumber: String? = null,
)

@Serializable
data class UpdateProfileResponse(
    val message: String? = null,
    val user: AuthenticatedUser,
)

@Serializable
data class AvatarResponse(
    val avatarUrl: String? = null,
)
