package app.splity.android.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.dp
import app.splity.android.data.model.AuthenticatedUser
import app.splity.android.data.model.CreateGroupParticipantInput
import app.splity.android.data.model.FriendDto
import app.splity.android.data.model.GroupRecordDto
import app.splity.android.ui.components.AdaptiveCenteredBox
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.horizontalFadingEdge
import app.splity.android.ui.components.rememberAdaptiveMetrics

private data class CurrencyPreset(val code: String, val symbol: String, val label: String)

private val CURRENCY_PRESETS = listOf(
    CurrencyPreset("INR", "₹", "₹ INR"),
    CurrencyPreset("USD", "$", "$ USD"),
    CurrencyPreset("EUR", "€", "€ EUR"),
    CurrencyPreset("GBP", "£", "£ GBP"),
    CurrencyPreset("AED", "د.إ", "AED"),
    CurrencyPreset("SGD", "$", "S$ SGD"),
    CurrencyPreset("JPY", "¥", "¥ JPY"),
)

private val GROUP_TYPE_OPTIONS = listOf(
    "trip" to "Trip",
    "home" to "Home",
    "couple" to "Couple",
    "friends" to "Friends",
    "other" to "Other",
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CreateOrEditGroupScreen(
    existingGroup: GroupRecordDto? = null,
    currentUser: AuthenticatedUser?,
    friends: List<FriendDto>,
    avatarByUserId: Map<String, String> = emptyMap(),
    isSaving: Boolean = false,
    onBack: () -> Unit,
    onDeleteGroup: (() -> Unit)? = null,
    onSubmit: (
        name: String,
        groupType: String,
        currency: String,
        currencyCode: String,
        simplifyDebts: Boolean,
        participants: List<CreateGroupParticipantInput>,
    ) -> Unit,
) {
    val adaptive = rememberAdaptiveMetrics()
    val layoutDirection = LocalLayoutDirection.current
    var showDeleteDialog by remember { mutableStateOf(false) }

    var name by remember(existingGroup) { mutableStateOf(existingGroup?.name ?: "") }
    var groupType by remember(existingGroup) { mutableStateOf(existingGroup?.groupType ?: "trip") }
    var currencyCode by remember(existingGroup) { mutableStateOf(existingGroup?.currencyCode ?: "INR") }
    var currencySymbol by remember(existingGroup) { mutableStateOf(existingGroup?.currency ?: "₹") }
    var simplifyDebts by remember(existingGroup) { mutableStateOf(existingGroup?.simplifyDebts ?: true) }

    val participants = remember(existingGroup, currentUser) {
        mutableStateListOf<CreateGroupParticipantInput>().apply {
            if (existingGroup != null) {
                addAll(
                    existingGroup.participants.map {
                        CreateGroupParticipantInput(
                            id = it.id,
                            name = it.name,
                            email = it.email,
                            userId = it.userId,
                        )
                    },
                )
            } else {
                val myName = currentUser?.fullName?.takeIf { it.isNotBlank() }
                    ?: currentUser?.email?.substringBefore("@")
                    ?: "Me"
                add(
                    CreateGroupParticipantInput(
                        name = myName,
                        email = currentUser?.email,
                        userId = currentUser?.id,
                    ),
                )
            }
        }
    }

    var newMemberName by remember { mutableStateOf("") }
    var newMemberEmail by remember { mutableStateOf("") }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets.safeDrawing,
        topBar = {
            TopAppBar(
                windowInsets = WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal),
                title = { Text(if (existingGroup == null) "New Group" else "Edit Group") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                    }
                },
            )
        },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(top = padding.calculateTopPadding())
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(
                    start = padding.calculateStartPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                    end = padding.calculateEndPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                    top = 12.dp,
                    bottom = padding.calculateBottomPadding() + 28.dp,
                ),
        ) {
            AdaptiveCenteredBox(maxWidth = adaptive.maxFormWidth) {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            OutlinedTextField(
                                value = name,
                                onValueChange = { name = it },
                                label = { Text("Group name (e.g. Goa Trip, Flat 402)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                            )

                            Text("Group type", style = MaterialTheme.typography.labelLarge)
                            val typeScroll = rememberScrollState()
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalFadingEdge(typeScroll)
                                    .horizontalScroll(typeScroll),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                GROUP_TYPE_OPTIONS.forEach { (key, label) ->
                                    FilterChip(
                                        selected = groupType == key,
                                        onClick = { groupType = key },
                                        label = { Text(label, maxLines = 1, softWrap = false) },
                                    )
                                }
                            }

                            Text("Currency", style = MaterialTheme.typography.labelLarge)
                            val currencyScroll = rememberScrollState()
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalFadingEdge(currencyScroll)
                                    .horizontalScroll(currencyScroll),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                CURRENCY_PRESETS.forEach { preset ->
                                    FilterChip(
                                        selected = currencyCode == preset.code,
                                        onClick = {
                                            currencyCode = preset.code
                                            currencySymbol = preset.symbol
                                        },
                                        label = { Text(preset.label, maxLines = 1, softWrap = false) },
                                    )
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("Simplify group debts", style = MaterialTheme.typography.titleMedium)
                                    Text(
                                        text = "Minimize the number of payments needed to settle up.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                Switch(checked = simplifyDebts, onCheckedChange = { simplifyDebts = it })
                            }
                        }
                    }

                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text("Members (${participants.size})", style = MaterialTheme.typography.titleMedium)

                            if (friends.isNotEmpty()) {
                                Text(
                                    text = "Quick add from friends:",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                val friendChipScroll = rememberScrollState()
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .horizontalFadingEdge(friendChipScroll)
                                        .horizontalScroll(friendChipScroll),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    friends.forEach { f ->
                                        val alreadyAdded = participants.any {
                                            it.name.equals(f.name, ignoreCase = true) ||
                                                (!f.email.isNullOrBlank() && it.email.equals(f.email, ignoreCase = true))
                                        }
                                        FilterChip(
                                            selected = alreadyAdded,
                                            onClick = {
                                                if (!alreadyAdded) {
                                                    participants.add(
                                                        CreateGroupParticipantInput(
                                                            name = f.name,
                                                            email = f.email,
                                                            userId = f.friendUserId,
                                                        ),
                                                    )
                                                }
                                            },
                                            leadingIcon = {
                                                AvatarBadge(
                                                    name = f.name,
                                                    size = 20.dp,
                                                    avatarUrl = f.avatarUrl,
                                                )
                                            },
                                            label = { Text(if (alreadyAdded) "✓ ${f.name}" else "+ ${f.name}", maxLines = 1, softWrap = false) },
                                        )
                                    }
                                }
                            }

                            participants.forEachIndexed { index, member ->
                                val isAdminMember = existingGroup != null &&
                                    member.userId != null &&
                                    member.userId == existingGroup.createdByUserId
                                val isLinkedMember = !member.userId.isNullOrBlank()

                                Column(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        AvatarBadge(
                                            name = member.name.ifBlank { "Member" },
                                            size = 32.dp,
                                            avatarUrl = member.userId?.let { avatarByUserId[it] },
                                        )
                                        OutlinedTextField(
                                            value = member.name,
                                            onValueChange = { updated ->
                                                participants[index] = member.copy(name = updated)
                                            },
                                            label = {
                                                Text(
                                                    when {
                                                        isAdminMember -> "Member ${index + 1} (Admin)"
                                                        isLinkedMember -> "Member ${index + 1} (On Splitsy)"
                                                        !member.email.isNullOrBlank() -> "Member ${index + 1} (Invite)"
                                                        else -> "Member ${index + 1}"
                                                    },
                                                )
                                            },
                                            singleLine = true,
                                            modifier = Modifier.weight(1f),
                                            shape = RoundedCornerShape(12.dp),
                                        )
                                        if (participants.size > 1 && !isAdminMember) {
                                            IconButton(onClick = { participants.removeAt(index) }) {
                                                Icon(Icons.Rounded.Close, contentDescription = "Remove")
                                            }
                                        } else if (isAdminMember) {
                                            Icon(
                                                imageVector = Icons.Rounded.Shield,
                                                contentDescription = "Group Admin",
                                                tint = MaterialTheme.colorScheme.primary,
                                                modifier = Modifier.padding(end = 8.dp),
                                            )
                                        }
                                    }
                                    OutlinedTextField(
                                        value = member.email.orEmpty(),
                                        onValueChange = { updated ->
                                            participants[index] = member.copy(email = updated.ifBlank { null })
                                        },
                                        enabled = !isLinkedMember,
                                        placeholder = { Text("Email (optional — auto-links or sends invite)") },
                                        leadingIcon = {
                                            Icon(
                                                Icons.Rounded.Email,
                                                contentDescription = null,
                                                modifier = Modifier.size(18.dp),
                                            )
                                        },
                                        singleLine = true,
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(12.dp),
                                    )
                                }
                            }

                            Column(
                                modifier = Modifier.fillMaxWidth(),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                OutlinedTextField(
                                    value = newMemberName,
                                    onValueChange = { newMemberName = it },
                                    placeholder = { Text("Add member name") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(12.dp),
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    OutlinedTextField(
                                        value = newMemberEmail,
                                        onValueChange = { newMemberEmail = it },
                                        placeholder = { Text("Email (optional, for invite)") },
                                        singleLine = true,
                                        modifier = Modifier.weight(1f),
                                        shape = RoundedCornerShape(12.dp),
                                    )
                                    Button(
                                        onClick = {
                                            val trimmed = newMemberName.trim()
                                            if (trimmed.length >= 2 && participants.none { it.name.equals(trimmed, ignoreCase = true) }) {
                                                participants.add(
                                                    CreateGroupParticipantInput(
                                                        name = trimmed,
                                                        email = newMemberEmail.trim().ifEmpty { null },
                                                    ),
                                                )
                                                newMemberName = ""
                                                newMemberEmail = ""
                                            }
                                        },
                                        enabled = newMemberName.trim().length >= 2,
                                        shape = RoundedCornerShape(12.dp),
                                    ) {
                                        Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                                    }
                                }
                            }
                        }
                    }

                    val validMembers = participants.filter { it.name.trim().length >= 2 }
                    val uniqueNames = validMembers.map { it.name.trim() }.distinct().size == validMembers.size

                    Button(
                        onClick = {
                            if (isSaving) return@Button
                            onSubmit(
                                name.trim(),
                                groupType,
                                currencySymbol,
                                currencyCode,
                                simplifyDebts,
                                validMembers.map { it.copy(name = it.name.trim()) },
                            )
                        },
                        enabled = !isSaving && name.trim().length >= 2 && validMembers.isNotEmpty() && uniqueNames,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp),
                        shape = RoundedCornerShape(16.dp),
                    ) {
                        if (isSaving) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.onPrimary,
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(if (existingGroup == null) "Creating group..." else "Saving changes...")
                        } else {
                            Text(if (existingGroup == null) "Create Group" else "Save Changes")
                        }
                    }

                    if (existingGroup != null && onDeleteGroup != null) {
                        OutlinedButton(
                            onClick = { showDeleteDialog = true },
                            enabled = !isSaving,
                            colors = ButtonDefaults.outlinedButtonColors(
                                contentColor = MaterialTheme.colorScheme.error,
                            ),
                            border = androidx.compose.foundation.BorderStroke(
                                1.dp,
                                MaterialTheme.colorScheme.error.copy(alpha = 0.45f),
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp),
                            shape = RoundedCornerShape(16.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.DeleteOutline,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Delete Group")
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                }
            }
        }
    }

    if (showDeleteDialog && existingGroup != null && onDeleteGroup != null) {
        AlertDialog(
            onDismissRequest = { if (!isSaving) showDeleteDialog = false },
            title = { Text("Delete \"${existingGroup.name}\"?") },
            text = {
                Text(
                    "This permanently deletes the group, all its expenses, balances, and comments for every member. This cannot be undone.",
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (!isSaving) {
                            onDeleteGroup()
                        }
                    },
                    enabled = !isSaving,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.error,
                        contentColor = MaterialTheme.colorScheme.onError,
                    ),
                ) {
                    if (isSaving) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(16.dp),
                            strokeWidth = 2.dp,
                            color = MaterialTheme.colorScheme.onError,
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Deleting...")
                    } else {
                        Text("Delete Group")
                    }
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { showDeleteDialog = false },
                    enabled = !isSaving,
                ) {
                    Text("Cancel")
                }
            },
        )
    }
}
