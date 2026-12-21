package app.splity.android.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Archive
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.GroupAdd
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.StarOutline
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.splity.android.core.formatMoney
import app.splity.android.data.model.AuthenticatedUser
import app.splity.android.data.model.FriendDto
import app.splity.android.data.model.GroupSummaryDto
import app.splity.android.ui.components.AdaptiveCenteredBox
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.BalancePill
import app.splity.android.ui.components.EmptyStateCard
import app.splity.android.ui.components.SplitsyLogoMark
import app.splity.android.ui.components.SplitsySpectrumBar
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.TnumText
import app.splity.android.ui.components.TopStatusBarScrim
import app.splity.android.ui.components.groupTypeIcon
import app.splity.android.ui.components.groupTypeLabel
import app.splity.android.ui.components.horizontalFadingEdge
import app.splity.android.ui.components.rememberAdaptiveMetrics
import app.splity.android.ui.components.rememberSafeLazyPadding
import app.splity.android.ui.theme.LocalSplityColors
import app.splity.android.ui.theme.SplitsyAmber
import app.splity.android.ui.theme.SplitsyHeroGradient

private enum class GroupFilter(val label: String) {
    ALL("Active"),
    STARRED("Starred"),
    OWED("Owed to you"),
    OWE("You owe"),
    ARCHIVED("Archived"),
}

