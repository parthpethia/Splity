package app.splity.android.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.PriorityHigh
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.splity.android.ui.theme.LocalSplityColors
import app.splity.android.ui.theme.SplitsyPink
import app.splity.android.ui.theme.SplitsyViolet
import app.splity.android.ui.theme.SplitsyVioletBright
import kotlinx.coroutines.delay

private val ToastPillShape = RoundedCornerShape(999.dp)
private val ToastEaseOut = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)

/**
 * Compact frosted-glass toast pill anchored at the top-left so status messages
 * ("Expense saved", "Created ...", "Group deleted") fit snugly without covering
 * the floating bottom navigation bar.
 */
@Composable
fun FloatingGlassToastHost(
    message: String?,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var displayedMessage by remember { mutableStateOf<String?>(null) }
    var visible by remember { mutableStateOf(false) }

    LaunchedEffect(message) {
        if (!message.isNullOrBlank()) {
            displayedMessage = message
            visible = true
            delay(2600)
            visible = false
            delay(240)
            onDismiss()
        } else {
            visible = false
        }
    }

    val currentText = displayedMessage
    val isDark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val semantic = LocalSplityColors.current
    val isError = remember(currentText) {
        val lower = currentText.orEmpty().lowercase()
        "fail" in lower || "error" in lower || "could not" in lower ||
            "unable" in lower || "invalid" in lower || "denied" in lower
    }

    Box(
        modifier = modifier
            .windowInsetsPadding(
                WindowInsets.safeDrawing.only(
                    WindowInsetsSides.Top + WindowInsetsSides.Start + WindowInsetsSides.End,
                ),
            )
            .padding(start = 14.dp, top = 8.dp, end = 24.dp),
        contentAlignment = Alignment.TopStart,
    ) {
        AnimatedVisibility(
            visible = visible && !currentText.isNullOrBlank(),
            enter = slideInVertically(animationSpec = tween(280, easing = ToastEaseOut)) { -it } +
                slideInHorizontally(animationSpec = tween(280, easing = ToastEaseOut)) { -it / 5 } +
                scaleIn(initialScale = 0.90f, animationSpec = tween(280, easing = ToastEaseOut)) +
                fadeIn(animationSpec = tween(200)),
            exit = slideOutVertically(animationSpec = tween(220, easing = ToastEaseOut)) { -it } +
                slideOutHorizontally(animationSpec = tween(220, easing = ToastEaseOut)) { -it / 6 } +
                scaleOut(targetScale = 0.92f, animationSpec = tween(220)) +
                fadeOut(animationSpec = tween(180)),
        ) {
            val glassFill = if (isDark) {
                Brush.verticalGradient(
                    listOf(
                        Color(0xFF282246).copy(alpha = 0.90f),
                        Color(0xFF17132B).copy(alpha = 0.84f),
                    ),
                )
            } else {
                Brush.verticalGradient(
                    listOf(
                        Color.White.copy(alpha = 0.92f),
                        Color(0xFFF3F0FF).copy(alpha = 0.82f),
                    ),
                )
            }
            val rimBorder = if (isDark) {
                Brush.verticalGradient(
                    listOf(
                        Color.White.copy(alpha = 0.30f),
                        SplitsyVioletBright.copy(alpha = 0.16f),
                    ),
                )
            } else {
                Brush.verticalGradient(
                    listOf(
                        Color.White.copy(alpha = 0.98f),
                        SplitsyViolet.copy(alpha = 0.22f),
                    ),
                )
            }

            val badgeColor = if (isError) semantic.negative else semantic.positive
            val badgeContainer = if (isError) semantic.negativeContainer else semantic.positiveContainer

            Row(
                modifier = Modifier
                    .wrapContentWidth()
                    .widthIn(max = 300.dp)
                    .shadow(
                        elevation = 14.dp,
                        shape = ToastPillShape,
                        ambientColor = SplitsyViolet.copy(alpha = if (isDark) 0.42f else 0.26f),
                        spotColor = SplitsyPink.copy(alpha = if (isDark) 0.32f else 0.20f),
                    )
                    .clip(ToastPillShape)
                    .background(glassFill)
                    .border(width = 1.dp, brush = rimBorder, shape = ToastPillShape)
                    .drawBehind {
                        val sheenH = 1.dp.toPx()
                        drawRoundRect(
                            brush = Brush.horizontalGradient(
                                listOf(
                                    Color.Transparent,
                                    Color.White.copy(alpha = if (isDark) 0.25f else 0.80f),
                                    Color.Transparent,
                                ),
                            ),
                            topLeft = Offset(size.width * 0.14f, 1.dp.toPx()),
                            size = Size(size.width * 0.72f, sheenH),
                            cornerRadius = CornerRadius(sheenH, sheenH),
                        )
                    }
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = {
                            visible = false
                            onDismiss()
                        },
                    )
                    .padding(start = 8.dp, end = 14.dp, top = 7.dp, bottom = 7.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(22.dp)
                        .clip(CircleShape)
                        .background(badgeContainer),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = if (isError) Icons.Rounded.PriorityHigh else Icons.Rounded.Check,
                        contentDescription = null,
                        tint = badgeColor,
                        modifier = Modifier.size(13.dp),
                    )
                }

                Text(
                    text = currentText.orEmpty(),
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}
