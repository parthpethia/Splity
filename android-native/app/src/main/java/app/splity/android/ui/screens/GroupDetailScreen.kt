package app.splity.android.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CurrencyRupee
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Handyman
import androidx.compose.material.icons.rounded.MailOutline
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.splity.android.BuildConfig
import app.splity.android.core.formatIsoDateShort
import app.splity.android.core.formatMoney
import app.splity.android.core.isValidUpiId
import app.splity.android.core.majorStringToMinor
import app.splity.android.core.minorToMajorString
import app.splity.android.core.normalizeUpiId
import app.splity.android.data.model.ExpenseDto
import app.splity.android.data.model.GroupScreenResponse
import app.splity.android.data.model.ParticipantDto
import app.splity.android.data.model.ReimbursementDto
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.BalancePill
import app.splity.android.ui.components.EmptyStateCard
import app.splity.android.ui.components.LoadingScreen
import app.splity.android.ui.components.SplitsyGradientButton
import app.splity.android.ui.components.SplitsySpectrumBar
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.TnumText
import app.splity.android.ui.components.UpiPaymentQrCard
import app.splity.android.ui.components.categoryIcon
import app.splity.android.ui.theme.LocalSplityColors
import java.util.Locale

private enum class ExpenseFilter(val label: String) {
    ALL("All"),
    EXPENSES("Expenses"),
    SETTLEMENTS("Settlements"),
    RECURRING("Recurring"),
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GroupDetailScreen(
    data: GroupScreenResponse?,
    isLoading: Boolean,
    isRefreshing: Boolean,
    isLoadingMoreExpenses: Boolean = false,
    error: String?,
    savedUpiMap: Map<String, String>,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onLoadMoreExpenses: () -> Unit = {},
    onAddExpense: () -> Unit,
    onOpenExpense: (String) -> Unit,
    onClaimParticipant: (String?) -> Unit,
    onToggleSimplifyDebts: (Boolean) -> Unit,
    onInviteParticipant: (String) -> Unit,
    onEditGroup: () -> Unit,
    onRecordSettlement: (fromId: String, toId: String, amountMinor: Long, note: String?) -> Unit,
    onSaveUpiId: (recipientKey: String, upiId: String) -> Unit,
    onToast: (String) -> Unit,
) {
    val context = LocalContext.current
    var selectedTab by remember { mutableIntStateOf(0) }
    var search by remember { mutableStateOf("") }
    var expenseFilter by remember { mutableStateOf(ExpenseFilter.ALL) }
    var showSettingsSheet by remember { mutableStateOf(false) }
    var settleTarget by remember { mutableStateOf<ReimbursementDto?>(null) }
    var showCustomSettle by remember { mutableStateOf(false) }

    val group = data?.group

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = group?.name ?: "Group",
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (group != null) {
                            Text(
                                text = "${group.participants.size} members · ${group.currencyCode ?: group.currency}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    if (group != null) {
                        IconButton(
                            onClick = {
                                val url = "${BuildConfig.PROD_API_BASE_URL}/groups/${group.id}"
                                val share = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(
                                        Intent.EXTRA_TEXT,
                                        "Join \"${group.name}\" on Splitsy to track and split expenses together: $url",
                                    )
                                }
                                context.startActivity(Intent.createChooser(share, "Share group link"))
                            },
                        ) {
                            Icon(Icons.Rounded.Share, contentDescription = "Share group")
                        }
                        IconButton(onClick = { showSettingsSheet = true }) {
                            Icon(Icons.Rounded.Settings, contentDescription = "Group settings")
                        }
                    }
                },
            )
        },
        floatingActionButton = {
            if (group != null) {
                ExtendedFloatingActionButton(
                    onClick = onAddExpense,
                    icon = { Icon(Icons.Rounded.Add, contentDescription = null) },
                    text = { Text("Add expense") },
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary,
                )
            }
        },
    ) { padding ->
        if (isLoading && data == null) {
            Box(modifier = Modifier.padding(padding)) {
                LoadingScreen("Loading group...")
            }
            return@Scaffold
        }

        if (data == null || group == null) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(20.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(error ?: "Group unavailable", color = MaterialTheme.colorScheme.error)
                Spacer(modifier = Modifier.height(12.dp))
                Button(onClick = onRefresh) { Text("Retry") }
            }
            return@Scaffold
        }

        val participants = group.participants
        val nameById = remember(participants) { participants.associate { it.id to it.name } }
        val myParticipantId = data.myParticipantId
        val myBalance = myParticipantId?.let { data.balances[it]?.total ?: 0L }

        val filteredExpenses = remember(data.expenses, search, expenseFilter) {
            data.expenses.filter { exp ->
                val matchesSearch = search.isBlank() ||
                    exp.title.contains(search, ignoreCase = true) ||
                    (exp.notes?.contains(search, ignoreCase = true) == true)
                val matchesType = when (expenseFilter) {
                    ExpenseFilter.ALL -> true
                    ExpenseFilter.EXPENSES -> !exp.isReimbursement
                    ExpenseFilter.SETTLEMENTS -> exp.isReimbursement
                    ExpenseFilter.RECURRING -> !exp.recurrenceRule.isNullOrBlank() && exp.recurrenceRule != "NONE"
                }
                matchesSearch && matchesType
            }
        }

        PullToRefreshBox(
            isRefreshing = isRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 104.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // Claim participant banner if unlinked
                val unclaimedParticipants = participants.filter { it.userId == null }
                if (myParticipantId == null && unclaimedParticipants.isNotEmpty()) {
                    item {
                        SplityCard {
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Text(
                                    text = "Who are you in ${group.name}?",
                                    style = MaterialTheme.typography.titleMedium,
                                )
                                Text(
                                    text = "Tap your name so Splitsy highlights your balances and shares.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .horizontalScroll(rememberScrollState()),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    unclaimedParticipants.forEach { p ->
                                        FilterChip(
                                            selected = false,
                                            onClick = { onClaimParticipant(p.id) },
                                            label = { Text(p.name) },
                                        )
                                    }
                                }
                            }
                        }
                    }
                } else if (myBalance != null) {
                    item {
                        SplityCard(contentPadding = PaddingValues(14.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column {
                                    Text(
                                        text = "Your net balance",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                    val label = when {
                                        myBalance > 0L -> "You are owed ${formatMoney(myBalance, group.currency, group.currencyCode)}"
                                        myBalance < 0L -> "You owe ${formatMoney(-myBalance, group.currency, group.currencyCode)}"
                                        else -> "All settled up"
                                    }
                                    Text(label, style = MaterialTheme.typography.titleMedium)
                                }
                                OutlinedButton(
                                    onClick = {
                                        val mine = data.reimbursements.firstOrNull {
                                            myParticipantId != null &&
                                                (it.from == myParticipantId || it.to == myParticipantId)
                                        } ?: if (data.isAdmin) data.reimbursements.firstOrNull() else null
                                        if (mine != null) {
                                            settleTarget = mine
                                        } else {
                                            showCustomSettle = true
                                        }
                                    },
                                    shape = RoundedCornerShape(12.dp),
                                ) {
                                    Text("Settle up")
                                }
                            }
                        }
                    }
                }

                // Segmented Tabs
                item {
                    val tabs = listOf("Expenses", "Balances", "Stats", "Activity")
                    SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                        tabs.forEachIndexed { idx, label ->
                            SegmentedButton(
                                selected = selectedTab == idx,
                                onClick = { selectedTab = idx },
                                shape = SegmentedButtonDefaults.itemShape(idx, tabs.size),
                                icon = {},
                            ) {
                                Text(label, maxLines = 1)
                            }
                        }
                    }
                }

                when (selectedTab) {
                    0 -> {
                        item {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    value = search,
                                    onValueChange = { search = it },
                                    placeholder = { Text("Search expenses...") },
                                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(14.dp),
                                )
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .horizontalScroll(rememberScrollState()),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    ExpenseFilter.entries.forEach { f ->
                                        FilterChip(
                                            selected = expenseFilter == f,
                                            onClick = { expenseFilter = f },
                                            label = { Text(f.label) },
                                        )
                                    }
                                }
                            }
                        }

                        if (filteredExpenses.isEmpty()) {
                            item {
                                EmptyStateCard(
                                    icon = Icons.Rounded.ReceiptLong,
                                    title = "No expenses yet",
                                    subtitle = "Tap + Add expense below to split your first bill in ${group.name}.",
                                    actionLabel = "Add expense",
                                    onAction = onAddExpense,
                                )
                            }
                        } else {
                            items(filteredExpenses, key = { it.id }) { exp ->
                                ExpenseRowCard(
                                    expense = exp,
                                    currency = group.currency,
                                    currencyCode = group.currencyCode,
                                    myParticipantId = myParticipantId,
                                    onClick = { onOpenExpense(exp.id) },
                                )
                            }
                            if (data.hasMore && search.isBlank() && expenseFilter == ExpenseFilter.ALL) {
                                item {
                                    OutlinedButton(
                                        onClick = onLoadMoreExpenses,
                                        enabled = !isLoadingMoreExpenses,
                                        modifier = Modifier.fillMaxWidth(),
                                        shape = RoundedCornerShape(14.dp),
                                    ) {
                                        Text(
                                            if (isLoadingMoreExpenses) {
                                                "Loading older expenses..."
                                            } else {
                                                "Load older expenses (${data.expenses.size} of ${data.totalExpenseCount})"
                                            },
                                        )
                                    }
                                }
                            }
                        }
                    }

                    1 -> {
                        // Suggested Reimbursements
                        item {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text("Suggested settlements", style = MaterialTheme.typography.titleMedium)
                                if (data.isAdmin || myParticipantId != null) {
                                    OutlinedButton(
                                        onClick = { showCustomSettle = true },
                                        shape = RoundedCornerShape(12.dp),
                                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                                    ) {
                                        Text("Custom")
                                    }
                                }
                            }
                        }

                        if (data.reimbursements.isEmpty()) {
                            item {
                                EmptyStateCard(
                                    icon = Icons.Rounded.Check,
                                    title = "All settled up!",
                                    subtitle = "No outstanding balances in this group.",
                                )
                            }
                        } else {
                            items(data.reimbursements) { r ->
                                val fromName = nameById[r.from] ?: "Member"
                                val toName = nameById[r.to] ?: "Member"
                                val formatted = formatMoney(r.amount, group.currency, group.currencyCode)
                                val isCurrencyInr = group.currencyCode.equals("INR", ignoreCase = true) || group.currency == "₹"
                                val canSettleThis = data.isAdmin || (myParticipantId != null && (r.from == myParticipantId || r.to == myParticipantId))

                                SplityCard {
                                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                        ) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                modifier = Modifier.weight(1f),
                                            ) {
                                                AvatarBadge(
                                                    name = fromName,
                                                    size = 24.dp,
                                                    avatarUrl = data.participantProfiles[r.from]?.avatarUrl,
                                                )
                                                Text(fromName, style = MaterialTheme.typography.titleMedium)
                                                Icon(Icons.AutoMirrored.Rounded.ArrowForward, contentDescription = "owes", modifier = Modifier.size(16.dp))
                                                AvatarBadge(
                                                    name = toName,
                                                    size = 24.dp,
                                                    avatarUrl = data.participantProfiles[r.to]?.avatarUrl,
                                                )
                                                Text(toName, style = MaterialTheme.typography.titleMedium)
                                            }
                                            TnumText(
                                                text = formatted,
                                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                                color = MaterialTheme.colorScheme.primary,
                                            )
                                        }

                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        ) {
                                            if (isCurrencyInr && canSettleThis) {
                                                Button(
                                                    onClick = { settleTarget = r },
                                                    modifier = Modifier.weight(1f),
                                                    shape = RoundedCornerShape(12.dp),
                                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                                                ) {
                                                    Icon(Icons.Rounded.CurrencyRupee, contentDescription = null, modifier = Modifier.size(16.dp))
                                                    Spacer(modifier = Modifier.size(4.dp))
                                                    Text("Pay UPI", maxLines = 1)
                                                }
                                            }
                                            OutlinedButton(
                                                onClick = {
                                                    val shareUrl = "${BuildConfig.PROD_API_BASE_URL}/groups/${group.id}/balances"
                                                    val share = Intent(Intent.ACTION_SEND).apply {
                                                        type = "text/plain"
                                                        putExtra(
                                                            Intent.EXTRA_TEXT,
                                                            "Hi $fromName, friendly reminder from Splitsy: you owe $toName $formatted in \"${group.name}\". View here: $shareUrl",
                                                        )
                                                    }
                                                    context.startActivity(Intent.createChooser(share, "Send reminder"))
                                                },
                                                shape = RoundedCornerShape(12.dp),
                                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                                            ) {
                                                Icon(Icons.Rounded.NotificationsActive, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Spacer(modifier = Modifier.size(4.dp))
                                                Text("Remind")
                                            }
                                            if (canSettleThis) {
                                                OutlinedButton(
                                                    onClick = {
                                                        onRecordSettlement(r.from, r.to, r.amount, null)
                                                    },
                                                    shape = RoundedCornerShape(12.dp),
                                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                                                ) {
                                                    Icon(Icons.Rounded.Check, contentDescription = null, modifier = Modifier.size(16.dp))
                                                    Spacer(modifier = Modifier.size(4.dp))
                                                    Text("Mark paid")
                                                }
                                            }
                                        }

                                        if (!canSettleThis) {
                                            Text(
                                                text = "Only $fromName, $toName, or the group admin can mark this settled.",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        // Member Net Balances
                        item {
                            Text(
                                text = "Member net balances",
                                style = MaterialTheme.typography.titleMedium,
                                modifier = Modifier.padding(top = 6.dp),
                            )
                        }
                        items(participants, key = { it.id }) { p ->
                            val bal = data.balances[p.id]?.total ?: 0L
                            SplityCard(contentPadding = PaddingValues(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        AvatarBadge(
                                            name = p.name,
                                            size = 38.dp,
                                            avatarUrl = data.participantProfiles[p.id]?.avatarUrl,
                                        )
                                        Text(
                                            text = if (p.id == myParticipantId) "${p.name} (You)" else p.name,
                                            style = MaterialTheme.typography.titleMedium,
                                        )
                                    }
                                    val (txt, pos) = when {
                                        bal > 0L -> "+${formatMoney(bal, group.currency, group.currencyCode)}" to true
                                        bal < 0L -> "-${formatMoney(-bal, group.currency, group.currencyCode)}" to false
                                        else -> "Settled" to null
                                    }
                                    BalancePill(text = txt, isPositive = pos)
                                }
                            }
                        }
                    }

                    2 -> {
                        val stats = data.stats
                        item {
                            SplityCard {
                                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                    Text("Spending Overview", style = MaterialTheme.typography.titleMedium)
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        StatBox(
                                            label = "Group Total",
                                            value = formatMoney(stats.totalGroupSpending, group.currency, group.currencyCode),
                                            modifier = Modifier.weight(1f),
                                        )
                                        StatBox(
                                            label = "Avg Expense",
                                            value = formatMoney(stats.summary.averageExpense, group.currency, group.currencyCode),
                                            modifier = Modifier.weight(1f),
                                        )
                                    }
                                    if (myParticipantId != null) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                                        ) {
                                            StatBox(
                                                label = "You Paid",
                                                value = formatMoney(stats.myPaid, group.currency, group.currencyCode),
                                                modifier = Modifier.weight(1f),
                                            )
                                            StatBox(
                                                label = "Your Share",
                                                value = formatMoney(stats.myShare, group.currency, group.currencyCode),
                                                modifier = Modifier.weight(1f),
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        if (stats.byCategory.isNotEmpty()) {
                            item {
                                SplityCard {
                                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                        Text("By Category", style = MaterialTheme.typography.titleMedium)
                                        val total = stats.totalGroupSpending.coerceAtLeast(1L).toFloat()
                                        stats.byCategory.forEach { cat ->
                                            val pct = (cat.total / total).coerceIn(0f, 1f)
                                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                                Row(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    horizontalArrangement = Arrangement.SpaceBetween,
                                                ) {
                                                    Text(cat.name, style = MaterialTheme.typography.bodyMedium)
                                                    TnumText(
                                                        text = formatMoney(cat.total, group.currency, group.currencyCode),
                                                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                                    )
                                                }
                                                LinearProgressIndicator(
                                                    progress = { pct },
                                                    modifier = Modifier
                                                        .fillMaxWidth()
                                                        .height(8.dp)
                                                        .clip(RoundedCornerShape(999.dp)),
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    else -> {
                        if (data.activities.isEmpty()) {
                            item {
                                EmptyStateCard(
                                    icon = Icons.Rounded.ReceiptLong,
                                    title = "No activity yet",
                                    subtitle = "Updates in ${group.name} will appear here.",
                                )
                            }
                        } else {
                            items(data.activities, key = { it.id }) { act ->
                                val actorName = act.participantId?.let { nameById[it] } ?: "Someone"
                                ActivityRowCard(
                                    activity = act.copy(participantName = actorName, groupName = group.name),
                                    onClick = {
                                        act.expenseId?.let(onOpenExpense)
                                    },
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    // Group Settings Bottom Sheet
    if (showSettingsSheet && data != null) {
        val group = data.group
        val isAdmin = data.isAdmin
        val claimableParticipants = group.participants.filter {
            it.userId == null || it.id == data.myParticipantId
        }
        ModalBottomSheet(onDismissRequest = { showSettingsSheet = false }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Group Settings", style = MaterialTheme.typography.titleLarge)
                    if (isAdmin) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MaterialTheme.colorScheme.primaryContainer,
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Icon(
                                    Icons.Rounded.Shield,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                                    modifier = Modifier.size(14.dp),
                                )
                                Text(
                                    "Admin",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                                )
                            }
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Simplify debts", style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = if (isAdmin) {
                                "Combine indirect debts into fewer settlements."
                            } else {
                                "Managed by the group admin."
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Switch(
                        checked = group.simplifyDebts,
                        enabled = isAdmin,
                        onCheckedChange = { onToggleSimplifyDebts(it) },
                    )
                }

                if (claimableParticipants.isNotEmpty()) {
                    HorizontalDivider()
                    Text("Who are you in this group?", style = MaterialTheme.typography.titleMedium)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        claimableParticipants.forEach { p ->
                            FilterChip(
                                selected = p.id == data.myParticipantId,
                                onClick = {
                                    onClaimParticipant(p.id)
                                    showSettingsSheet = false
                                },
                                leadingIcon = { Icon(Icons.Rounded.Person, contentDescription = null, modifier = Modifier.size(16.dp)) },
                                label = { Text(p.name) },
                            )
                        }
                    }
                }

                HorizontalDivider()

                Text("Members (${group.participants.size})", style = MaterialTheme.typography.titleMedium)
                group.participants.forEach { p ->
                    val memberIsAdmin = data.adminUserId != null && p.userId == data.adminUserId
                    val isLinked = !p.userId.isNullOrBlank()
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Row(
                            modifier = Modifier.weight(1f),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            AvatarBadge(
                                name = p.name,
                                size = 34.dp,
                                avatarUrl = data.participantProfiles[p.id]?.avatarUrl,
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = buildString {
                                        append(p.name)
                                        if (p.id == data.myParticipantId) append(" (You)")
                                    },
                                    style = MaterialTheme.typography.bodyLarge,
                                )
                                Text(
                                    text = when {
                                        memberIsAdmin -> "Group Admin"
                                        isLinked -> "On Splitsy"
                                        !p.email.isNullOrBlank() -> "${p.email} · Invite pending"
                                        else -> "Not linked yet"
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                        if (isAdmin && !isLinked && !p.email.isNullOrBlank()) {
                            OutlinedButton(
                                onClick = { onInviteParticipant(p.id) },
                                shape = RoundedCornerShape(10.dp),
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                            ) {
                                Icon(Icons.Rounded.MailOutline, contentDescription = null, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.size(4.dp))
                                Text("Invite")
                            }
                        }
                    }
                }

                if (isAdmin) {
                    OutlinedButton(
                        onClick = {
                            showSettingsSheet = false
                            onEditGroup()
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.size(8.dp))
                        Text("Edit group name, currency & members")
                    }
                } else {
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surfaceContainer,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text(
                            text = "Only the group admin can add or remove members, edit currency, or change group settings.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(12.dp),
                        )
                    }
                }
            }
        }
    }

    // UPI & Settle Up Bottom Sheet
    val target = settleTarget
    if (target != null && data != null) {
        val group = data.group
        val fromParticipant = group.participants.find { it.id == target.from }
        val fromName = fromParticipant?.name ?: "Member"
        val toParticipant = group.participants.find { it.id == target.to }
        val toName = toParticipant?.name ?: "Member"
        val profileUpi = data.participantProfiles[target.to]?.upiId
        val upiKey = toParticipant?.email ?: toName
        var upiId by remember(target, profileUpi) {
            mutableStateOf(profileUpi ?: savedUpiMap[upiKey.lowercase()] ?: "")
        }
        var note by remember(target) { mutableStateOf("Paid via UPI") }
        val normalizedUpi = normalizeUpiId(upiId)
        val hasValidUpi = normalizedUpi != null && isValidUpiId(normalizedUpi)

        ModalBottomSheet(onDismissRequest = { settleTarget = null }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    AvatarBadge(
                        name = toName,
                        size = 44.dp,
                        avatarUrl = data.participantProfiles[target.to]?.avatarUrl,
                    )
                    Column {
                        Text("Settle Up", style = MaterialTheme.typography.titleLarge)
                        Text(
                            text = "$fromName pays $toName ${formatMoney(target.amount, group.currency, group.currencyCode)}",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.primary,
                        )
                    }
                }

                UpiPaymentQrCard(
                    payeeName = toName,
                    upiId = if (hasValidUpi) normalizedUpi else profileUpi,
                    amountMinor = target.amount.toInt(),
                    currencySymbol = group.currency,
                    currencyCode = group.currencyCode ?: "INR",
                    note = "Splitsy: ${group.name}",
                    onCopyUpi = { onToast("Copied UPI ID: $it") },
                    onOpenUpiApp = { uriString ->
                        val clean = normalizedUpi ?: return@UpiPaymentQrCard
                        onSaveUpiId(upiKey, clean)
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uriString))
                        val launched = runCatching {
                            context.startActivity(Intent.createChooser(intent, "Pay via UPI"))
                            true
                        }.getOrDefault(false)
                        if (!launched) {
                            onToast("No UPI app found on this device.")
                        }
                    },
                )

                OutlinedTextField(
                    value = upiId,
                    onValueChange = { upiId = it },
                    label = {
                        Text(
                            if (!profileUpi.isNullOrBlank()) {
                                "$toName's saved UPI ID"
                            } else {
                                "$toName's UPI ID (e.g. name@okaxis)"
                            },
                        )
                    },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                )

                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    listOf("Paid via UPI", "Cash", "Bank Transfer").forEach { preset ->
                        FilterChip(
                            selected = note == preset,
                            onClick = { note = preset },
                            label = { Text(preset) },
                        )
                    }
                }

                SplitsyGradientButton(
                    text = "I've Paid — Mark as Paid",
                    icon = Icons.Rounded.Check,
                    onClick = {
                        if (normalizedUpi != null && isValidUpiId(normalizedUpi)) {
                            onSaveUpiId(upiKey, normalizedUpi)
                        }
                        onRecordSettlement(target.from, target.to, target.amount, note)
                        settleTarget = null
                    },
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }

    // Custom Settlement Bottom Sheet
    if (showCustomSettle && data != null) {
        val group = data.group
        val participants = group.participants
        var fromId by remember { mutableStateOf(data.myParticipantId ?: participants.firstOrNull()?.id.orEmpty()) }
        var toId by remember {
            mutableStateOf(
                participants.firstOrNull { it.id != fromId }?.id ?: participants.firstOrNull()?.id.orEmpty(),
            )
        }
        var amountStr by remember { mutableStateOf("") }
        var note by remember { mutableStateOf("Paid via UPI") }

        ModalBottomSheet(onDismissRequest = { showCustomSettle = false }) {
            val selectedToParticipant = participants.find { it.id == toId }
            val customPayeeUpi = data.participantProfiles[toId]?.upiId
            val customMinor = majorStringToMinor(amountStr, group.currencyCode)?.toInt()

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text("Record Custom Payment", style = MaterialTheme.typography.titleLarge)
                Text("Paid by", style = MaterialTheme.typography.labelLarge)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    participants.forEach { p ->
                        FilterChip(selected = fromId == p.id, onClick = { fromId = p.id }, label = { Text(p.name) })
                    }
                }
                Text("Paid to", style = MaterialTheme.typography.labelLarge)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    participants.forEach { p ->
                        FilterChip(selected = toId == p.id, onClick = { toId = p.id }, label = { Text(p.name) })
                    }
                }
                OutlinedTextField(
                    value = amountStr,
                    onValueChange = { amountStr = it },
                    label = { Text("Amount (${group.currency})") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                )
                if (!customPayeeUpi.isNullOrBlank()) {
                    UpiPaymentQrCard(
                        payeeName = selectedToParticipant?.name ?: "Member",
                        upiId = customPayeeUpi,
                        amountMinor = customMinor,
                        currencySymbol = group.currency,
                        currencyCode = group.currencyCode ?: "INR",
                        note = "Splitsy: ${group.name}",
                        onCopyUpi = { onToast("Copied UPI ID: $it") },
                        onOpenUpiApp = { uriString ->
                            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uriString))
                            val launched = runCatching {
                                context.startActivity(Intent.createChooser(intent, "Pay via UPI"))
                                true
                            }.getOrDefault(false)
                            if (!launched) {
                                onToast("No UPI app found on this device.")
                            }
                        },
                    )
                }
                OutlinedTextField(
                    value = note,
                    onValueChange = { note = it },
                    label = { Text("Payment note") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                )
                val minor = majorStringToMinor(amountStr, group.currencyCode) ?: 0L
                val isInvolvedOrAdmin = data.isAdmin ||
                    (data.myParticipantId != null && (fromId == data.myParticipantId || toId == data.myParticipantId))
                if (!isInvolvedOrAdmin) {
                    Text(
                        text = "You can only record payments where you are the payer or recipient. Group admin can record for any member.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.error,
                    )
                }
                Button(
                    onClick = {
                        onRecordSettlement(fromId, toId, minor, note)
                        showCustomSettle = false
                    },
                    enabled = fromId != toId && minor > 0L && isInvolvedOrAdmin,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(14.dp),
                ) {
                    Text("Save Settlement")
                }
            }
        }
    }
}

@Composable
private fun ExpenseRowCard(
    expense: ExpenseDto,
    currency: String,
    currencyCode: String?,
    myParticipantId: String?,
    onClick: () -> Unit,
) {
    val semantic = LocalSplityColors.current
    val myPaid = if (myParticipantId == null) 0L else {
        if (expense.payers.isNotEmpty()) {
            expense.payers.filter { it.participantId == myParticipantId }.sumOf { it.amount }
        } else if (expense.paidBy.id == myParticipantId) {
            expense.amount
        } else 0L
    }
    val myShare = if (myParticipantId == null || expense.paidFor.isEmpty()) 0L else {
        val row = expense.paidFor.find { it.participant.id == myParticipantId }
        if (row == null) 0L else when (expense.splitMode) {
            "BY_AMOUNT" -> row.shares
            "EVENLY" -> expense.amount / expense.paidFor.size.coerceAtLeast(1)
            else -> {
                val totalShares = expense.paidFor.sumOf { it.shares }.coerceAtLeast(1L)
                (expense.amount * row.shares) / totalShares
            }
        }
    }
    val myNet = myPaid - myShare

    SplityCard(onClick = onClick, contentPadding = PaddingValues(14.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(
                        if (expense.isReimbursement) semantic.positiveContainer
                        else MaterialTheme.colorScheme.surfaceVariant,
                    ),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = if (expense.isReimbursement) Icons.Rounded.AccountBalanceWallet else categoryIcon(expense.category?.grouping, expense.category?.name),
                    contentDescription = null,
                    tint = if (expense.isReimbursement) semantic.positive else MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(20.dp),
                )
            }

            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = expense.title,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = "${expense.paidBy.name} paid · ${formatIsoDateShort(expense.expenseDate)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                TnumText(
                    text = formatMoney(expense.amount, currency, currencyCode),
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                )
                if (myParticipantId != null && myNet != 0L) {
                    val label = if (myNet > 0L) {
                        "lent ${formatMoney(myNet, currency, currencyCode)}"
                    } else {
                        "owe ${formatMoney(-myNet, currency, currencyCode)}"
                    }
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                        color = if (myNet > 0L) semantic.positive else semantic.negative,
                    )
                }
            }
        }
    }
}

@Composable
private fun StatBox(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.surfaceContainer,
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            TnumText(
                text = value,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            )
        }
    }
}
