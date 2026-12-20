package app.splity.android.ui.screens

import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.MailOutline
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.splity.android.core.formatMoney
import app.splity.android.data.model.FriendDto
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.BalancePill
import app.splity.android.ui.components.EmptyStateCard
import app.splity.android.ui.components.SplitsySpectrumBar
import app.splity.android.ui.components.SplityCard

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FriendsScreen(
    friends: List<FriendDto>,
    isRefreshing: Boolean,
    showAddSheet: Boolean,
    onDismissAddSheet: () -> Unit,
    onOpenAddSheet: () -> Unit,
    onRefresh: () -> Unit,
    onAddFriend: (name: String, email: String?) -> Unit,
    onSendInvite: (friendId: String) -> Unit,
    onRemoveFriend: (friendId: String) -> Unit,
    onOpenFriend: (friendId: String) -> Unit,
) {
    val context = LocalContext.current
    var search by remember { mutableStateOf("") }

    val filtered = remember(friends, search) {
        if (search.isBlank()) friends
        else friends.filter {
            it.name.contains(search, ignoreCase = true) ||
                (it.email?.contains(search, ignoreCase = true) == true)
        }
    }

    PullToRefreshBox(
        isRefreshing = isRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("Friends", style = MaterialTheme.typography.headlineMedium)
                            Text(
                                text = "${friends.size} friend${if (friends.size == 1) "" else "s"} across all groups",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Button(
                            onClick = onOpenAddSheet,
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Icon(Icons.Rounded.PersonAdd, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.size(6.dp))
                            Text("Add")
                        }
                    }
                    SplitsySpectrumBar()
                }
            }

            if (friends.isNotEmpty()) {
                item {
                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it },
                        placeholder = { Text("Search friends by name or email...") },
                        leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                    )
                }
            }

            if (filtered.isEmpty()) {
                item {
                    EmptyStateCard(
                        icon = Icons.Rounded.People,
                        title = if (friends.isEmpty()) "No friends added yet" else "No matching friends",
                        subtitle = "Add friends by name & email to split 1-on-1 bills, send invites, and track balances across groups.",
                        actionLabel = if (friends.isEmpty()) "Add a friend" else null,
                        onAction = if (friends.isEmpty()) onOpenAddSheet else null,
                    )
                }
            } else {
                items(filtered, key = { it.id }) { friend ->
                    FriendCard(
                        friend = friend,
                        onOpen = {
                            onOpenFriend(friend.id)
                        },
                        onInvite = { onSendInvite(friend.id) },
                        onRemind = { amountText ->
                            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(
                                    Intent.EXTRA_TEXT,
                                    "Hi ${friend.name}, friendly reminder from Splitsy: your current balance with me is $amountText. Open Splitsy to settle up!",
                                )
                            }
                            context.startActivity(Intent.createChooser(shareIntent, "Send reminder"))
                        },
                        onRemove = { onRemoveFriend(friend.id) },
                    )
                }
            }
        }
    }

    if (showAddSheet) {
        AddFriendBottomSheet(
            onDismiss = onDismissAddSheet,
            onSave = { name, email ->
                onAddFriend(name, email)
                onDismissAddSheet()
            },
        )
    }
}

@Composable
private fun FriendCard(
    friend: FriendDto,
    onOpen: () -> Unit,
    onInvite: () -> Unit,
    onRemind: (String) -> Unit,
    onRemove: () -> Unit,
) {
    val nonZeroBalances = friend.balances.filter { it.amount != 0L }
    val primaryBalance = nonZeroBalances.firstOrNull()

    SplityCard(onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                AvatarBadge(
                    name = friend.name,
                    size = 44.dp,
                    avatarUrl = friend.avatarUrl,
                )
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = friend.name,
                            style = MaterialTheme.typography.titleMedium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (friend.friendUserId != null) {
                            Icon(
                                imageVector = Icons.Rounded.CheckCircle,
                                contentDescription = "On Splitsy",
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                        if (!friend.upiId.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = MaterialTheme.colorScheme.primaryContainer,
                            ) {
                                Text(
                                    text = "UPI",
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                                )
                            }
                        }
                    }
                    if (!friend.email.isNullOrBlank()) {
                        Text(
                            text = friend.email,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    } else {
                        Text(
                            text = if (friend.friendUserId != null) "Linked on Splitsy" else "No email added",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }

                if (primaryBalance == null) {
                    BalancePill(text = "Settled up", isPositive = null)
                } else {
                    val isPositive = primaryBalance.amount > 0L
                    val formatted = formatMoney(
                        kotlin.math.abs(primaryBalance.amount),
                        primaryBalance.currency,
                        primaryBalance.currencyCode,
                    )
                    BalancePill(
                        text = if (isPositive) "Owes you $formatted" else "You owe $formatted",
                        isPositive = isPositive,
                    )
                }
            }

            if (nonZeroBalances.size > 1) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    nonZeroBalances.drop(1).forEach { b ->
                        val f = formatMoney(kotlin.math.abs(b.amount), b.currency, b.currencyCode)
                        BalancePill(
                            text = if (b.amount > 0) "+$f" else "-$f",
                            isPositive = b.amount > 0,
                        )
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (friend.directGroupId != null) {
                    OutlinedButton(
                        onClick = onOpen,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    ) {
                        Icon(Icons.Rounded.ReceiptLong, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.size(6.dp))
                        Text("Split / View", maxLines = 1)
                    }
                }
                if (primaryBalance != null && primaryBalance.amount > 0L) {
                    val formatted = formatMoney(primaryBalance.amount, primaryBalance.currency, primaryBalance.currencyCode)
                    OutlinedButton(
                        onClick = { onRemind(formatted) },
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        Icon(Icons.Rounded.NotificationsActive, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.size(4.dp))
                        Text("Remind")
                    }
                } else if (!friend.email.isNullOrBlank() && friend.friendUserId == null) {
                    OutlinedButton(
                        onClick = onInvite,
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        Icon(Icons.Rounded.MailOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.size(4.dp))
                        Text("Invite")
                    }
                }
                IconButton(onClick = onRemove) {
                    Icon(
                        imageVector = Icons.Rounded.DeleteOutline,
                        contentDescription = "Remove friend",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddFriendBottomSheet(
    onDismiss: () -> Unit,
    onSave: (name: String, email: String?) -> Unit,
) {
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text(
                text = "Add Friend",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = "If they already use Splitsy, they'll be linked automatically. Otherwise we can email them an invite.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            OutlinedTextField(
                value = name,
                onValueChange = { name = it },
                label = { Text("Friend's name") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
            )
            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email (optional, for invite)") },
                leadingIcon = { Icon(Icons.Rounded.Email, contentDescription = null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
            )
            Button(
                onClick = { onSave(name.trim(), email.trim().ifEmpty { null }) },
                enabled = name.trim().length >= 2,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp),
                shape = RoundedCornerShape(14.dp),
            ) {
                Text("Add Friend")
            }
            Spacer(modifier = Modifier.height(8.dp))
        }
    }
}