private data class CurrencyBalanceSummary(
    val symbol: String,
    val code: String,
    var owedToYou: Long = 0L,
    var youOwe: Long = 0L,
) {
    val net: Long get() = owedToYou - youOwe
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun HomeScreen(
    outerPadding: PaddingValues = PaddingValues(0.dp),
    user: AuthenticatedUser?,
    groups: List<GroupSummaryDto>,
    friends: List<FriendDto> = emptyList(),
    busyGroupIds: Set<String> = emptySet(),
    isRefreshing: Boolean,
    error: String?,
    onRefresh: () -> Unit,
    onOpenGroup: (String) -> Unit,
    onQuickSplit: () -> Unit,
    onCreateGroup: () -> Unit,
    onAddFriend: () -> Unit,
    onOpenAccount: () -> Unit = {},
    onToggleStar: (GroupSummaryDto) -> Unit,
    onToggleArchive: (GroupSummaryDto) -> Unit,
) {
    val adaptive = rememberAdaptiveMetrics()
    val pullState = rememberPullToRefreshState()

    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf(GroupFilter.ALL) }
    var showJoinDialog by remember { mutableStateOf(false) }
    var joinInput by remember { mutableStateOf("") }

    val activeGroups = remember(groups) { groups.filter { !it.isArchived } }
    val filteredGroups = remember(groups, searchQuery, selectedFilter) {
        groups.filter { group ->
            val matchesSearch = searchQuery.isBlank() ||
                group.name.contains(searchQuery, ignoreCase = true) ||
                group.participants.any { it.name.contains(searchQuery, ignoreCase = true) }
            val matchesFilter = when (selectedFilter) {
                GroupFilter.ALL -> !group.isArchived
                GroupFilter.STARRED -> !group.isArchived && group.isStarred
                GroupFilter.OWED -> !group.isArchived && (group.myBalance ?: 0L) > 0L
                GroupFilter.OWE -> !group.isArchived && (group.myBalance ?: 0L) < 0L
                GroupFilter.ARCHIVED -> group.isArchived
            }
            matchesSearch && matchesFilter
        }.sortedByDescending { it.isStarred }
    }

    val currencySummaries = remember(activeGroups, friends) {
        val byCurrency = linkedMapOf<String, CurrencyBalanceSummary>()
        val seenGroupIds = mutableSetOf<String>()

        fun addEntry(symbol: String, code: String?, amount: Long) {
            if (amount == 0L) return
            val normCode = code?.trim()?.uppercase()?.takeIf { it.isNotEmpty() } ?: symbol
            val summary = byCurrency.getOrPut(normCode) {
                CurrencyBalanceSummary(symbol = symbol, code = normCode)
            }
            if (amount > 0L) summary.owedToYou += amount else summary.youOwe += -amount
        }

        activeGroups.forEach { group ->
            seenGroupIds.add(group.id)
            addEntry(group.currency, group.currencyCode, group.myBalance ?: 0L)
        }

        friends.forEach { friend ->
            val directId = friend.directGroupId
            if (directId != null && seenGroupIds.add(directId)) {
                friend.directBalances.forEach { b ->
                    addEntry(b.currency, b.currencyCode, b.amount)
                }
            }
        }

        byCurrency.values.toList()
    }

    val primaryCurrencyGroup = activeGroups.firstOrNull()
    val primarySummary = currencySummaries.firstOrNull { it.owedToYou > 0L || it.youOwe > 0L }
    val primarySymbol = primarySummary?.symbol ?: primaryCurrencyGroup?.currency ?: "₹"
    val primaryCode = primarySummary?.code ?: primaryCurrencyGroup?.currencyCode ?: "INR"

    val totalOwedToYou = primarySummary?.owedToYou ?: 0L
    val totalYouOwe = primarySummary?.youOwe ?: 0L
    val netBalance = totalOwedToYou - totalYouOwe
    val extraCurrencies = currencySummaries.filter { it !== primarySummary && (it.owedToYou > 0L || it.youOwe > 0L) }

    val lazyPadding = rememberSafeLazyPadding(
        outerPadding = outerPadding,
        horizontal = adaptive.screenHorizontalPadding,
        extraTop = 10.dp,
        extraBottom = 96.dp,
    )

    Box(modifier = Modifier.fillMaxSize()) {
        PullToRefreshBox(
            isRefreshing = isRefreshing,
            onRefresh = onRefresh,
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
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                item {
                    AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                        val greetingName = user?.fullName?.split(" ")?.firstOrNull()
                            ?: user?.email?.substringBefore("@")
                            ?: "there"
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "Hey, $greetingName",
                                        style = MaterialTheme.typography.headlineMedium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = "${activeGroups.size} active group${if (activeGroups.size == 1) "" else "s"}",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    SplitsyLogoMark(size = 38.dp, showFrame = true)
                                    AvatarBadge(
                                        name = user?.fullName ?: user?.email ?: "Me",
                                        size = 40.dp,
                                        avatarUrl = user?.avatarUrl,
                                        modifier = Modifier.clickable(onClick = onOpenAccount),
                                    )
                                }
                            }
                            SplitsySpectrumBar()
                        }
                    }
                }

                // Net Balance Hero Card (adapts horizontally on wide/landscape screens)
                item {
                    AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(24.dp))
                                .background(Brush.linearGradient(SplitsyHeroGradient))
                                .padding(if (adaptive.isCompactWidth) 16.dp else 20.dp),
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                if (adaptive.isMediumOrExpandedWidth) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                                    ) {
                                        Column(
                                            modifier = Modifier.weight(1f),
                                            verticalArrangement = Arrangement.spacedBy(4.dp),
                                        ) {
                                            Text(
                                                text = when {
                                                    netBalance > 0 -> "Overall, you are owed"
                                                    netBalance < 0 -> "Overall, you owe"
                                                    else -> "Overall balance"
                                                },
                                                style = MaterialTheme.typography.labelLarge,
                                                color = Color.White.copy(alpha = 0.88f),
                                            )
                                            TnumText(
                                                text = if (netBalance == 0L) "All settled up" else formatMoney(kotlin.math.abs(netBalance), primarySymbol, primaryCode),
                                                style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.ExtraBold),
                                                color = Color.White,
                                            )
                                        }
                                        Row(
                                            modifier = Modifier.weight(1f),
                                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                                        ) {
                                            HeroStatTile(
                                                label = "Owed to you",
                                                amount = formatMoney(totalOwedToYou, primarySymbol, primaryCode),
                                                modifier = Modifier.weight(1f),
                                            )
                                            HeroStatTile(
                                                label = "You owe",
                                                amount = formatMoney(totalYouOwe, primarySymbol, primaryCode),
                                                modifier = Modifier.weight(1f),
                                            )
                                        }
                                    }
                                } else {
                                    Text(
                                        text = when {
                                            netBalance > 0 -> "Overall, you are owed"
                                            netBalance < 0 -> "Overall, you owe"
                                            else -> "Overall balance"
                                        },
                                        style = MaterialTheme.typography.labelLarge,
                                        color = Color.White.copy(alpha = 0.88f),
                                    )
                                    TnumText(
                                        text = if (netBalance == 0L) "All settled up" else formatMoney(kotlin.math.abs(netBalance), primarySymbol, primaryCode),
                                        style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.ExtraBold),
                                        color = Color.White,
                                    )
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        HeroStatTile(
                                            label = "Owed to you",
                                            amount = formatMoney(totalOwedToYou, primarySymbol, primaryCode),
                                            modifier = Modifier.weight(1f),
                                        )
                                        HeroStatTile(
                                            label = "You owe",
                                            amount = formatMoney(totalYouOwe, primarySymbol, primaryCode),
                                            modifier = Modifier.weight(1f),
                                        )
                                    }
                                }

                                if (extraCurrencies.isNotEmpty()) {
                                    val currencyScroll = rememberScrollState()
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .horizontalFadingEdge(currencyScroll)
                                            .horizontalScroll(currencyScroll),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        extraCurrencies.forEach { extra ->
                                            val prefix = when {
                                                extra.net > 0L -> "+"
                                                extra.net < 0L -> "-"
                                                else -> ""
                                            }
                                            Surface(
                                                shape = RoundedCornerShape(999.dp),
                                                color = Color.White.copy(alpha = 0.20f),
                                            ) {
                                                Text(
                                                    text = "${extra.code}: $prefix${formatMoney(kotlin.math.abs(extra.net), extra.symbol, extra.code)}",
                                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                                    color = Color.White,
                                                    maxLines = 1,
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // One-time phone setup prompt for existing accounts missing a phone number
                if (user != null && user.phoneNumber.isNullOrBlank()) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            Surface(
                                onClick = onOpenAccount,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(18.dp),
                                color = SplitsyAmber.copy(alpha = 0.14f),
                                border = BorderStroke(1.dp, SplitsyAmber.copy(alpha = 0.45f)),
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Phone,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.tertiary,
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Add your phone number",
                                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                        )
                                        Text(
                                            text = "One-time setup so you can also sign in with your mobile number.",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                    Text(
                                        text = "Set up",
                                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                        color = MaterialTheme.colorScheme.primary,
                                    )
                                }
                            }
                        }
                    }
                }

                // Quick Actions (soft fading horizontal edges)
                item {
                    AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                        val actionsScroll = rememberScrollState()
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalFadingEdge(actionsScroll)
                                .horizontalScroll(actionsScroll),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            QuickActionPill(
                                icon = Icons.Rounded.Bolt,
                                label = "Quick Split",
                                highlighted = true,
                                onClick = onQuickSplit,
                            )
                            QuickActionPill(
                                icon = Icons.Rounded.GroupAdd,
                                label = "New Group",
                                onClick = onCreateGroup,
                            )
                            QuickActionPill(
                                icon = Icons.Rounded.PersonAdd,
                                label = "Add Friend",
                                onClick = onAddFriend,
                            )
                            QuickActionPill(
                                icon = Icons.Rounded.Link,
                                label = "Join by Link",
                                onClick = { showJoinDialog = true },
                            )
                        }
                    }
                }

                if (!error.isNullOrBlank()) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            SplityCard {
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(
                                        text = "Connection issue",
                                        style = MaterialTheme.typography.titleMedium,
                                        color = MaterialTheme.colorScheme.error,
                                    )
                                    Text(
                                        text = error,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                    OutlinedButton(onClick = onRefresh) {
                                        Text("Retry")
                                    }
                                }
                            }
                        }
                    }
                }

                // Search & Filter Chips
                item {
                    AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedTextField(
                                value = searchQuery,
                                onValueChange = { searchQuery = it },
                                placeholder = { Text("Search groups or members...") },
                                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(16.dp),
                            )
                            val filterScroll = rememberScrollState()
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalFadingEdge(filterScroll)
                                    .horizontalScroll(filterScroll),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                GroupFilter.entries.forEach { filter ->
                                    FilterChip(
                                        selected = selectedFilter == filter,
                                        onClick = { selectedFilter = filter },
                                        label = { Text(filter.label, maxLines = 1, softWrap = false) },
                                    )
                                }
                            }
                        }
                    }
                }

                if (filteredGroups.isEmpty()) {
                    item {
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            EmptyStateCard(
                                icon = Icons.Rounded.Groups,
                                title = if (groups.isEmpty()) "No groups yet" else "No matching groups",
                                subtitle = if (groups.isEmpty()) {
                                    "Create a group for a trip, flat, or outing and start splitting expenses."
                                } else {
                                    "Try clearing your search or switching the filter chip above."
                                },
                                actionLabel = if (groups.isEmpty()) "Create your first group" else null,
                                onAction = if (groups.isEmpty()) onCreateGroup else null,
                            )
                        }
                    }
                } else if (adaptive.isTwoColumnGrid) {
                    val rows = filteredGroups.chunked(2)
                    items(rows, key = { row -> row.joinToString("-") { it.id } }) { rowGroups ->
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                rowGroups.forEach { group ->
                                    Box(modifier = Modifier.weight(1f)) {
                                        GroupCard(
                                            group = group,
                                            onClick = { onOpenGroup(group.id) },
                                            onToggleStar = { onToggleStar(group) },
                                            onToggleArchive = { onToggleArchive(group) },
                                        )
                                    }
                                }
                                if (rowGroups.size == 1) {
                                    Spacer(modifier = Modifier.weight(1f))
                                }
                            }
                        }
                    }
                } else {
                    items(filteredGroups, key = { it.id }) { group ->
                        AdaptiveCenteredBox(maxWidth = adaptive.maxDashboardWidth) {
                            GroupCard(
                                group = group,
                                isBusy = group.id in busyGroupIds,
                                onClick = { onOpenGroup(group.id) },
                                onToggleStar = { onToggleStar(group) },
                                onToggleArchive = { onToggleArchive(group) },
                            )
                        }
                    }
                }
            }
        }

        TopStatusBarScrim()
    }

    if (showJoinDialog) {
        AlertDialog(
            onDismissRequest = { showJoinDialog = false },
            title = { Text("Open Group by Link or ID") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Paste a Splitsy group link (e.g. https://splitsy.pethiya.com/groups/abc123) or group ID.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    OutlinedTextField(
                        value = joinInput,
                        onValueChange = { joinInput = it },
                        placeholder = { Text("Group URL or ID") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val extracted = extractGroupId(joinInput)
                        if (extracted != null) {
                            showJoinDialog = false
                            joinInput = ""
                            onOpenGroup(extracted)
                        }
                    },
                    enabled = extractGroupId(joinInput) != null,
                ) {
                    Text("Open Group")
                }
            },
            dismissButton = {
                TextButton(onClick = { showJoinDialog = false }) {
                    Text("Cancel")
                }
            },
        )
    }
}

