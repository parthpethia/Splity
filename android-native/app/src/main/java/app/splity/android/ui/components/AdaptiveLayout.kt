package app.splity.android.ui.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

@Immutable
data class SplityAdaptiveMetrics(
    val widthDp: Int,
    val heightDp: Int,
    val fontScale: Float,
) {
    val isCompactWidth: Boolean get() = widthDp < 380
    val isMediumOrExpandedWidth: Boolean get() = widthDp >= 600
    val isTwoColumnGrid: Boolean get() = widthDp >= 680
    val isWideSplitPane: Boolean get() = widthDp >= 640
    val isLandscapeCompactHeight: Boolean get() = heightDp < 500 && widthDp > heightDp
    val useNavigationRail: Boolean get() = widthDp >= 600

    val screenHorizontalPadding: Dp
        get() = when {
            widthDp < 360 -> 12.dp
            widthDp < 600 -> 16.dp
            widthDp < 840 -> 24.dp
            else -> 32.dp
        }

    val maxFormWidth: Dp get() = 680.dp
    val maxDetailWidth: Dp get() = 840.dp
    val maxDashboardWidth: Dp get() = 980.dp
}

@Composable
fun rememberAdaptiveMetrics(): SplityAdaptiveMetrics {
    val config = LocalConfiguration.current
    val density = LocalDensity.current
    return SplityAdaptiveMetrics(
        widthDp = config.screenWidthDp,
        heightDp = config.screenHeightDp,
        fontScale = density.fontScale,
    )
}

/**
 * Centers content inside wide screens (tablets, foldables, landscape) at a comfortable
 * reading/interaction measure so cards and forms never look stretched across edge-to-edge wide panels.
 */
@Composable
fun AdaptiveCenteredBox(
    maxWidth: Dp,
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit,
) {
    Box(
        modifier = modifier.fillMaxWidth(),
        contentAlignment = Alignment.TopCenter,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = maxWidth),
            content = content,
        )
    }
}

/**
 * Applies a soft alpha fade on horizontal scroll edges whenever there is clipped overflow
 * content, eliminating harsh vertical slicing at card or padding boundaries.
 */
fun Modifier.horizontalFadingEdge(
    scrollState: ScrollState,
    edgeWidth: Dp = 20.dp,
): Modifier = composed {
    if (!scrollState.canScrollBackward && !scrollState.canScrollForward) {
        return@composed this
    }
    val edgePx = with(LocalDensity.current) { edgeWidth.toPx() }
    this
        .graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen)
        .drawWithContent {
            drawContent()
            val w = size.width
            if (w <= 0f || edgePx <= 0f) return@drawWithContent
            val fadeW = edgePx.coerceAtMost(w * 0.2f)
            if (scrollState.canScrollBackward) {
                drawRect(
                    brush = Brush.horizontalGradient(
                        colors = listOf(Color.Transparent, Color.Black),
                        startX = 0f,
                        endX = fadeW,
                    ),
                    topLeft = Offset.Zero,
                    size = Size(fadeW, size.height),
                    blendMode = BlendMode.DstIn,
                )
            }
            if (scrollState.canScrollForward) {
                drawRect(
                    brush = Brush.horizontalGradient(
                        colors = listOf(Color.Black, Color.Transparent),
                        startX = w - fadeW,
                        endX = w,
                    ),
                    topLeft = Offset(w - fadeW, 0f),
                    size = Size(fadeW, size.height),
                    blendMode = BlendMode.DstIn,
                )
            }
        }
}

/**
 * Softly feathers scrolled content passing underneath the system status bar so status icons
 * remain legible without a harsh horizontal clip line cutting cards in half.
 */
@Composable
fun TopStatusBarScrim(modifier: Modifier = Modifier) {
    val bg = MaterialTheme.colorScheme.background
    Column(
        modifier = modifier
            .fillMaxWidth(),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(bg.copy(alpha = 0.92f))
                .statusBarsPadding(),
        )
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(14.dp)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            bg.copy(alpha = 0.92f),
                            bg.copy(alpha = 0.45f),
                            Color.Transparent,
                        ),
                    ),
                ),
        )
    }
}

/**
 * Combines safe Scaffold insets with comfortable screen padding so scroll containers bleed
 * smoothly under system bars and display cutouts instead of clipping abruptly.
 */
@Composable
fun rememberSafeLazyPadding(
    outerPadding: PaddingValues,
    horizontal: Dp,
    extraTop: Dp = 12.dp,
    extraBottom: Dp = 24.dp,
): PaddingValues {
    val layoutDirection = LocalLayoutDirection.current
    return PaddingValues(
        start = outerPadding.calculateStartPadding(layoutDirection) + horizontal,
        end = outerPadding.calculateEndPadding(layoutDirection) + horizontal,
        top = outerPadding.calculateTopPadding() + extraTop,
        bottom = outerPadding.calculateBottomPadding() + extraBottom,
    )
}
