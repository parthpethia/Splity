package app.splity.android.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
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
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.MailOutline
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.splity.android.BuildConfig
import app.splity.android.core.formatIsoDateShort
import app.splity.android.core.formatMoney
import app.splity.android.core.isValidUpiId
import app.splity.android.core.majorStringToMinor
import app.splity.android.core.normalizeUpiId
import app.splity.android.data.model.ExpenseDto
import app.splity.android.data.model.GroupScreenResponse
import app.splity.android.data.model.GroupSummaryDto
import app.splity.android.data.model.ReimbursementDto
import app.splity.android.ui.components.AdaptiveCenteredBox
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.BalancePill
import app.splity.android.ui.components.EmptyStateCard
import app.splity.android.ui.components.GroupDetailLoadingView
import app.splity.android.ui.components.SplitsyGradientButton
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.TnumText
import app.splity.android.ui.components.UpiPaymentQrCard
import app.splity.android.ui.components.categoryIcon
import app.splity.android.ui.components.horizontalFadingEdge
import app.splity.android.ui.components.rememberAdaptiveMetrics
import app.splity.android.ui.theme.LocalSplityColors
import app.splity.android.ui.theme.SplitsyOrange
import app.splity.android.ui.theme.SplitsyPink
import app.splity.android.ui.theme.SplitsyViolet
import app.splity.android.ui.theme.SplitsyVioletBright
import kotlin.math.abs

private val GroupTabEaseOut = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)

