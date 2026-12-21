package app.splity.android.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import app.splity.android.core.formatMoney
import app.splity.android.data.model.FriendDto
import app.splity.android.data.model.GroupSummaryDto
import app.splity.android.ui.theme.LocalSplityColors
import app.splity.android.ui.theme.SplitsyBrandGradient
import app.splity.android.ui.theme.SplitsyOrange
import app.splity.android.ui.theme.SplitsyPink
import app.splity.android.ui.theme.SplitsySpectrumColors
import app.splity.android.ui.theme.SplitsyTeal
import app.splity.android.ui.theme.SplitsyViolet
import app.splity.android.ui.theme.SplitsyVioletBright
import kotlinx.coroutines.delay
import kotlin.math.abs

private val GROUP_SYNC_STEPS = listOf(
    "Gathering group expenses...",
    "Balancing member shares...",
    "Simplifying settlements...",
)

private val FRIEND_SYNC_STEPS = listOf(
    "Checking 1-on-1 ledger...",
    "Scanning shared groups...",
    "Calculating net balance...",
)

private val SPLITSY_TIPS = listOf(
    "Tap any balance card to settle up via instant UPI QR",
    "Simplify Debts turns messy group IOUs into minimal transfers",
    "Star frequent groups on Home to keep them pre-synced for instant open",
    "Split bills evenly, by exact amounts, percentages, or custom shares",
)

@Composable
fun rememberSplitsyShimmerBrush(): Brush {
    val isDark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val transition = rememberInfiniteTransition(label = "splitsy_shimmer")
    val shift by transition.animateFloat(
        initialValue = -300f,
        targetValue = 1100f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1250, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "shimmer_shift",
    )

    val base = if (isDark) Color(0xFF211D3A) else Color(0xFFECE9FA)
    val highlight = if (isDark) Color(0xFF342D59) else Color(0xFFFAF9FF)
    val tint = if (isDark) SplitsyVioletBright.copy(alpha = 0.22f) else SplitsyViolet.copy(alpha = 0.12f)

    return Brush.linearGradient(
        colors = listOf(base, tint, highlight, tint, base),
        start = Offset(shift, shift * 0.45f),
        end = Offset(shift + 380f, shift * 0.45f + 220f),
    )
}

@Composable
fun ShimmerBox(
    modifier: Modifier = Modifier,
    brush: Brush = rememberSplitsyShimmerBrush(),
    shape: Shape = RoundedCornerShape(10.dp),
) {
    Box(
        modifier = modifier
            .clip(shape)
            .background(brush),
    )
}

/**
 * Smooth comet-style spectrum progress ribbon replacing generic Android spinners.
 */
@Composable
fun SplitsySpectrumProgressRibbon(
    modifier: Modifier = Modifier,
    height: Dp = 5.dp,
) {
    val isDark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val trackColor = if (isDark) Color(0xFF242040) else Color(0xFFEDE9FE)
    val transition = rememberInfiniteTransition(label = "spectrum_ribbon")
    val progress by transition.animateFloat(
        initialValue = -0.35f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1350, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "ribbon_offset",
    )

    BoxWithConstraints(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(999.dp))
            .background(trackColor),
    ) {
        val density = LocalDensity.current
        val widthPx = with(density) { maxWidth.toPx() }
        val pillWidth = maxWidth * 0.42f
        Box(
            modifier = Modifier
                .width(pillWidth)
                .fillMaxHeight()
                .graphicsLayer { translationX = widthPx * progress }
                .clip(RoundedCornerShape(999.dp))
                .background(Brush.horizontalGradient(SplitsySpectrumColors)),
        )
    }
}

/**
 * Interactive ledger sync status card with animated step ticker and tap-to-cycle Splitsy tips
 * so users always see useful context during cold network fetches.
 */
