package app.splity.android.ui.screens

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.util.Patterns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Contacts
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.MailOutline
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import app.splity.android.core.DeviceContact
import app.splity.android.core.formatMoney
import app.splity.android.data.model.FriendDto
import app.splity.android.data.model.MatchedContactDto
import app.splity.android.ui.components.AdaptiveCenteredBox
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.BalancePill
import app.splity.android.ui.components.EmptyStateCard
import app.splity.android.ui.components.SplitsyGradientButton
import app.splity.android.ui.components.SplitsySpectrumBar
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.TopStatusBarScrim
import app.splity.android.ui.components.rememberAdaptiveMetrics
import app.splity.android.ui.components.rememberSafeLazyPadding
import app.splity.android.ui.theme.LocalSplityColors

private data class ContactOnSplitsyItem(
    val contact: DeviceContact,
    val match: MatchedContactDto,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FriendsScreen(
    outerPadding: PaddingValues = PaddingValues(0.dp),
    friends: List<FriendDto>,
    deviceContacts: List<DeviceContact> = emptyList(),
    matchedContacts: List<MatchedContactDto> = emptyList(),
    isSyncingContacts: Boolean = false,
    contactsSyncedOnce: Boolean = false,
    contactsError: String? = null,
    busyContactIds: Set<String> = emptySet(),
    isRefreshing: Boolean,
    isAddingFriend: Boolean = false,
    busyFriendIds: Set<String> = emptySet(),
    showAddSheet: Boolean,
    onDismissAddSheet: () -> Unit,
    onOpenAddSheet: () -> Unit,
    onRefresh: () -> Unit,
    onSyncContacts: (context: Context, force: Boolean) -> Unit = { _, _ -> },
    onAddFriend: (name: String, email: String?, onDone: () -> Unit) -> Unit,
    onAddFromContact: (
        contactId: String,
        name: String,
        email: String?,
        friendUserId: String?,
        onDone: () -> Unit,
    ) -> Unit = { _, _, _, _, _ -> },
    onSendInvite: (friendId: String) -> Unit,
    onRemoveFriend: (friendId: String) -> Unit,
    onOpenFriend: (friendId: String) -> Unit,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val adaptive = rememberAdaptiveMetrics()
    val pullState = rememberPullToRefreshState()
    var search by remember { mutableStateOf("") }
    var showAllInviteContacts by remember { mutableStateOf(false) }
    var inviteContactTarget by remember { mutableStateOf<DeviceContact?>(null) }
    var permissionDeniedOnce by remember { mutableStateOf(false) }

    var hasContactsPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CONTACTS) ==
                PackageManager.PERMISSION_GRANTED,
        )
    }

    DisposableEffect(lifecycleOwner, context) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                hasContactsPermission = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.READ_CONTACTS,
                ) == PackageManager.PERMISSION_GRANTED
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val contactsPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) { granted ->
        hasContactsPermission = granted
        if (granted) {
            permissionDeniedOnce = false
            onSyncContacts(context, true)
        } else {
            permissionDeniedOnce = true
        }
    }

    LaunchedEffect(hasContactsPermission) {
        if (hasContactsPermission && !contactsSyncedOnce && !isSyncingContacts) {
            onSyncContacts(context, false)
        }
    }

    val friendUserIds = remember(friends) {
        friends.mapNotNull { it.friendUserId }.toSet()
    }
    val friendEmails = remember(friends) {
        friends.mapNotNull { it.email?.trim()?.lowercase() }.toSet()
    }

    val filteredFriends = remember(friends, search) {
        val q = search.trim()
        if (q.isBlank()) friends
        else friends.filter {
            it.name.contains(q, ignoreCase = true) ||
                (it.email?.contains(q, ignoreCase = true) == true)
        }
    }

    val contactById = remember(deviceContacts) {
        deviceContacts.associateBy { it.id }
    }
    val matchedByContactId = remember(matchedContacts) {
        matchedContacts.associateBy { it.contactId }
    }

    val contactsOnSplitsy = remember(matchedContacts, contactById, friendUserIds, friendEmails, search) {
        val q = search.trim()
        matchedContacts
            .mapNotNull { match ->
                if (match.alreadyFriend || match.splitsyUserId in friendUserIds) return@mapNotNull null
                val emailLower = match.email?.trim()?.lowercase()
                if (emailLower != null && emailLower in friendEmails) return@mapNotNull null
                val contact = contactById[match.contactId] ?: return@mapNotNull null
                ContactOnSplitsyItem(contact = contact, match = match)
            }
            .distinctBy { it.match.splitsyUserId }
            .filter { item ->
                if (q.isBlank()) true
                else {
                    item.contact.name.contains(q, ignoreCase = true) ||
                        (item.match.splitsyName?.contains(q, ignoreCase = true) == true) ||
                        item.contact.displayPhones.any { it.contains(q, ignoreCase = true) } ||
                        item.contact.normalizedPhones.any { it.contains(q, ignoreCase = true) } ||
                        item.contact.emails.any { it.contains(q, ignoreCase = true) }
                }
            }
    }

    val inviteContacts = remember(deviceContacts, matchedByContactId, friendEmails, search) {
        val q = search.trim()
        deviceContacts
            .filter { contact ->
                if (contact.id in matchedByContactId) return@filter false
                if (contact.emails.any { it.lowercase() in friendEmails }) return@filter false
                if (q.isBlank()) true
                else {
                    contact.name.contains(q, ignoreCase = true) ||
                        contact.displayPhones.any { it.contains(q, ignoreCase = true) } ||
                        contact.normalizedPhones.any { it.contains(q, ignoreCase = true) } ||
                        contact.emails.any { it.contains(q, ignoreCase = true) }
                }
            }
    }

    val displayedInviteContacts = remember(inviteContacts, search, showAllInviteContacts) {
        when {
            search.isNotBlank() -> inviteContacts.take(60)
            showAllInviteContacts -> inviteContacts.take(100)
            else -> inviteContacts.take(6)
        }
    }

    val lazyPadding = rememberSafeLazyPadding(
        outerPadding = outerPadding,
        horizontal = adaptive.screenHorizontalPadding,
        extraTop = 10.dp,
        extraBottom = 96.dp,
    )

    Box(modifier = Modifier.fillMaxSize()) {
        PullToRefreshBox(
            isRefreshing = isRefreshing,
            onRefresh = {
                onRefresh()
                if (hasContactsPermission) {
                    onSyncContacts(context, true)
                }
            },
            state = pullState,
            indicator = {
                PullToRefreshDefaults.Indicator(
                    state = pullState,
                    isRefreshing = isRefreshing,
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(top = outerPadding.calculateTopPadding()),
                )
            },
            modifier = Modifier.fillMaxSize(),
        ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = lazyPadding,
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("Friends", style = MaterialTheme.typography.headlineMedium)
                                    Text(
                                        text = "${friends.size} friend${if (friends.size == 1) "" else "s"} across all groups",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                Spacer(modifier = Modifier.size(8.dp))
                                Button(
                                    onClick = onOpenAddSheet,
                                    shape = RoundedCornerShape(14.dp),
                                ) {
                                    Icon(Icons.Rounded.PersonAdd, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(modifier = Modifier.size(6.dp))
                                    Text("Add", maxLines = 1, softWrap = false)
                                }
                            }
                            SplitsySpectrumBar()
                        }
                    }
                }

                if (friends.isNotEmpty() || hasContactsPermission) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            OutlinedTextField(
                                value = search,
                                onValueChange = { search = it },
                                placeholder = {
                                    Text(
                                        if (hasContactsPermission) {
                                            "Search friends or phone contacts..."
                                        } else {
                                            "Search friends by name or email..."
                                        },
                                    )
                                },
                                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                                trailingIcon = {
                                    if (search.isNotEmpty()) {
                                        IconButton(onClick = { search = "" }) {
                                            Icon(Icons.Rounded.Close, contentDescription = "Clear search")
                                        }
                                    }
                                },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(16.dp),
                            )
                        }
                    }
                }

                if (!hasContactsPermission) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            ContactsPermissionCard(
                                permissionDeniedOnce = permissionDeniedOnce,
                                onAllowContacts = {
                                    contactsPermissionLauncher.launch(Manifest.permission.READ_CONTACTS)
                                },
                                onOpenSettings = {
                                    val intent = Intent(
                                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                                        Uri.fromParts("package", context.packageName, null),
                                    )
                                    context.startActivity(intent)
                                },
                            )
                        }
                    }
                } else if (isSyncingContacts && !contactsSyncedOnce) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            SplityCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(20.dp),
                                        strokeWidth = 2.dp,
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Checking your contacts on Splitsy…",
                                            style = MaterialTheme.typography.titleSmall,
                                            fontWeight = FontWeight.SemiBold,
                                        )
                                        Text(
                                            text = "Finding friends you can add in one tap.",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }
                            }
                        }
                    }
                } else if (contactsError != null) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            SplityCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Text(
                                        text = contactsError,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.error,
                                        modifier = Modifier.weight(1f),
                                    )
                                    TextButton(onClick = { onSyncContacts(context, true) }) {
                                        Text("Retry")
                                    }
                                }
                            }
                        }
                    }
                }

                if (hasContactsPermission && contactsOnSplitsy.isNotEmpty()) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 4.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Text(
                                        text = "Contacts on Splitsy",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                    )
                                    Surface(
                                        shape = RoundedCornerShape(999.dp),
                                        color = LocalSplityColors.current.positiveContainer,
                                    ) {
                                        Text(
                                            text = "${contactsOnSplitsy.size}",
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                            color = LocalSplityColors.current.positive,
                                        )
                                    }
                                }
                                IconButton(
                                    onClick = { onSyncContacts(context, true) },
                                    enabled = !isSyncingContacts,
                                ) {
                                    if (isSyncingContacts) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(16.dp),
                                            strokeWidth = 2.dp,
                                        )
                                    } else {
                                        Icon(
                                            imageVector = Icons.Rounded.Refresh,
                                            contentDescription = "Refresh contacts",
                                            modifier = Modifier.size(18.dp),
                                        )
                                    }
                                }
                            }
                        }
                    }

                    items(contactsOnSplitsy, key = { "match:${it.contact.id}:${it.match.splitsyUserId}" }) { item ->
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            val resolvedName = item.contact.name
                                .takeIf { it.trim().length >= 2 }
                                ?: item.match.splitsyName?.takeIf { it.trim().length >= 2 }
                                ?: "Splitsy Friend"
                            ContactOnSplitsyCard(
                                item = item,
                                isBusy = item.contact.id in busyContactIds,
                                onAdd = {
                                    onAddFromContact(
                                        item.contact.id,
                                        resolvedName.take(50),
                                        item.match.email ?: item.contact.primaryEmail,
                                        item.match.splitsyUserId,
                                    ) {}
                                },
                            )
                        }
                    }
                }

                if (friends.isNotEmpty() || contactsOnSplitsy.isNotEmpty() || inviteContacts.isNotEmpty()) {
                    if (filteredFriends.isNotEmpty()) {
                        item {
                            AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                                Text(
                                    text = if (contactsOnSplitsy.isNotEmpty() || inviteContacts.isNotEmpty()) {
                                        "Your Friends (${filteredFriends.size})"
                                    } else {
                                        "All Friends (${filteredFriends.size})"
                                    },
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(top = 4.dp),
                                )
                            }
                        }
                    }
                }

                if (filteredFriends.isEmpty() && contactsOnSplitsy.isEmpty() && inviteContacts.isEmpty()) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            EmptyStateCard(
                                icon = Icons.Rounded.People,
                                title = if (friends.isEmpty()) "No friends added yet" else "No matching friends",
                                subtitle = "Add friends by name & email, or sync your contacts to see who is already on Splitsy.",
                                actionLabel = if (friends.isEmpty()) "Add a friend" else null,
                                onAction = if (friends.isEmpty()) onOpenAddSheet else null,
                            )
                        }
                    }
                } else if (adaptive.isTwoColumnGrid && filteredFriends.isNotEmpty()) {
                    val rows = filteredFriends.chunked(2)
                    items(rows, key = { row -> row.joinToString("-") { it.id } }) { rowFriends ->
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                rowFriends.forEach { friend ->
                                    Box(modifier = Modifier.weight(1f)) {
                                        FriendCardItem(
                                            friend = friend,
                                            isBusy = friend.id in busyFriendIds,
                                            onOpenFriend = onOpenFriend,
                                            onSendInvite = onSendInvite,
                                            onRemoveFriend = onRemoveFriend,
                                            context = context,
                                        )
                                    }
                                }
                                if (rowFriends.size == 1) {
                                    Spacer(modifier = Modifier.weight(1f))
                                }
                            }
                        }
                    }
                } else {
                    items(filteredFriends, key = { it.id }) { friend ->
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            FriendCardItem(
                                friend = friend,
                                isBusy = friend.id in busyFriendIds,
                                onOpenFriend = onOpenFriend,
                                onSendInvite = onSendInvite,
                                onRemoveFriend = onRemoveFriend,
                                context = context,
                            )
                        }
                    }
                }

                if (hasContactsPermission && inviteContacts.isNotEmpty()) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "Invite Contacts (${inviteContacts.size})",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                    )
                                    Text(
                                        text = "Tap Invite and enter their email to send a Splitsy invite.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                if (search.isBlank() && inviteContacts.size > 6) {
                                    TextButton(onClick = { showAllInviteContacts = !showAllInviteContacts }) {
                                        Text(if (showAllInviteContacts) "Show fewer" else "See all")
                                    }
                                }
                            }
                        }
                    }

                    items(displayedInviteContacts, key = { "invite:${it.id}" }) { contact ->
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            InviteContactRowCard(
                                contact = contact,
                                isBusy = contact.id in busyContactIds,
                                onInviteClick = { inviteContactTarget = contact },
                            )
                        }
                    }

                    if (inviteContacts.size > displayedInviteContacts.size) {
                        item {
                            AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                                OutlinedButton(
                                    onClick = { showAllInviteContacts = true },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(14.dp),
                                ) {
                                    Text(
                                        text = if (search.isBlank() && !showAllInviteContacts) {
                                            "Show more contacts (${inviteContacts.size - displayedInviteContacts.size} more)"
                                        } else {
                                            "Showing ${displayedInviteContacts.size} of ${inviteContacts.size} — search above to filter"
                                        },
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        TopStatusBarScrim()
    }

    if (showAddSheet) {
        AddFriendBottomSheet(
            isSaving = isAddingFriend,
            onDismiss = onDismissAddSheet,
            onSave = { name, email ->
                onAddFriend(name, email) {
                    onDismissAddSheet()
                }
            },
        )
    }

    inviteContactTarget?.let { target ->
        InviteContactBottomSheet(
            contact = target,
            isSending = target.id in busyContactIds,
            onDismiss = { if (target.id !in busyContactIds) inviteContactTarget = null },
            onSendInvite = { resolvedName, email ->
                onAddFromContact(target.id, resolvedName, email, null) {
                    inviteContactTarget = null
                }
            },
        )
    }
}

@Composable
private fun ContactsPermissionCard(
    permissionDeniedOnce: Boolean,
    onAllowContacts: () -> Unit,
    onOpenSettings: () -> Unit,
) {
    SplityCard {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.primaryContainer),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Contacts,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onPrimaryContainer,
                    )
                }
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "Find friends from your Contacts",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        text = "See which contacts are already on Splitsy to add them in one tap, or search and invite anyone by email.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            if (permissionDeniedOnce) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedButton(
                        onClick = onAllowContacts,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Text("Try again", maxLines = 1)
                    }
                    Button(
                        onClick = onOpenSettings,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                    ) {
                        Text("Open Settings", maxLines = 1)
                    }
                }
            } else {
                SplitsyGradientButton(
                    text = "Allow Contacts Access",
                    icon = Icons.Rounded.Contacts,
                    onClick = onAllowContacts,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}

@Composable
private fun ContactOnSplitsyCard(
    item: ContactOnSplitsyItem,
    isBusy: Boolean,
    onAdd: () -> Unit,
) {
    val semantic = LocalSplityColors.current
    val contact = item.contact
    val match = item.match
    val subtitleParts = buildList {
        val splitsyName = match.splitsyName?.trim()
        if (!splitsyName.isNullOrEmpty() && !splitsyName.equals(contact.name.trim(), ignoreCase = true)) {
            add("Splitsy: $splitsyName")
        }
        val phone = contact.primaryPhone ?: match.phoneNumber
        if (!phone.isNullOrBlank()) add(phone)
    }

    SplityCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            AvatarBadge(
                name = contact.name,
                size = 44.dp,
                avatarUrl = match.avatarUrl,
            )
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Text(
                        text = contact.name,
                        style = MaterialTheme.typography.titleMedium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false),
                    )
                    Surface(
                        shape = RoundedCornerShape(999.dp),
                        color = semantic.positiveContainer,
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CheckCircle,
                                contentDescription = null,
                                tint = semantic.positive,
                                modifier = Modifier.size(11.dp),
                            )
                            Text(
                                text = "On Splitsy",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = semantic.positive,
                                maxLines = 1,
                            )
                        }
                    }
                }
                if (subtitleParts.isNotEmpty()) {
                    Text(
                        text = subtitleParts.joinToString(" · "),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            Button(
                onClick = onAdd,
                enabled = !isBusy,
                shape = RoundedCornerShape(12.dp),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
            ) {
                if (isBusy) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        strokeWidth = 2.dp,
                        color = MaterialTheme.colorScheme.onPrimary,
                    )
                } else {
                    Icon(Icons.Rounded.PersonAdd, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Add", maxLines = 1, softWrap = false)
                }
            }
        }
    }
}

