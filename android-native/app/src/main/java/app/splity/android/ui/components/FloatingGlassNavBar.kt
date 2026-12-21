package app.splity.android.ui.components

import android.view.HapticFeedbackConstants
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.splity.android.ui.theme.SplitsyOrange
import app.splity.android.ui.theme.SplitsyPink
import app.splity.android.ui.theme.SplitsySpectrumColors
import app.splity.android.ui.theme.SplitsyViolet
import app.splity.android.ui.theme.SplitsyVioletBright
import kotlin.math.abs

@Immutable
data class FloatingNavTab(
    val route: String,
    val label: String,
    val icon: ImageVector,
)

private val GlassCapsuleShape = RoundedCornerShape(30.dp)
private val GlassIndicatorShape = RoundedCornerShape(24.dp)
private val RailCapsuleShape = RoundedCornerShape(28.dp)
private val RailIndicatorShape = RoundedCornerShape(20.dp)
private val SmoothNavEasing = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)

private class GlassNavBrushes(
    val glassFill: Brush,
    val iridescentTint: Brush,
    val rimBorder: Brush,
    val pillFill: Brush,
    val pillBorder: Brush,
    val pillBaseColor: Color,
)

@Composable
private fun rememberGlassNavBrushes(isDark: Boolean): GlassNavBrushes = remember(isDark) {
    GlassNavBrushes(
        glassFill = if (isDark) {
            Brush.verticalGradient(
                listOf(
                    Color(0xFF262142).copy(alpha = 0.84f),
                    Color(0xFF151228).copy(alpha = 0.76f),
                ),
            )
        } else {
            Brush.verticalGradient(
                listOf(
                    Color.White.copy(alpha = 0.86f),
                    Color(0xFFF3F0FF).copy(alpha = 0.74f),
                ),
            )
        },
        iridescentTint = if (isDark) {
            Brush.horizontalGradient(
                listOf(
                    SplitsyOrange.copy(alpha = 0.07f),
                    SplitsyPink.copy(alpha = 0.08f),
                    SplitsyVioletBright.copy(alpha = 0.11f),
                ),
            )
        } else {
            Brush.horizontalGradient(
                listOf(
                    SplitsyOrange.copy(alpha = 0.05f),
                    SplitsyPink.copy(alpha = 0.05f),
                    SplitsyViolet.copy(alpha = 0.07f),
                ),
            )
        },
        rimBorder = if (isDark) {
            Brush.verticalGradient(
                listOf(
                    Color.White.copy(alpha = 0.28f),
                    SplitsyVioletBright.copy(alpha = 0.14f),
                    Color.White.copy(alpha = 0.06f),
                ),
            )
        } else {
            Brush.verticalGradient(
                listOf(
                    Color.White.copy(alpha = 0.96f),
                    SplitsyViolet.copy(alpha = 0.18f),
                ),
            )
        },
        pillFill = if (isDark) {
            Brush.linearGradient(
                listOf(
                    SplitsyVioletBright.copy(alpha = 0.30f),
                    SplitsyPink.copy(alpha = 0.22f),
                    SplitsyOrange.copy(alpha = 0.14f),
                ),
            )
        } else {
            Brush.linearGradient(
                listOf(
                    SplitsyViolet.copy(alpha = 0.16f),
                    SplitsyPink.copy(alpha = 0.12f),
                    SplitsyOrange.copy(alpha = 0.08f),
                ),
            )
        },
        pillBorder = if (isDark) {
            Brush.verticalGradient(
                listOf(
                    Color.White.copy(alpha = 0.34f),
                    SplitsyVioletBright.copy(alpha = 0.22f),
                ),
            )
        } else {
            Brush.verticalGradient(
                listOf(
                    Color.White.copy(alpha = 0.95f),
                    SplitsyViolet.copy(alpha = 0.24f),
                ),
            )
        },
        pillBaseColor = if (isDark) {
            Color(0xFF2D274D).copy(alpha = 0.55f)
        } else {
            Color.White.copy(alpha = 0.68f)
        },
    )
}

/**
 * Floating frosted-glass bottom page bar with a liquid-spring sliding pill indicator,
 * specular glass rim highlights, and tactile tab micro-interactions.
 */
