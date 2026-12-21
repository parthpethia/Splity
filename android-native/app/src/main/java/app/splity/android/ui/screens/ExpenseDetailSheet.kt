package app.splity.android.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.splity.android.core.formatIsoDateFull
import app.splity.android.core.formatMoney
import app.splity.android.core.formatTimestampRelative
import app.splity.android.data.model.ExpenseDetailDto
import app.splity.android.data.model.ParticipantDto
import app.splity.android.data.model.ParticipantProfileDto
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.ExpenseSheetLoadingView
import app.splity.android.ui.components.TnumText

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExpenseDetailBottomSheet(
    expense: ExpenseDetailDto?,
    isLoading: Boolean,
    isBusy: Boolean = false,
    isSubmittingComment: Boolean = false,
    currency: String,
    currencyCode: String?,
    participants: List<ParticipantDto>,
    participantProfiles: Map<String, ParticipantProfileDto> = emptyMap(),
    avatarByUserId: Map<String, String> = emptyMap(),
    currentUserId: String?,
    isGroupAdmin: Boolean = false,
    myParticipantId: String? = null,
    onDismiss: () -> Unit,
    onEdit: (ExpenseDetailDto) -> Unit,
    onDelete: (String) -> Unit,
    onAddComment: (String) -> Unit,
    onDeleteComment: (String) -> Unit,
) {
    var commentText by remember { mutableStateOf("") }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        if (isLoading || expense == null) {
            ExpenseSheetLoadingView()
            return@ModalBottomSheet
        }

        val nameById = remember(participants) { participants.associate { it.id to it.name } }
        val userIdByParticipantId = remember(participants) {
            participants.mapNotNull { p -> p.userId?.let { p.id to it } }.toMap()
        }
        fun avatarForParticipant(participantId: String): String? =
            participantProfiles[participantId]?.avatarUrl
                ?: userIdByParticipantId[participantId]?.let { avatarByUserId[it] }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .imePadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.Top,
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = expense.title,
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = "${formatIsoDateFull(expense.expenseDate)} · ${expense.category?.name ?: "Expense"}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                TnumText(
                    text = formatMoney(expense.amount, currency, currencyCode),
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.ExtraBold),
                    color = MaterialTheme.colorScheme.primary,
                )
            }

            val canModifySettlement = !expense.isReimbursement || isGroupAdmin || (
                myParticipantId != null && (
                    expense.paidById == myParticipantId ||
                        expense.paidFor.any { it.participantId == myParticipantId } ||
                        expense.payers.any { it.participantId == myParticipantId }
                    )
                )
            if (canModifySettlement) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedButton(
                        onClick = { if (!isBusy) onEdit(expense) },
                        enabled = !isBusy,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.size(6.dp))
                        Text("Edit", maxLines = 1, softWrap = false)
                    }
                    OutlinedButton(
                        onClick = { if (!isBusy) onDelete(expense.id) },
                        enabled = !isBusy,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        if (isBusy) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(15.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.error,
                            )
                            Spacer(modifier = Modifier.size(6.dp))
                            Text("Deleting...", color = MaterialTheme.colorScheme.error, maxLines = 1, softWrap = false)
                        } else {
                            Icon(
                                Icons.Rounded.DeleteOutline,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                                tint = MaterialTheme.colorScheme.error,
                            )
                            Spacer(modifier = Modifier.size(6.dp))
                            Text("Delete", color = MaterialTheme.colorScheme.error, maxLines = 1, softWrap = false)
                        }
                    }
                }
            } else {
                Text(
                    text = "Only the involved members or the group admin can edit or delete this settlement.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            HorizontalDivider()

            Text("Paid by ${expense.paidBy.name}", style = MaterialTheme.typography.titleMedium)

            if (!expense.notes.isNullOrBlank()) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = MaterialTheme.colorScheme.surfaceContainer,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text = expense.notes,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(12.dp),
                    )
                }
            }

            Text(
                text = "Split (${expense.splitMode.lowercase().replace("_", " ")})",
                style = MaterialTheme.typography.titleMedium,
            )

            val totalShares = expense.paidFor.sumOf { it.shares }.coerceAtLeast(1L)
            expense.paidFor.forEach { row ->
                val personName = nameById[row.participantId] ?: "Member"
                val shareAmount = when (expense.splitMode) {
                    "BY_AMOUNT" -> row.shares
                    "EVENLY" -> expense.amount / expense.paidFor.size.coerceAtLeast(1)
                    else -> (expense.amount * row.shares) / totalShares
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        AvatarBadge(
                            name = personName,
                            size = 30.dp,
                            avatarUrl = avatarForParticipant(row.participantId),
                        )
                        Text(
                            text = personName,
                            style = MaterialTheme.typography.bodyMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    TnumText(
                        text = formatMoney(shareAmount, currency, currencyCode),
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                    )
                }
            }

            HorizontalDivider()

            Text("Comments (${expense.comments.size})", style = MaterialTheme.typography.titleMedium)
            if (expense.comments.isEmpty()) {
                Text(
                    text = "No comments yet. Leave a note for your group.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            } else {
                expense.comments.forEach { comment ->
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surfaceContainer,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        val commentAvatar = comment.participantId?.let { avatarForParticipant(it) }
                            ?: comment.userId?.let { avatarByUserId[it] }
                        Row(
                            modifier = Modifier.padding(10.dp),
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            AvatarBadge(
                                name = comment.authorName,
                                size = 28.dp,
                                avatarUrl = commentAvatar,
                            )
                            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    text = "${comment.authorName} · ${formatTimestampRelative(comment.createdAt)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                Text(comment.content, style = MaterialTheme.typography.bodyMedium)
                            }
                            if (comment.userId != null && comment.userId == currentUserId) {
                                IconButton(
                                    onClick = { if (!isSubmittingComment) onDeleteComment(comment.id) },
                                    enabled = !isSubmittingComment,
                                    modifier = Modifier.size(28.dp),
                                ) {
                                    Icon(
                                        Icons.Rounded.DeleteOutline,
                                        contentDescription = "Delete comment",
                                        modifier = Modifier.size(16.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedTextField(
                    value = commentText,
                    onValueChange = { commentText = it },
                    placeholder = { Text("Add a comment...") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(14.dp),
                )
                IconButton(
                    onClick = {
                        if (!isSubmittingComment && commentText.isNotBlank()) {
                            onAddComment(commentText)
                            commentText = ""
                        }
                    },
                    enabled = !isSubmittingComment && commentText.isNotBlank(),
                ) {
                    Icon(
                        Icons.AutoMirrored.Rounded.Send,
                        contentDescription = "Send comment",
                        tint = MaterialTheme.colorScheme.primary,
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))
        }
    }
}