@Composable
fun LedgerSyncBannerCard(
    steps: List<String>,
    modifier: Modifier = Modifier,
) {
    var stepIdx by remember(steps) { mutableIntStateOf(0) }
    var tipIdx by remember { mutableIntStateOf(0) }

    LaunchedEffect(steps) {
        while (true) {
            delay(1350)
            stepIdx = (stepIdx + 1) % steps.size
        }
    }

    LaunchedEffect(Unit) {
        while (true) {
            delay(3400)
            tipIdx = (tipIdx + 1) % SPLITSY_TIPS.size
        }
    }

    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.985f else 1f,
        animationSpec = spring(dampingRatio = 0.7f, stiffness = 480f),
        label = "tip_card_scale",
    )

    SplityCard(modifier = modifier) {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(Brush.linearGradient(SplitsyBrandGradient)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.AutoAwesome,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(18.dp),
                    )
                }

                Column(modifier = Modifier.weight(1f)) {
                    AnimatedContent(
                        targetState = steps[stepIdx],
                        transitionSpec = {
                            (slideInVertically { it / 2 } + fadeIn(tween(240)))
                                .togetherWith(slideOutVertically { -it / 2 } + fadeOut(tween(180)))
                        },
                        label = "sync_step_ticker",
                    ) { label ->
                        Text(
                            text = label,
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Text(
                        text = "Fetching latest balances & activity",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }

            SplitsySpectrumProgressRibbon()

            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .scale(scale)
                    .clickable(
                        interactionSource = interactionSource,
                        indication = null,
                        onClick = { tipIdx = (tipIdx + 1) % SPLITSY_TIPS.size },
                    ),
                shape = RoundedCornerShape(14.dp),
                color = MaterialTheme.colorScheme.surfaceContainerLow,
                border = BorderStroke(1.dp, LocalSplityColors.current.subtleBorder),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Lightbulb,
                        contentDescription = null,
                        tint = SplitsyOrange,
                        modifier = Modifier.size(18.dp),
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        AnimatedContent(
                            targetState = SPLITSY_TIPS[tipIdx],
                            transitionSpec = {
                                fadeIn(tween(260)).togetherWith(fadeOut(tween(180)))
                            },
                            label = "splitsy_tip_text",
                        ) { tip ->
                            Text(
                                text = tip,
                                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                                color = MaterialTheme.colorScheme.onSurface,
                            )
                        }
                        Text(
                            text = "Tap for next tip",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.75f),
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun GroupDetailLoadingView(
    previewGroup: GroupSummaryDto?,
    avatarByUserId: Map<String, String> = emptyMap(),
    contentPadding: PaddingValues,
    maxDetailWidth: Dp,
) {
    val shimmer = rememberSplitsyShimmerBrush()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = contentPadding,
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (previewGroup != null) {
            item {
                AdaptiveCenteredBox(maxWidth = maxDetailWidth) {
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(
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
                                        imageVector = groupTypeIcon(previewGroup.groupType),
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.onPrimaryContainer,
                                        modifier = Modifier.size(24.dp),
                                    )
                                }
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = previewGroup.name,
                                        style = MaterialTheme.typography.titleLarge,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = "${groupTypeLabel(previewGroup.groupType)} · ${previewGroup.participantCount} members · ${previewGroup.currencyCode ?: previewGroup.currency}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }

                            val myBal = previewGroup.myBalance
                            if (myBal != null) {
                                val label = when {
                                    myBal > 0L -> "You are owed ${formatMoney(myBal, previewGroup.currency, previewGroup.currencyCode)}"
                                    myBal < 0L -> "You owe ${formatMoney(-myBal, previewGroup.currency, previewGroup.currencyCode)}"
                                    else -> "You're settled up"
                                }
                                BalancePill(
                                    text = label,
                                    isPositive = when {
                                        myBal > 0L -> true
                                        myBal < 0L -> false
                                        else -> null
                                    },
                                )
                            }

                            if (previewGroup.participants.isNotEmpty()) {
                                FlowRow(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    previewGroup.participants.take(6).forEach { member ->
                                        Surface(
                                            shape = RoundedCornerShape(999.dp),
                                            color = MaterialTheme.colorScheme.surfaceContainerLow,
                                            border = BorderStroke(1.dp, LocalSplityColors.current.subtleBorder),
                                        ) {
                                            Row(
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(5.dp),
                                            ) {
                                                AvatarBadge(
                                                    name = member.name,
                                                    size = 18.dp,
                                                    avatarUrl = member.userId?.let { avatarByUserId[it] },
                                                )
                                                Text(
                                                    text = member.name,
                                                    style = MaterialTheme.typography.labelSmall,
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
                }
            }
        }

        item {
            AdaptiveCenteredBox(maxWidth = maxDetailWidth) {
                LedgerSyncBannerCard(steps = GROUP_SYNC_STEPS)
            }
        }

        items(3) { idx ->
            AdaptiveCenteredBox(maxWidth = maxDetailWidth) {
                SplityCard {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        ShimmerBox(
                            modifier = Modifier.size(42.dp),
                            brush = shimmer,
                            shape = RoundedCornerShape(13.dp),
                        )
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(7.dp),
                        ) {
                            ShimmerBox(
                                modifier = Modifier
                                    .fillMaxWidth(if (idx == 1) 0.58f else 0.72f)
                                    .height(14.dp),
                                brush = shimmer,
                            )
                            ShimmerBox(
                                modifier = Modifier
                                    .fillMaxWidth(0.45f)
                                    .height(11.dp),
                                brush = shimmer,
                            )
                        }
                        ShimmerBox(
                            modifier = Modifier
                                .width(64.dp)
                                .height(24.dp),
                            brush = shimmer,
                            shape = RoundedCornerShape(999.dp),
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun FriendDetailLoadingView(
    previewFriend: FriendDto?,
    contentPadding: PaddingValues,
    maxDetailWidth: Dp,
) {
    val shimmer = rememberSplitsyShimmerBrush()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = contentPadding,
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (previewFriend != null) {
            item {
                AdaptiveCenteredBox(maxWidth = maxDetailWidth) {
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                AvatarBadge(
                                    name = previewFriend.name,
                                    size = 54.dp,
                                    avatarUrl = previewFriend.avatarUrl,
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = previewFriend.name,
                                        style = MaterialTheme.typography.titleLarge,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    if (!previewFriend.email.isNullOrBlank()) {
                                        Text(
                                            text = previewFriend.email,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    Text(
                                        text = if (previewFriend.friendUserId != null) "Linked on Splitsy" else "Not yet linked",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (previewFriend.friendUserId != null) {
                                            MaterialTheme.colorScheme.primary
                                        } else {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        },
                                    )
                                }
                            }
                            if (previewFriend.directBalances.isNotEmpty()) {
                                FlowRow(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    previewFriend.directBalances.forEach { b ->
                                        val isPos = b.amount > 0L
                                        val formatted = formatMoney(abs(b.amount), b.currency, b.currencyCode)
                                        BalancePill(
                                            text = if (isPos) "Owes you $formatted" else "You owe $formatted",
                                            isPositive = isPos,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        item {
            AdaptiveCenteredBox(maxWidth = maxDetailWidth) {
                LedgerSyncBannerCard(steps = FRIEND_SYNC_STEPS)
            }
        }

        items(3) { idx ->
            AdaptiveCenteredBox(maxWidth = maxDetailWidth) {
                SplityCard {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        ShimmerBox(
                            modifier = Modifier.size(40.dp),
                            brush = shimmer,
                            shape = CircleShape,
                        )
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(7.dp),
                        ) {
                            ShimmerBox(
                                modifier = Modifier
                                    .fillMaxWidth(if (idx == 0) 0.65f else 0.52f)
                                    .height(14.dp),
                                brush = shimmer,
                            )
                            ShimmerBox(
                                modifier = Modifier
                                    .fillMaxWidth(0.38f)
                                    .height(11.dp),
                                brush = shimmer,
                            )
                        }
                        ShimmerBox(
                            modifier = Modifier
                                .width(58.dp)
                                .height(22.dp),
                            brush = shimmer,
                            shape = RoundedCornerShape(999.dp),
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun ExpenseSheetLoadingView() {
    val shimmer = rememberSplitsyShimmerBrush()
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp)
            .padding(bottom = 28.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.Top,
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                ShimmerBox(modifier = Modifier.fillMaxWidth(0.68f).height(22.dp), brush = shimmer)
                ShimmerBox(modifier = Modifier.fillMaxWidth(0.44f).height(13.dp), brush = shimmer)
            }
            ShimmerBox(
                modifier = Modifier.width(84.dp).height(26.dp),
                brush = shimmer,
                shape = RoundedCornerShape(10.dp),
            )
        }

        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ShimmerBox(
                modifier = Modifier.weight(1f).height(40.dp),
                brush = shimmer,
                shape = RoundedCornerShape(12.dp),
            )
            ShimmerBox(
                modifier = Modifier.weight(1f).height(40.dp),
                brush = shimmer,
                shape = RoundedCornerShape(12.dp),
            )
        }

        HorizontalDivider(color = LocalSplityColors.current.subtleBorder)
        SplitsySpectrumProgressRibbon(height = 4.dp)

        repeat(3) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                ShimmerBox(modifier = Modifier.size(32.dp), brush = shimmer, shape = CircleShape)
                ShimmerBox(modifier = Modifier.weight(1f).height(14.dp), brush = shimmer)
                ShimmerBox(modifier = Modifier.width(56.dp).height(16.dp), brush = shimmer)
            }
        }
    }
}

@Composable
fun CreativeSplashLoadingScreen(message: String = "Loading Splitsy...") {
    val isDark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val transition = rememberInfiniteTransition(label = "creative_splash")
    val pulse by transition.animateFloat(
        initialValue = 0.94f,
        targetValue = 1.05f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1000, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "logo_pulse",
    )
    val auraScale by transition.animateFloat(
        initialValue = 0.88f,
        targetValue = 1.18f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "aura_scale",
    )

    var tipIdx by remember { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(3000)
            tipIdx = (tipIdx + 1) % SPLITSY_TIPS.size
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .safeDrawingPadding()
            .padding(24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            Box(
                modifier = Modifier.size(124.dp),
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .size(116.dp)
                        .scale(auraScale)
                        .clip(CircleShape)
                        .background(
                            Brush.radialGradient(
                                colors = listOf(
                                    SplitsyViolet.copy(alpha = if (isDark) 0.34f else 0.18f),
                                    SplitsyPink.copy(alpha = if (isDark) 0.20f else 0.10f),
                                    Color.Transparent,
                                ),
                            ),
                        ),
                )
                Box(
                    modifier = Modifier
                        .size(88.dp)
                        .clip(CircleShape)
                        .background(
                            Brush.radialGradient(
                                colors = listOf(
                                    SplitsyTeal.copy(alpha = if (isDark) 0.22f else 0.12f),
                                    Color.Transparent,
                                ),
                            ),
                        ),
                )
                SplitsyLogoMark(
                    size = 68.dp,
                    modifier = Modifier.scale(pulse),
                )
            }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = message,
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.onBackground,
                    textAlign = TextAlign.Center,
                )
                SplitsySpectrumProgressRibbon(
                    modifier = Modifier.width(180.dp),
                    height = 5.dp,
                )
            }

            Surface(
                shape = RoundedCornerShape(16.dp),
                color = MaterialTheme.colorScheme.surfaceContainerLow,
                border = BorderStroke(1.dp, LocalSplityColors.current.subtleBorder),
                modifier = Modifier.padding(top = 8.dp),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Lightbulb,
                        contentDescription = null,
                        tint = SplitsyOrange,
                        modifier = Modifier.size(16.dp),
                    )
                    AnimatedContent(
                        targetState = SPLITSY_TIPS[tipIdx],
                        transitionSpec = {
                            fadeIn(tween(260)).togetherWith(fadeOut(tween(180)))
                        },
                        label = "splash_tip",
                    ) { tip ->
                        Text(
                            text = tip,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}