@Composable
private fun InviteContactRowCard(
    contact: DeviceContact,
    isBusy: Boolean,
    onInviteClick: () -> Unit,
) {
    val detailText = listOfNotNull(contact.primaryPhone, contact.primaryEmail)
        .joinToString(" · ")
        .ifEmpty { "Phone contact" }

    SplityCard(contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            AvatarBadge(name = contact.name, size = 40.dp)
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = contact.name,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = detailText,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            OutlinedButton(
                onClick = onInviteClick,
                enabled = !isBusy,
                shape = RoundedCornerShape(12.dp),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
            ) {
                if (isBusy) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(14.dp),
                        strokeWidth = 2.dp,
                    )
                } else {
                    Icon(Icons.Rounded.MailOutline, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(modifier = Modifier.width(5.dp))
                    Text("Invite", maxLines = 1, softWrap = false)
                }
            }
        }
    }
}

@Composable
private fun FriendCardItem(
    friend: FriendDto,
    isBusy: Boolean,
    onOpenFriend: (String) -> Unit,
    onSendInvite: (String) -> Unit,
    onRemoveFriend: (String) -> Unit,
    context: Context,
) {
    FriendCard(
        friend = friend,
        isBusy = isBusy,
        onOpen = { onOpenFriend(friend.id) },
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

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun FriendCard(
    friend: FriendDto,
    isBusy: Boolean,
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
                            modifier = Modifier.weight(1f, fill = false),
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
                                    maxLines = 1,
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
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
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
                        modifier = Modifier.widthIn(max = 156.dp),
                    )
                }
            }

            if (nonZeroBalances.size > 1) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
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
                        Text(
                            text = "Split / View",
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                        )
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
                        Text("Remind", maxLines = 1, softWrap = false)
                    }
                } else if (!friend.email.isNullOrBlank() && friend.friendUserId == null) {
                    OutlinedButton(
                        onClick = onInvite,
                        enabled = !isBusy,
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        Icon(Icons.Rounded.MailOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.size(4.dp))
                        Text(if (isBusy) "Sending..." else "Invite", maxLines = 1, softWrap = false)
                    }
                }
                IconButton(onClick = onRemove, enabled = !isBusy) {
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
private fun InviteContactBottomSheet(
    contact: DeviceContact,
    isSending: Boolean,
    onDismiss: () -> Unit,
    onSendInvite: (name: String, email: String) -> Unit,
) {
    var name by remember(contact.id) { mutableStateOf(contact.name.take(50)) }
    var email by remember(contact.id) { mutableStateOf(contact.primaryEmail.orEmpty()) }
    val trimmedName = name.trim()
    val trimmedEmail = email.trim()
    val emailValid = Patterns.EMAIL_ADDRESS.matcher(trimmedEmail).matches()
    val canSubmit = !isSending && trimmedName.length in 2..50 && emailValid

    ModalBottomSheet(onDismissRequest = { if (!isSending) onDismiss() }) {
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
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                AvatarBadge(name = trimmedName.ifEmpty { contact.name }, size = 44.dp)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Invite ${contact.name}",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    contact.primaryPhone?.let { phone ->
                        Text(
                            text = phone,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }

            Surface(
                shape = RoundedCornerShape(14.dp),
                color = MaterialTheme.colorScheme.surfaceContainerLow,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            ) {
                Text(
                    text = "Enter their email address below so Splitsy can send a personal invite addressed to ${trimmedName.ifEmpty { contact.name }} and link your shared expenses automatically when they join.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(12.dp),
                )
            }

            OutlinedTextField(
                value = name,
                onValueChange = { if (it.length <= 50) name = it },
                label = { Text("Name on invite *") },
                leadingIcon = { Icon(Icons.Rounded.Person, contentDescription = null) },
                isError = trimmedName.isNotEmpty() && trimmedName.length < 2,
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
            )

            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email address *") },
                placeholder = { Text("friend@example.com") },
                leadingIcon = { Icon(Icons.Rounded.Email, contentDescription = null) },
                isError = trimmedEmail.isNotEmpty() && !emailValid,
                supportingText = {
                    if (trimmedEmail.isNotEmpty() && !emailValid) {
                        Text("Please enter a valid email address.")
                    }
                },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
                keyboardOptions = KeyboardOptions(
                    keyboardType = KeyboardType.Email,
                    imeAction = ImeAction.Done,
                ),
            )

            SplitsyGradientButton(
                text = if (isSending) "Sending invite..." else "Send Invite Email",
                icon = Icons.Rounded.Send,
                onClick = {
                    if (canSubmit) {
                        onSendInvite(trimmedName, trimmedEmail)
                    }
                },
                enabled = canSubmit,
                isLoading = isSending,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(modifier = Modifier.height(4.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddFriendBottomSheet(
    isSaving: Boolean = false,
    onDismiss: () -> Unit,
    onSave: (name: String, email: String?) -> Unit,
) {
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }

    ModalBottomSheet(onDismissRequest = { if (!isSaving) onDismiss() }) {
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
                onClick = {
                    if (!isSaving) {
                        onSave(name.trim(), email.trim().ifEmpty { null })
                    }
                },
                enabled = !isSaving && name.trim().length >= 2,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp),
                shape = RoundedCornerShape(14.dp),
            ) {
                if (isSaving) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(18.dp),
                        strokeWidth = 2.dp,
                        color = MaterialTheme.colorScheme.onPrimary,
                    )
                    Spacer(modifier = Modifier.size(8.dp))
                    Text("Adding...")
                } else {
                    Text("Add Friend")
                }
            }
            Spacer(modifier = Modifier.height(4.dp))
        }
    }
}
