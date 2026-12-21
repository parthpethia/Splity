package app.splity.android.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.MailOutline
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.splity.android.core.formatIsoDateShort
import app.splity.android.core.formatMoney
import app.splity.android.core.todayIsoDate
import app.splity.android.data.model.CreateExpenseRequest
import app.splity.android.data.model.ExpenseFormValuesPayload
import app.splity.android.data.model.FriendDetailsPayloadDto
import app.splity.android.data.model.FriendDto
import app.splity.android.data.model.PaidForShareInput
import app.splity.android.data.remote.SplityApiClient
import app.splity.android.ui.components.AdaptiveCenteredBox
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.BalancePill
import app.splity.android.ui.components.EmptyStateCard
import app.splity.android.ui.components.FriendDetailLoadingView
import app.splity.android.ui.components.SplitsyGradientButton
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.TnumText
import app.splity.android.ui.components.UpiPaymentQrCard
import app.splity.android.ui.components.groupTypeIcon
import app.splity.android.ui.components.rememberAdaptiveMetrics
import app.splity.android.ui.theme.LocalSplityColors
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun FriendDetailScreen(
    friendId: String,
    previewFriend: FriendDto? = null,
    isSendingInvite: Boolean = false,
    apiClient: SplityApiClient,
    onBack: () -> Unit,
    onOpenGroup: (String) -> Unit,
    onSendInvite: (String) -> Unit,
    onToast: (String) -> Unit = {},
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val adaptive = rememberAdaptiveMetrics()
    val layoutDirection = LocalLayoutDirection.current

    var details by remember(friendId) { mutableStateOf<FriendDetailsPayloadDto?>(null) }
    var isLoading by remember(friendId) { mutableStateOf(true) }
    var isRefreshing by remember(friendId) { mutableStateOf(false) }
    var isMarkingPaid by remember(friendId) { mutableStateOf(false) }
    var showUpiSheet by remember(friendId) { mutableStateOf(false) }
    var error by remember(friendId) { mutableStateOf<String?>(null) }

    fun load(refresh: Boolean = false, silent: Boolean = false) {
        scope.launch {
            if (refresh) {
                isRefreshing = true
            } else if (!silent) {
                isLoading = true
            }
            error = null
            runCatching { apiClient.getFriendDetail(friendId) }
                .onSuccess { res ->
                    details = res.details
                    isLoading = false
                    isRefreshing = false
                }
                .onFailure { err ->
                    if (details == null) {
                        error = err.message ?: "Failed to load friend details."
                    }
                    isLoading = false
                    isRefreshing = false
                }
        }
    }

    LaunchedEffect(friendId) {
        val cached = apiClient.getCachedFriendDetail(friendId)
        if (cached != null) {
            details = cached.details
            isLoading = false
            load(refresh = false, silent = true)
        } else {
            load(refresh = false)
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets.safeDrawing,
        topBar = {
            TopAppBar(
                windowInsets = WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal),
                title = {
                    Text(
                        text = details?.friend?.name ?: previewFriend?.name ?: "Friend",
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                    }
                },
            )
        },
    ) { padding ->
        if (isLoading && details == null) {
            val loadingPadding = PaddingValues(
                start = padding.calculateStartPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                end = padding.calculateEndPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                top = padding.calculateTopPadding() + 8.dp,
                bottom = padding.calculateBottomPadding() + 36.dp,
            )
            FriendDetailLoadingView(
                previewFriend = previewFriend,
                contentPadding = loadingPadding,
                maxDetailWidth = adaptive.maxDetailWidth,
            )
            return@Scaffold
        }

        val payload = details
        if (payload == null) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(20.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(error ?: "Friend not found", color = MaterialTheme.colorScheme.error)
                Spacer(modifier = Modifier.height(12.dp))
                Button(onClick = { load(refresh = false) }) { Text("Retry") }
            }
            return@Scaffold
        }

        val friend = payload.friend
        val directGroup = payload.directGroup
        val semantic = LocalSplityColors.current
        val sharedTransactions = payload.sharedGroups.flatMap { it.expenses }
        val resolvedUpiId = friend.upiId?.trim()?.takeIf { it.isNotEmpty() }
            ?: friend.friendUserId?.let { payload.participantProfiles[it]?.upiId }
        val owedDirectMinor = if (payload.directBalance < 0L) (-payload.directBalance).toInt() else 0
        val primaryOwedBalance = payload.totalBalances.firstOrNull { it.amount < 0L }

        val listContentPadding = PaddingValues(
            start = padding.calculateStartPadding(layoutDirection) + adaptive.screenHorizontalPadding,
            end = padding.calculateEndPadding(layoutDirection) + adaptive.screenHorizontalPadding,
            top = 8.dp,
            bottom = padding.calculateBottomPadding() + 36.dp,
        )

        PullToRefreshBox(
            isRefreshing = isRefreshing,
            onRefresh = { load(refresh = true) },
            modifier = Modifier
                .fillMaxSize()
                .padding(top = padding.calculateTopPadding()),
        ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = listContentPadding,
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // Header card with total combined balance across 1-on-1 & shared groups
                item {
                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                        SplityCard {
                            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    AvatarBadge(
                                        name = friend.name,
                                        size = 54.dp,
                                        avatarUrl = friend.avatarUrl ?: previewFriend?.avatarUrl,
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = friend.name,
                                            style = MaterialTheme.typography.titleLarge,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        if (!friend.email.isNullOrBlank()) {
                                            Text(
                                                text = friend.email,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                            )
                                        }
                                        Text(
                                            text = if (friend.friendUserId != null) "Linked on Splitsy" else "Not yet linked",
                                            style = MaterialTheme.typography.labelMedium,
                                            color = if (friend.friendUserId != null) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }

                                if (payload.totalBalances.isEmpty()) {
                                    BalancePill(text = "All settled up across all groups", isPositive = null)
                                } else {
                                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                        payload.totalBalances.forEach { b ->
                                            val isPositive = b.amount > 0L
                                            val formatted = formatMoney(kotlin.math.abs(b.amount), b.currency, b.currencyCode)
                                            BalancePill(
                                                text = if (isPositive) "${friend.name} owes you $formatted" else "You owe ${friend.name} $formatted",
                                                isPositive = isPositive,
                                            )
                                        }
                                    }
                                }

                                FlowRow(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    if (directGroup != null) {
                                        Button(
                                            onClick = { onOpenGroup(directGroup.id) },
                                            shape = RoundedCornerShape(12.dp),
                                        ) {
                                            Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                                            Spacer(modifier = Modifier.size(6.dp))
                                            Text("1-on-1 Split", maxLines = 1, softWrap = false)
                                        }
                                    }
                                    if (!resolvedUpiId.isNullOrBlank()) {
                                        OutlinedButton(
                                            onClick = { showUpiSheet = true },
                                            shape = RoundedCornerShape(12.dp),
                                        ) {
                                            Icon(Icons.Rounded.QrCode2, contentDescription = null, modifier = Modifier.size(18.dp))
                                            Spacer(modifier = Modifier.size(4.dp))
                                            Text(if (primaryOwedBalance != null) "Pay UPI QR" else "UPI QR", maxLines = 1, softWrap = false)
                                        }
                                    }
                                    if (!friend.email.isNullOrBlank() && friend.friendUserId == null) {
                                        OutlinedButton(
                                            onClick = { if (!isSendingInvite) onSendInvite(friend.id) },
                                            enabled = !isSendingInvite,
                                            shape = RoundedCornerShape(12.dp),
                                        ) {
                                            Icon(Icons.Rounded.MailOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                                            Spacer(modifier = Modifier.size(4.dp))
                                            Text(if (isSendingInvite) "Sending..." else "Invite", maxLines = 1, softWrap = false)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Shared Groups Breakdown
                if (payload.sharedGroups.isNotEmpty()) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                            Text(
                                text = "Shared groups (${payload.sharedGroups.size})",
                                style = MaterialTheme.typography.titleMedium,
                                modifier = Modifier.padding(top = 4.dp),
                            )
                        }
                    }
                    items(payload.sharedGroups, key = { it.groupId }) { sg ->
                        val (pillText, isPositive) = when {
                            sg.netBalance > 0L -> "Owes you ${formatMoney(sg.netBalance, sg.currency, sg.currencyCode)}" to true
                            sg.netBalance < 0L -> "You owe ${formatMoney(-sg.netBalance, sg.currency, sg.currencyCode)}" to false
                            else -> "Settled up" to null
                        }
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                            SplityCard(
                                onClick = { onOpenGroup(sg.groupId) },
                                contentPadding = PaddingValues(14.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(MaterialTheme.colorScheme.primaryContainer),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Icon(
                                            imageVector = groupTypeIcon(sg.groupType),
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.onPrimaryContainer,
                                            modifier = Modifier.size(20.dp),
                                        )
                                    }
                                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        Text(
                                            text = sg.groupName,
                                            style = MaterialTheme.typography.titleMedium,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        BalancePill(text = pillText, isPositive = isPositive)
                                    }
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                                        contentDescription = "Open group",
                                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }
                        }
                    }
                }

                // Shared Group Transactions between you two
                if (sharedTransactions.isNotEmpty()) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                            Text(
                                text = "Shared group transactions (${sharedTransactions.size})",
                                style = MaterialTheme.typography.titleMedium,
                                modifier = Modifier.padding(top = 4.dp),
                            )
                        }
                    }
                    items(sharedTransactions, key = { "${it.groupId}-${it.id}" }) { tx ->
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                            SplityCard(
                                onClick = { onOpenGroup(tx.groupId) },
                                contentPadding = PaddingValues(14.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Text(
                                            text = tx.title,
                                            style = MaterialTheme.typography.titleMedium,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = "${tx.groupName} · ${tx.paidByName} paid · ${formatIsoDateShort(tx.expenseDate)}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    Column(horizontalAlignment = Alignment.End) {
                                        TnumText(
                                            text = formatMoney(tx.amount, tx.currency, tx.currencyCode),
                                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                        )
                                        val deltaText = if (tx.bilateralAmount > 0L) {
                                            "lent ${formatMoney(tx.bilateralAmount, tx.currency, tx.currencyCode)}"
                                        } else {
                                            "owe ${formatMoney(-tx.bilateralAmount, tx.currency, tx.currencyCode)}"
                                        }
                                        Text(
                                            text = deltaText,
                                            style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                                            color = if (tx.bilateralAmount > 0L) semantic.positive else semantic.negative,
                                            maxLines = 1,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // 1-on-1 Direct Expenses
                item {
                    AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                        Text(
                            text = "1-on-1 direct expenses (${payload.directExpenses.size})",
                            style = MaterialTheme.typography.titleMedium,
                            modifier = Modifier.padding(top = 4.dp),
                        )
                    }
                }

                if (payload.directExpenses.isEmpty()) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                            EmptyStateCard(
                                icon = Icons.Rounded.ReceiptLong,
                                title = "No 1-on-1 expenses yet",
                                subtitle = "Add a direct 1-on-1 expense with ${friend.name} outside of groups.",
                                actionLabel = if (directGroup != null) "Open 1-on-1 Split" else null,
                                onAction = if (directGroup != null) ({ onOpenGroup(directGroup.id) }) else null,
                            )
                        }
                    }
                } else if (directGroup != null) {
                    items(payload.directExpenses, key = { it.id }) { exp ->
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDetailWidth) {
                            SplityCard(
                                onClick = { onOpenGroup(directGroup.id) },
                                contentPadding = PaddingValues(14.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = exp.title,
                                            style = MaterialTheme.typography.titleMedium,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        Text(
                                            text = "${exp.paidBy.name} paid · ${formatIsoDateShort(exp.expenseDate)}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    TnumText(
                                        text = formatMoney(exp.amount, directGroup.currency, directGroup.currencyCode),
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (showUpiSheet) {
                val qrAmountMinor = when {
                    owedDirectMinor > 0 -> owedDirectMinor
                    primaryOwedBalance != null -> (-primaryOwedBalance.amount).toInt()
                    else -> null
                }
                val qrCurrencySymbol = directGroup?.currency ?: primaryOwedBalance?.currency ?: "₹"
                val qrCurrencyCode = directGroup?.currencyCode ?: primaryOwedBalance?.currencyCode ?: "INR"

                ModalBottomSheet(onDismissRequest = { showUpiSheet = false }) {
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
                        Text("Pay ${friend.name}", style = MaterialTheme.typography.titleLarge)
                        UpiPaymentQrCard(
                            payeeName = friend.name,
                            upiId = resolvedUpiId,
                            amountMinor = qrAmountMinor,
                            currencySymbol = qrCurrencySymbol,
                            currencyCode = qrCurrencyCode,
                            note = "Splitsy payment to ${friend.name}",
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

                        if (directGroup != null && payload.directBalance < 0L) {
                            val myPid = directGroup.participants.firstOrNull {
                                it.userId == friend.userId
                            }?.id ?: directGroup.participants.firstOrNull {
                                it.userId != friend.friendUserId
                            }?.id
                            val friendPid = directGroup.participants.firstOrNull {
                                it.id != myPid
                            }?.id

                            if (myPid != null && friendPid != null) {
                                SplitsyGradientButton(
                                    text = "I've Paid — Mark 1-on-1 Paid",
                                    icon = Icons.Rounded.Check,
                                    isLoading = isMarkingPaid,
                                    onClick = {
                                        if (isMarkingPaid) return@SplitsyGradientButton
                                        scope.launch {
                                            isMarkingPaid = true
                                            runCatching {
                                                apiClient.createExpense(
                                                    directGroup.id,
                                                    CreateExpenseRequest(
                                                        participantId = myPid,
                                                        expenseFormValues = ExpenseFormValuesPayload(
                                                            expenseDate = todayIsoDate(),
                                                            title = "Settlement",
                                                            category = 1,
                                                            amount = -payload.directBalance,
                                                            paidBy = myPid,
                                                            paidFor = listOf(
                                                                PaidForShareInput(
                                                                    participant = friendPid,
                                                                    shares = 1,
                                                                ),
                                                            ),
                                                            splitMode = "EVENLY",
                                                            saveDefaultSplittingOptions = false,
                                                            isReimbursement = true,
                                                            notes = "Paid via UPI",
                                                        ),
                                                    ),
                                                )
                                            }
                                                .onSuccess {
                                                    isMarkingPaid = false
                                                    showUpiSheet = false
                                                    onToast("Payment marked as paid!")
                                                    load(refresh = true)
                                                }
                                                .onFailure { err ->
                                                    isMarkingPaid = false
                                                    onToast(err.message ?: "Failed to record payment")
                                                }
                                        }
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