@Composable
fun FloatingGlassBottomBar(
    tabs: List<FloatingNavTab>,
    currentRoute: String?,
    onSelectTab: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (tabs.isEmpty()) return

    val view = LocalView.current
    val bgColor = MaterialTheme.colorScheme.background
    val isDark = bgColor.luminance() < 0.5f
    val brushes = rememberGlassNavBrushes(isDark)
    val selectedIndex = tabs.indexOfFirst { it.route == currentRoute }.coerceAtLeast(0)

    val animatedIndex by animateFloatAsState(
        targetValue = selectedIndex.toFloat(),
        animationSpec = spring(
            dampingRatio = 0.72f,
            stiffness = 380f,
        ),
        label = "floating_nav_pill_index",
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        Color.Transparent,
                        bgColor.copy(alpha = 0.42f),
                        bgColor.copy(alpha = 0.78f),
                    ),
                ),
            )
            .windowInsetsPadding(
                WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom),
            )
            .padding(horizontal = 16.dp)
            .padding(top = 6.dp, bottom = 12.dp),
        contentAlignment = Alignment.BottomCenter,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 440.dp)
                .shadow(
                    elevation = 20.dp,
                    shape = GlassCapsuleShape,
                    ambientColor = SplitsyViolet.copy(alpha = if (isDark) 0.45f else 0.28f),
                    spotColor = SplitsyPink.copy(alpha = if (isDark) 0.35f else 0.22f),
                )
                .clip(GlassCapsuleShape)
                .background(brushes.glassFill)
                .background(brushes.iridescentTint)
                .border(width = 1.dp, brush = brushes.rimBorder, shape = GlassCapsuleShape)
                .drawBehind {
                    // Subtle top specular light catch across the curved glass edge
                    val sheenHeight = 1.5.dp.toPx()
                    drawRoundRect(
                        brush = Brush.horizontalGradient(
                            colors = listOf(
                                Color.Transparent,
                                Color.White.copy(alpha = if (isDark) 0.24f else 0.78f),
                                Color.Transparent,
                            ),
                        ),
                        topLeft = Offset(size.width * 0.12f, 1.dp.toPx()),
                        size = Size(size.width * 0.76f, sheenHeight),
                        cornerRadius = CornerRadius(sheenHeight, sheenHeight),
                    )
                }
                .padding(horizontal = 6.dp, vertical = 6.dp),
        ) {
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
            ) {
                val density = LocalDensity.current
                val itemWidth = maxWidth / tabs.size
                val itemWidthPx = with(density) { itemWidth.toPx() }
                val travelDistance = abs(animatedIndex - selectedIndex)
                val stretchX = 1f + (travelDistance * 0.12f).coerceAtMost(0.20f)
                val squashY = 1f - (travelDistance * 0.04f).coerceAtMost(0.06f)

                // Sliding liquid-glass pill indicator (GPU graphicsLayer translation for 120fps)
                Box(
                    modifier = Modifier
                        .width(itemWidth)
                        .fillMaxHeight()
                        .graphicsLayer {
                            translationX = itemWidthPx * animatedIndex
                            scaleX = stretchX
                            scaleY = squashY
                        }
                        .padding(horizontal = 2.dp)
                        .clip(GlassIndicatorShape)
                        .background(brushes.pillBaseColor)
                        .background(brushes.pillFill)
                        .border(width = 1.dp, brush = brushes.pillBorder, shape = GlassIndicatorShape),
                ) {
                    // Subtle spectrum accent line along the bottom of the active pill
                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .padding(bottom = 4.dp)
                            .width(22.dp)
                            .height(2.5.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(Brush.horizontalGradient(SplitsySpectrumColors)),
                    )
                }

                // Interactive tab items
                Row(
                    modifier = Modifier.fillMaxSize(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    tabs.forEachIndexed { index, tab ->
                        val isSelected = index == selectedIndex && currentRoute == tab.route
                        val interactionSource = remember { MutableInteractionSource() }
                        val pressed by interactionSource.collectIsPressedAsState()

                        val pressScale by animateFloatAsState(
                            targetValue = if (pressed) 0.90f else 1f,
                            animationSpec = spring(dampingRatio = 0.65f, stiffness = 520f),
                            label = "tab_press_scale_$index",
                        )
                        val iconScale by animateFloatAsState(
                            targetValue = if (isSelected) 1.12f else 1f,
                            animationSpec = spring(dampingRatio = 0.58f, stiffness = 460f),
                            label = "tab_icon_scale_$index",
                        )
                        val iconLift by animateDpAsState(
                            targetValue = if (isSelected) (-1.5).dp else 0.dp,
                            animationSpec = spring(dampingRatio = 0.68f, stiffness = 440f),
                            label = "tab_icon_lift_$index",
                        )
                        val contentColor by animateColorAsState(
                            targetValue = if (isSelected) {
                                MaterialTheme.colorScheme.primary
                            } else {
                                MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.78f)
                            },
                            animationSpec = tween(durationMillis = 220, easing = SmoothNavEasing),
                            label = "tab_color_$index",
                        )

                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .graphicsLayer {
                                    scaleX = pressScale
                                    scaleY = pressScale
                                }
                                .semantics {
                                    selected = isSelected
                                    contentDescription = tab.label
                                }
                                .clickable(
                                    interactionSource = interactionSource,
                                    indication = null,
                                    role = Role.Tab,
                                    onClick = {
                                        if (currentRoute != tab.route) {
                                            view.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                                        }
                                        onSelectTab(tab.route)
                                    },
                                ),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center,
                        ) {
                            Icon(
                                imageVector = tab.icon,
                                contentDescription = null,
                                tint = contentColor,
                                modifier = Modifier
                                    .offset(y = iconLift)
                                    .size(21.dp)
                                    .graphicsLayer {
                                        scaleX = iconScale
                                        scaleY = iconScale
                                    },
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = tab.label,
                                color = contentColor,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontSize = 11.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                    letterSpacing = 0.1.sp,
                                ),
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Spacer(modifier = Modifier.height(3.dp))
                        }
                    }
                }
            }
        }
    }
}