@Composable
private fun HeroStatTile(
    label: String,
    amount: String,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        color = Color.White.copy(alpha = 0.18f),
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = Color.White.copy(alpha = 0.84f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            TnumText(
                text = amount,
                style = MaterialTheme.typography.titleMedium,
                color = Color.White,
            )
        }
    }
}

@Composable
private fun QuickActionPill(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    highlighted: Boolean = false,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = if (highlighted) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surface,
        tonalElevation = if (highlighted) 2.dp else 1.dp,
        border = if (highlighted) null else BorderStroke(1.dp, LocalSplityColors.current.subtleBorder),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                modifier = Modifier.size(18.dp),
                tint = if (highlighted) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.primary,
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelLarge,
                color = if (highlighted) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun GroupCard(
    group: GroupSummaryDto,
    isBusy: Boolean = false,
    onClick: () -> Unit,
    onToggleStar: () -> Unit,
    onToggleArchive: () -> Unit,
) {
    val balance = group.myBalance
    val (pillText, isPositive) = when {
        balance == null -> "Claim name" to null
        balance > 0L -> "Owed ${formatMoney(balance, group.currency, group.currencyCode)}" to true
        balance < 0L -> "Owe ${formatMoney(-balance, group.currency, group.currencyCode)}" to false
        else -> "Settled up" to null
    }

    SplityCard(onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(46.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(MaterialTheme.colorScheme.primaryContainer),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = groupTypeIcon(group.groupType),
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                    modifier = Modifier.size(22.dp),
                )
            }

            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    text = group.name,
                    style = MaterialTheme.typography.titleMedium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = "${groupTypeLabel(group.groupType)} · ${group.participantCount} members · ${group.expenseCount} expenses",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(modifier = Modifier.height(2.dp))
                BalancePill(text = pillText, isPositive = isPositive)
            }

            Column(horizontalAlignment = Alignment.End) {
                IconButton(onClick = onToggleStar, enabled = !isBusy, modifier = Modifier.size(36.dp)) {
                    Icon(
                        imageVector = if (group.isStarred) Icons.Rounded.Star else Icons.Rounded.StarOutline,
                        contentDescription = "Star group",
                        tint = if (group.isStarred) Color(0xFFF59E0B) else MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                IconButton(onClick = onToggleArchive, enabled = !isBusy, modifier = Modifier.size(36.dp)) {
                    Icon(
                        imageVector = Icons.Rounded.Archive,
                        contentDescription = if (group.isArchived) "Unarchive" else "Archive",
                        tint = if (group.isArchived) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f),
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
        }
    }
}

private fun extractGroupId(raw: String): String? {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return null
    val regex = Regex("/groups/([^/?#]+)")
    val match = regex.find(trimmed)
    return (match?.groupValues?.getOrNull(1) ?: trimmed).takeIf { it.isNotBlank() && !it.contains(" ") }
}
