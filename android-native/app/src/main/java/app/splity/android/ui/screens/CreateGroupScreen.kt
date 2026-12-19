package app.splity.android.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.splity.android.data.model.AuthenticatedUser
import app.splity.android.data.model.CreateGroupParticipantInput
import app.splity.android.data.model.FriendDto
import app.splity.android.data.model.GroupRecordDto
import app.splity.android.ui.components.SplityCard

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
    isSaving: Boolean = false,
    onBack: () -> Unit,
    onSubmit: (
        name: String,
        groupType: String,
        currency: String,
        currencyCode: String,
        simplifyDebts: Boolean,
        participants: List<CreateGroupParticipantInput>,
    ) -> Unit,
) {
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
        topBar = {
            TopAppBar(
                title = { Text(if (existingGroup == null) "New Group" else "Edit Group") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                    }
                },
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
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
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        GROUP_TYPE_OPTIONS.forEach { (key, label) ->
                            FilterChip(
                                selected = groupType == key,
                                onClick = { groupType = key },
                                label = { Text(label) },
                            )
                        }
                    }

                    Text("Currency", style = MaterialTheme.typography.labelLarge)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        CURRENCY_PRESETS.forEach { preset ->
                            FilterChip(
                                selected = currencyCode == preset.code,
                                onClick = {
                                    currencyCode = preset.code
                                    currencySymbol = preset.symbol
                                },
                                label = { Text(preset.label) },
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
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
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
                                    label = { Text(if (alreadyAdded) "✓ ${f.name}" else "+ ${f.name}") },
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
                Text(if (existingGroup == null) "Create Group" else "Save Changes")
            }

            Spacer(modifier = Modifier.height(24.dp))
        }
    }
}