/**
 * Floating frosted-glass navigation rail for medium/expanded screens (tablets & foldables)
 * matching the phone floating pill bar's glass aesthetic and spring-animated active indicator.
 */
@Composable
fun FloatingGlassNavigationRail(
    tabs: List<FloatingNavTab>,
    currentRoute: String?,
    onSelectTab: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (tabs.isEmpty()) return

    val view = LocalView.current
    val bgColor = MaterialTheme.colorScheme.background
    val isDark = bgColor.luminance() < 0.5f
    val brushes = rememberGlassNavBrushes(isDark)
    val selectedIndex = tabs.indexOfFirst { it.route == currentRoute }.coerceAtLeast(0)

    val animatedIndex by animateFloatAsState(
        targetValue = selectedIndex.toFloat(),
        animationSpec = spring(dampingRatio = 0.72f, stiffness = 380f),
        label = "floating_rail_pill_index",
    )

    Box(
        modifier = modifier
            .fillMaxHeight()
            .windowInsetsPadding(
                WindowInsets.safeDrawing.only(WindowInsetsSides.Vertical + WindowInsetsSides.Start),
            )
            .padding(start = 12.dp, top = 12.dp, bottom = 12.dp, end = 4.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .width(78.dp)
                .fillMaxHeight()
                .shadow(
                    elevation = 16.dp,
                    shape = RailCapsuleShape,
                    ambientColor = SplitsyViolet.copy(alpha = if (isDark) 0.40f else 0.22f),
                    spotColor = SplitsyPink.copy(alpha = if (isDark) 0.30f else 0.18f),
                )
                .clip(RailCapsuleShape)
                .background(brushes.glassFill)
                .background(brushes.iridescentTint)
                .border(width = 1.dp, brush = brushes.rimBorder, shape = RailCapsuleShape)
                .padding(vertical = 14.dp, horizontal = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            SplitsyLogoMark(size = 38.dp, showFrame = true)
            Spacer(modifier = Modifier.weight(1f))

            val itemHeight = 64.dp
            val itemHeightPx = with(LocalDensity.current) { itemHeight.toPx() }
            val totalHeight = itemHeight * tabs.size

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(totalHeight),
            ) {
                val travelDistance = abs(animatedIndex - selectedIndex)
                val stretchY = 1f + (travelDistance * 0.12f).coerceAtMost(0.20f)
                val squashX = 1f - (travelDistance * 0.04f).coerceAtMost(0.06f)

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(itemHeight)
                        .graphicsLayer {
                            translationY = itemHeightPx * animatedIndex
                            scaleX = squashX
                            scaleY = stretchY
                        }
                        .padding(vertical = 3.dp)
                        .clip(RailIndicatorShape)
                        .background(brushes.pillBaseColor)
                        .background(brushes.pillFill)
                        .border(
                            width = 1.dp,
                            brush = brushes.pillBorder,
                            shape = RailIndicatorShape,
                        ),
                )

                Column(modifier = Modifier.fillMaxSize()) {
                    tabs.forEachIndexed { index, tab ->
                        val isSelected = index == selectedIndex && currentRoute == tab.route
                        val interactionSource = remember { MutableInteractionSource() }
                        val pressed by interactionSource.collectIsPressedAsState()
                        val pressScale by animateFloatAsState(
                            targetValue = if (pressed) 0.90f else 1f,
                            animationSpec = spring(dampingRatio = 0.65f, stiffness = 520f),
                            label = "rail_press_scale_$index",
                        )
                        val iconScale by animateFloatAsState(
                            targetValue = if (isSelected) 1.12f else 1f,
                            animationSpec = spring(dampingRatio = 0.58f, stiffness = 460f),
                            label = "rail_icon_scale_$index",
                        )
                        val contentColor by animateColorAsState(
                            targetValue = if (isSelected) {
                                MaterialTheme.colorScheme.primary
                            } else {
                                MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.78f)
                            },
                            animationSpec = tween(durationMillis = 220, easing = SmoothNavEasing),
                            label = "rail_color_$index",
                        )

                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(itemHeight)
                                .graphicsLayer {
                                    scaleX = pressScale
                                    scaleY = pressScale
                                }
                                .semantics {
                                    selected = isSelected
                                    contentDescription = tab.label
                                }
                                .clickable(
                                    interactionSource = interactionSource,
                                    indication = null,
                                    role = Role.Tab,
                                    onClick = {
                                        if (currentRoute != tab.route) {
                                            view.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
                                        }
                                        onSelectTab(tab.route)
                                    },
                                ),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center,
                        ) {
                            Icon(
                                imageVector = tab.icon,
                                contentDescription = null,
                                tint = contentColor,
                                modifier = Modifier
                                    .size(21.dp)
                                    .graphicsLayer {
                                        scaleX = iconScale
                                        scaleY = iconScale
                                    },
                            )
                            Spacer(modifier = Modifier.height(3.dp))
                            Text(
                                text = tab.label,
                                color = contentColor,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontSize = 11.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                ),
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.weight(1f))
        }
    }
}