private enum class ExpenseFilter(val label: String) {
    ALL("All"),
    EXPENSES("Expenses"),
    SETTLEMENTS("Settlements"),
    RECURRING("Recurring"),
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun GroupDetailScreen(
    data: GroupScreenResponse?,
    previewGroup: GroupSummaryDto? = null,
    avatarByUserId: Map<String, String> = emptyMap(),
    isLoading: Boolean,
    isRefreshing: Boolean,
    isSaving: Boolean = false,
    invitingParticipantIds: Set<String> = emptySet(),
    isLoadingMoreExpenses: Boolean = false,
    error: String?,
    savedUpiMap: Map<String, String>,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onLoadMoreExpenses: () -> Unit = {},
    onAddExpense: () -> Unit,
    onOpenExpense: (String) -> Unit,
    onToggleSimplifyDebts: (Boolean) -> Unit,
    onInviteParticipant: (String) -> Unit,
    onEditGroup: () -> Unit,
    onDeleteGroup: () -> Unit = {},
    onRecordSettlement: (fromId: String, toId: String, amountMinor: Long, note: String?) -> Unit,
    onSaveUpiId: (recipientKey: String, upiId: String) -> Unit,
    onToast: (String) -> Unit,
) {
    val context = LocalContext.current
    val adaptive = rememberAdaptiveMetrics()
    val layoutDirection = LocalLayoutDirection.current

    var selectedTab by remember { mutableIntStateOf(0) }
    var search by remember { mutableStateOf("") }
    var expenseFilter by remember { mutableStateOf(ExpenseFilter.ALL) }
    var showSettingsSheet by remember { mutableStateOf(false) }
    var showDeleteConfirm by remember { mutableStateOf(false) }
    var settleTarget by remember { mutableStateOf<ReimbursementDto?>(null) }
    var showCustomSettle by remember { mutableStateOf(false) }

    val group = data?.group

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets.safeDrawing,
        topBar = {
            TopAppBar(
                windowInsets = WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal),
                title = {
                    val headerName = group?.name ?: previewGroup?.name ?: "Group"
                    val headerSubtitle = when {
                        group != null -> "${group.participants.size} members · ${group.currencyCode ?: group.currency}"
                        previewGroup != null -> "${previewGroup.participantCount} members · ${previewGroup.currencyCode ?: previewGroup.currency}"
                        else -> null
                    }
                    Column {
                        Text(
                            text = headerName,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (headerSubtitle != null) {
                            Text(
                                text = headerSubtitle,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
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
                    text = { Text("Add expense", maxLines = 1, softWrap = false) },
                    containerColor = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary,
                )
            }
        },
    ) { padding ->
        if (isLoading && data == null) {
            val loadingContentPadding = PaddingValues(
                start = padding.calculateStartPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                end = padding.calculateEndPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                top = padding.calculateTopPadding() + 8.dp,
                bottom = padding.calculateBottomPadding() + 36.dp,
            )
            GroupDetailLoadingView(
                previewGroup = previewGroup,
                avatarByUserId = avatarByUserId,
                contentPadding = loadingContentPadding,
                maxDetailWidth = adaptive.maxDetailWidth,
            )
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
        val userIdByParticipantId = remember(participants) {
            participants.mapNotNull { p -> p.userId?.let { p.id to it } }.toMap()
        }
        fun avatarForParticipant(participantId: String): String? =
            data.participantProfiles[participantId]?.avatarUrl
                ?: userIdByParticipantId[participantId]?.let { avatarByUserId[it] }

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

        val expensesListState = rememberLazyListState()
        val balancesListState = rememberLazyListState()
        val statsListState = rememberLazyListState()
        val activityListState = rememberLazyListState()

        val tabListPadding = PaddingValues(
            start = padding.calculateStartPadding(layoutDirection) + adaptive.screenHorizontalPadding,
            end = padding.calculateEndPadding(layoutDirection) + adaptive.screenHorizontalPadding,
            top = 10.dp,
            bottom = padding.calculateBottomPadding() + 96.dp,
        )

        PullToRefreshBox(
            isRefreshing = isRefreshing,
            onRefresh = onRefresh,
            modifier = Modifier
                .fillMaxSize()
                .padding(top = padding.calculateTopPadding()),
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(
                            start = padding.calculateStartPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                            end = padding.calculateEndPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                            top = 6.dp,
                            bottom = 4.dp,
                        ),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    if (myBalance != null) {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                            SplityCard(contentPadding = PaddingValues(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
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
                                        Text(
                                            text = label,
                                            style = MaterialTheme.typography.titleMedium,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis,
                                        )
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
                                        Text("Settle up", maxLines = 1, softWrap = false)
                                    }
                                }
                            }
                        }
                    }

                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                        GroupGlassTabBar(
                            tabs = listOf("Expenses", "Balances", "Stats", "Activity"),
                            selectedTab = selectedTab,
                            isCompact = adaptive.isCompactWidth,
                            onSelectTab = { selectedTab = it },
                        )
                    }
                }

                AnimatedContent(
                    targetState = selectedTab,
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    transitionSpec = {
                        val dir = if (targetState >= initialState) 1 else -1
                        (slideInHorizontally(animationSpec = tween(290, easing = GroupTabEaseOut)) { w ->
                            dir * (w * 0.14f).toInt()
                        } + fadeIn(animationSpec = tween(220, easing = FastOutSlowInEasing)) +
                            scaleIn(initialScale = 0.98f, animationSpec = tween(290, easing = GroupTabEaseOut)))
                            .togetherWith(
                                slideOutHorizontally(animationSpec = tween(260, easing = GroupTabEaseOut)) { w ->
                                    -dir * (w * 0.10f).toInt()
                                } + fadeOut(animationSpec = tween(170)) +
                                    scaleOut(targetScale = 0.98f, animationSpec = tween(260, easing = GroupTabEaseOut)),
                            )
                    },
                    label = "group_detail_tabs",
                ) { tabIdx ->
                    when (tabIdx) {
                        0 -> LazyColumn(
                            state = expensesListState,
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = tabListPadding,
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            item {
                                AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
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
                                        val filterScroll = rememberScrollState()
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .horizontalFadingEdge(filterScroll)
                                                .horizontalScroll(filterScroll),
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        ) {
                                            ExpenseFilter.entries.forEach { f ->
                                                FilterChip(
                                                    selected = expenseFilter == f,
                                                    onClick = { expenseFilter = f },
                                                    label = { Text(f.label, maxLines = 1, softWrap = false) },
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            if (filteredExpenses.isEmpty()) {
                                item {
                                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                                        EmptyStateCard(
                                            icon = Icons.Rounded.ReceiptLong,
                                            title = "No expenses yet",
                                            subtitle = "Tap + Add expense below to split your first bill in ${group.name}.",
                                            actionLabel = "Add expense",
                                            onAction = onAddExpense,
                                        )
                                    }
                                }
                            } else {
                                items(filteredExpenses, key = { it.id }) { exp ->
                                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                                        ExpenseRowCard(
                                            expense = exp,
                                            payerAvatarUrl = avatarForParticipant(exp.paidBy.id),
                                            currency = group.currency,
                                            currencyCode = group.currencyCode,
                                            myParticipantId = myParticipantId,
                                            onClick = { onOpenExpense(exp.id) },
                                        )
                                    }
                                }
                                if (data.hasMore && search.isBlank() && expenseFilter == ExpenseFilter.ALL) {
                                    item {
                                        AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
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
                        }

                        1 -> LazyColumn(
                            state = balancesListState,
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = tabListPadding,
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            item {
                                AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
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
                                                Text("Custom", maxLines = 1, softWrap = false)
                                            }
                                        }
                                    }
                                }
                            }

                            if (data.reimbursements.isEmpty()) {
                                item {
                                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                                        EmptyStateCard(
                                            icon = Icons.Rounded.Check,
                                            title = "All settled up!",
                                            subtitle = "No outstanding balances in this group.",
                                        )
                                    }
                                }
                            } else {
                                items(data.reimbursements) { r ->
                                    val fromName = nameById[r.from] ?: "Member"
                                    val toName = nameById[r.to] ?: "Member"
                                    val formatted = formatMoney(r.amount, group.currency, group.currencyCode)
                                    val isCurrencyInr = group.currencyCode.equals("INR", ignoreCase = true) || group.currency == "₹"
                                    val canSettleThis = data.isAdmin || (myParticipantId != null && (r.from == myParticipantId || r.to == myParticipantId))

                                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                                        SplityCard {
                                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                                Row(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                ) {
                                                    Row(
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                                        modifier = Modifier.weight(1f),
                                                    ) {
                                                        AvatarBadge(
                                                            name = fromName,
                                                            size = 24.dp,
                                                            avatarUrl = avatarForParticipant(r.from),
                                                        )
                                                        Text(
                                                            text = fromName,
                                                            style = MaterialTheme.typography.titleMedium,
                                                            maxLines = 1,
                                                            overflow = TextOverflow.Ellipsis,
                                                            modifier = Modifier.weight(1f, fill = false),
                                                        )
                                                        Icon(
                                                            Icons.AutoMirrored.Rounded.ArrowForward,
                                                            contentDescription = "owes",
                                                            modifier = Modifier.size(16.dp),
                                                        )
                                                        AvatarBadge(
                                                            name = toName,
                                                            size = 24.dp,
                                                            avatarUrl = avatarForParticipant(r.to),
                                                        )
                                                        Text(
                                                            text = toName,
                                                            style = MaterialTheme.typography.titleMedium,
                                                            maxLines = 1,
                                                            overflow = TextOverflow.Ellipsis,
                                                            modifier = Modifier.weight(1f, fill = false),
                                                        )
                                                    }
                                                    TnumText(
                                                        text = formatted,
                                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                                        color = MaterialTheme.colorScheme.primary,
                                                    )
                                                }

                                                FlowRow(
                                                    modifier = Modifier.fillMaxWidth(),
                                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                                ) {
                                                    if (isCurrencyInr && canSettleThis) {
                                                        Button(
                                                            onClick = { settleTarget = r },
                                                            shape = RoundedCornerShape(12.dp),
                                                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                                        ) {
                                                            Icon(Icons.Rounded.CurrencyRupee, contentDescription = null, modifier = Modifier.size(16.dp))
                                                            Spacer(modifier = Modifier.size(4.dp))
                                                            Text("Pay UPI", maxLines = 1, softWrap = false)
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
                                                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                                    ) {
                                                        Icon(Icons.Rounded.NotificationsActive, contentDescription = null, modifier = Modifier.size(16.dp))
                                                        Spacer(modifier = Modifier.size(4.dp))
                                                        Text("Remind", maxLines = 1, softWrap = false)
                                                    }
                                                    if (canSettleThis) {
                                                        OutlinedButton(
                                                            onClick = {
                                                                if (!isSaving) {
                                                                    onRecordSettlement(r.from, r.to, r.amount, null)
                                                                }
                                                            },
                                                            enabled = !isSaving,
                                                            shape = RoundedCornerShape(12.dp),
                                                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                                        ) {
                                                            Icon(Icons.Rounded.Check, contentDescription = null, modifier = Modifier.size(16.dp))
                                                            Spacer(modifier = Modifier.size(4.dp))
                                                            Text("Mark paid", maxLines = 1, softWrap = false)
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
                            }

                            item {
                                AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                                    Text(
                                        text = "Member net balances",
                                        style = MaterialTheme.typography.titleMedium,
                                        modifier = Modifier.padding(top = 6.dp),
                                    )
                                }
                            }
                            items(participants, key = { it.id }) { p ->
                                val bal = data.balances[p.id]?.total ?: 0L
                                AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                                    SplityCard(contentPadding = PaddingValues(14.dp)) {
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
                                                    name = p.name,
                                                    size = 38.dp,
                                                    avatarUrl = avatarForParticipant(p.id),
                                                )
                                                Text(
                                                    text = if (p.id == myParticipantId) "${p.name} (You)" else p.name,
                                                    style = MaterialTheme.typography.titleMedium,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis,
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
                        }

                        2 -> LazyColumn(
                            state = statsListState,
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = tabListPadding,
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            val stats = data.stats
                            item {
                                AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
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
                            }

                            if (stats.byCategory.isNotEmpty()) {
                                item {
                                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                                        SplityCard {
                                            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                                Text("By Category", style = MaterialTheme.typography.titleMedium)
                                                val total = stats.totalGroupSpending.coerceAtLeast(1L).toFloat()
                                                stats.byCategory.forEach { cat ->
                                                    val pct = (cat.total / total).coerceIn(0f, 1f)
                                                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                                        Row(
                                                            modifier = Modifier.fillMaxWidth(),
                                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                                            verticalAlignment = Alignment.CenterVertically,
                                                        ) {
                                                            Text(
                                                                text = cat.name,
                                                                style = MaterialTheme.typography.bodyMedium,
                                                                maxLines = 1,
                                                                overflow = TextOverflow.Ellipsis,
                                                                modifier = Modifier.weight(1f),
                                                            )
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
                        }

                        else -> LazyColumn(
                            state = activityListState,
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = tabListPadding,
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            if (data.activities.isEmpty()) {
                                item {
                                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                                        EmptyStateCard(
                                            icon = Icons.Rounded.ReceiptLong,
                                            title = "No activity yet",
                                            subtitle = "Updates in ${group.name} will appear here.",
                                        )
                                    }
                                }
                            } else {
                                items(data.activities, key = { it.id }) { act ->
                                    val actorName = act.participantId?.let { nameById[it] } ?: "Someone"
                                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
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
        }
    }

    // Group Settings Bottom Sheet
    if (showSettingsSheet && data != null) {
        val currentGroup = data.group
        val isAdmin = data.isAdmin
        val sheetUserIdByPid = remember(currentGroup.participants) {
            currentGroup.participants.mapNotNull { p -> p.userId?.let { p.id to it } }.toMap()
        }
        fun sheetAvatarFor(pid: String): String? =
            data.participantProfiles[pid]?.avatarUrl ?: sheetUserIdByPid[pid]?.let { avatarByUserId[it] }
        ModalBottomSheet(onDismissRequest = { showSettingsSheet = false }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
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
                        checked = currentGroup.simplifyDebts,
                        enabled = isAdmin && !isSaving,
                        onCheckedChange = { onToggleSimplifyDebts(it) },
                    )
                }

                HorizontalDivider()

                Text("Members (${currentGroup.participants.size})", style = MaterialTheme.typography.titleMedium)
                currentGroup.participants.forEach { p ->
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
                                avatarUrl = sheetAvatarFor(p.id),
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = buildString {
                                        append(p.name)
                                        if (p.id == data.myParticipantId) append(" (You)")
                                    },
                                    style = MaterialTheme.typography.bodyLarge,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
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
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                        if (isAdmin && !isLinked && !p.email.isNullOrBlank()) {
                            val isInviting = p.id in invitingParticipantIds
                            OutlinedButton(
                                onClick = { if (!isInviting) onInviteParticipant(p.id) },
                                enabled = !isInviting && !isSaving,
                                shape = RoundedCornerShape(10.dp),
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                            ) {
                                Icon(Icons.Rounded.MailOutline, contentDescription = null, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.size(4.dp))
                                Text(if (isInviting) "Sending..." else "Invite", maxLines = 1, softWrap = false)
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
                        enabled = !isSaving,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.size(8.dp))
                        Text("Edit group name, currency & members")
                    }

                    OutlinedButton(
                        onClick = {
                            showSettingsSheet = false
                            showDeleteConfirm = true
                        },
                        enabled = !isSaving,
                        colors = ButtonDefaults.outlinedButtonColors(
                            contentColor = MaterialTheme.colorScheme.error,
                        ),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.error.copy(alpha = 0.45f)),
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        if (isSaving) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(16.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.error,
                            )
                            Spacer(modifier = Modifier.size(8.dp))
                            Text("Deleting group...")
                        } else {
                            Icon(Icons.Rounded.DeleteOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.size(8.dp))
                            Text("Delete Group")
                        }
                    }
                    } else {
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = MaterialTheme.colorScheme.surfaceContainer,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text(
                            text = "Only the group admin can change group settings, manage members, or delete this group.",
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
        val currentGroup = data.group
        val fromParticipant = currentGroup.participants.find { it.id == target.from }
        val fromName = fromParticipant?.name ?: "Member"
        val toParticipant = currentGroup.participants.find { it.id == target.to }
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
                    .imePadding()
                    .navigationBarsPadding()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    val toAvatar = data.participantProfiles[target.to]?.avatarUrl
                        ?: toParticipant?.userId?.let { avatarByUserId[it] }
                    AvatarBadge(
                        name = toName,
                        size = 44.dp,
                        avatarUrl = toAvatar,
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Settle Up", style = MaterialTheme.typography.titleLarge)
                        Text(
                            text = "$fromName pays $toName ${formatMoney(target.amount, currentGroup.currency, currentGroup.currencyCode)}",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.primary,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }

                UpiPaymentQrCard(
                    payeeName = toName,
                    upiId = if (hasValidUpi) normalizedUpi else profileUpi,
                    amountMinor = target.amount.toInt(),
                    currencySymbol = currentGroup.currency,
                    currencyCode = currentGroup.currencyCode ?: "INR",
                    note = "Splitsy: ${currentGroup.name}",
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

                val noteScroll = rememberScrollState()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalFadingEdge(noteScroll)
                        .horizontalScroll(noteScroll),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    listOf("Paid via UPI", "Cash", "Bank Transfer").forEach { preset ->
                        FilterChip(
                            selected = note == preset,
                            onClick = { note = preset },
                            label = { Text(preset, maxLines = 1, softWrap = false) },
                        )
                    }
                }

                SplitsyGradientButton(
                    text = "I've Paid — Mark as Paid",
                    icon = Icons.Rounded.Check,
                    enabled = !isSaving,
                    isLoading = isSaving,
                    onClick = {
                        if (isSaving) return@SplitsyGradientButton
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
        val currentGroup = data.group
        val participants = currentGroup.participants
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
            val customMinor = majorStringToMinor(amountStr, currentGroup.currencyCode)?.toInt()

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .imePadding()
                    .navigationBarsPadding()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text("Record Custom Payment", style = MaterialTheme.typography.titleLarge)
                Text("Paid by", style = MaterialTheme.typography.labelLarge)
                val paidByScroll = rememberScrollState()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalFadingEdge(paidByScroll)
                        .horizontalScroll(paidByScroll),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    participants.forEach { p ->
                        FilterChip(selected = fromId == p.id, onClick = { fromId = p.id }, label = { Text(p.name, maxLines = 1, softWrap = false) })
                    }
                }
                Text("Paid to", style = MaterialTheme.typography.labelLarge)
                val paidToScroll = rememberScrollState()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalFadingEdge(paidToScroll)
                        .horizontalScroll(paidToScroll),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    participants.forEach { p ->
                        FilterChip(selected = toId == p.id, onClick = { toId = p.id }, label = { Text(p.name, maxLines = 1, softWrap = false) })
                    }
                }
                OutlinedTextField(
                    value = amountStr,
                    onValueChange = { amountStr = it },
                    label = { Text("Amount (${currentGroup.currency})") },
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
                        currencySymbol = currentGroup.currency,
                        currencyCode = currentGroup.currencyCode ?: "INR",
                        note = "Splitsy: ${currentGroup.name}",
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
                val minor = majorStringToMinor(amountStr, currentGroup.currencyCode) ?: 0L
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
                        if (!isSaving) {
                            onRecordSettlement(fromId, toId, minor, note)
                            showCustomSettle = false
                        }
                    },
                    enabled = !isSaving && fromId != toId && minor > 0L && isInvolvedOrAdmin,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(14.dp),
                ) {
                    Text(if (isSaving) "Saving..." else "Save Settlement")
                }
            }
        }
    }

    if (showDeleteConfirm && data != null) {
        val currentGroup = data.group
        AlertDialog(
            onDismissRequest = { if (!isSaving) showDeleteConfirm = false },
            title = { Text("Delete \"${currentGroup.name}\"?") },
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
                        Spacer(modifier = Modifier.size(8.dp))
                        Text("Deleting...")
                    } else {
                        Text("Delete Group")
                    }
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { showDeleteConfirm = false },
                    enabled = !isSaving,
                ) {
                    Text("Cancel")
                }
            },
        )
    }
}

@Composable
private fun GroupGlassTabBar(
    tabs: List<String>,
    selectedTab: Int,
    isCompact: Boolean,
    onSelectTab: (Int) -> Unit,
) {
    val isDark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val animatedIndex by animateFloatAsState(
        targetValue = selectedTab.toFloat(),
        animationSpec = spring(dampingRatio = 0.74f, stiffness = 400f),
        label = "group_tab_pill",
    )

    val containerShape = RoundedCornerShape(18.dp)
    val pillShape = RoundedCornerShape(14.dp)

    val containerBrush = if (isDark) {
        Brush.verticalGradient(
            listOf(Color(0xFF221D3D).copy(alpha = 0.85f), Color(0xFF151228).copy(alpha = 0.78f)),
        )
    } else {
        Brush.verticalGradient(
            listOf(Color.White.copy(alpha = 0.90f), Color(0xFFF3F0FF).copy(alpha = 0.78f)),
        )
    }
    val containerBorder = if (isDark) {
        Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.22f), Color.White.copy(alpha = 0.06f)))
    } else {
        Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.95f), SplitsyViolet.copy(alpha = 0.16f)))
    }
    val pillBrush = if (isDark) {
        Brush.linearGradient(listOf(SplitsyVioletBright.copy(alpha = 0.32f), SplitsyPink.copy(alpha = 0.22f)))
    } else {
        Brush.linearGradient(listOf(SplitsyViolet.copy(alpha = 0.15f), SplitsyPink.copy(alpha = 0.11f), SplitsyOrange.copy(alpha = 0.07f)))
    }
    val pillBorder = if (isDark) {
        Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.30f), SplitsyVioletBright.copy(alpha = 0.22f)))
    } else {
        Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.96f), SplitsyViolet.copy(alpha = 0.22f)))
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(containerShape)
            .background(containerBrush)
            .border(width = 1.dp, brush = containerBorder, shape = containerShape)
            .padding(4.dp),
    ) {
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .height(38.dp),
        ) {
            val itemWidth = maxWidth / tabs.size
            val itemWidthPx = with(LocalDensity.current) { itemWidth.toPx() }
            val travel = abs(animatedIndex - selectedTab)
            val stretchX = 1f + (travel * 0.10f).coerceAtMost(0.16f)
            val squashY = 1f - (travel * 0.04f).coerceAtMost(0.06f)

            Box(
                modifier = Modifier
                    .width(itemWidth)
                    .fillMaxHeight()
                    .graphicsLayer {
                        translationX = itemWidthPx * animatedIndex
                        scaleX = stretchX
                        scaleY = squashY
                    }
                    .clip(pillShape)
                    .background(if (isDark) Color(0xFF2D274D).copy(alpha = 0.55f) else Color.White.copy(alpha = 0.72f))
                    .background(pillBrush)
                    .border(width = 1.dp, brush = pillBorder, shape = pillShape),
            )

            Row(
                modifier = Modifier.fillMaxSize(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                tabs.forEachIndexed { idx, label ->
                    val isSelected = idx == selectedTab
                    val interactionSource = remember { MutableInteractionSource() }
                    val pressed by interactionSource.collectIsPressedAsState()
                    val pressScale by animateFloatAsState(
                        targetValue = if (pressed) 0.94f else 1f,
                        animationSpec = spring(dampingRatio = 0.7f, stiffness = 500f),
                        label = "group_tab_press_$idx",
                    )
                    val textColor by animateColorAsState(
                        targetValue = if (isSelected) {
                            MaterialTheme.colorScheme.primary
                        } else {
                            MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.82f)
                        },
                        animationSpec = tween(200, easing = GroupTabEaseOut),
                        label = "group_tab_color_$idx",
                    )

                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .graphicsLayer {
                                scaleX = pressScale
                                scaleY = pressScale
                            }
                            .clickable(
                                interactionSource = interactionSource,
                                indication = null,
                                onClick = { onSelectTab(idx) },
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = label,
                            color = textColor,
                            style = if (isCompact) {
                                MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                )
                            } else {
                                MaterialTheme.typography.labelMedium.copy(
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                )
                            },
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ExpenseRowCard(
    expense: ExpenseDto,
    payerAvatarUrl: String? = null,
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

            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    text = expense.title,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                ) {
                    AvatarBadge(
                        name = expense.paidBy.name,
                        size = 16.dp,
                        avatarUrl = payerAvatarUrl,
                    )
                    Text(
                        text = "${expense.paidBy.name} paid · ${formatIsoDateShort(expense.expenseDate)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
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
                        maxLines = 1,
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
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            TnumText(
                text = value,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
            )
        }
    }
}
