package app.splity.android.ui.components

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import android.util.LruCache
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DirectionsCar
import androidx.compose.material.icons.rounded.Fastfood
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.Flight
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.LocalGroceryStore
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.ReceiptLong
import androidx.compose.material.icons.rounded.Restaurant
import androidx.compose.material.icons.rounded.ShoppingBag
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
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
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import app.splity.android.R
import app.splity.android.core.buildUpiPayUri
import app.splity.android.core.formatMoney
import app.splity.android.core.generateQrBitmap
import app.splity.android.core.initialsOf
import app.splity.android.ui.theme.LocalSplityColors
import app.splity.android.ui.theme.SplitsyAmber
import app.splity.android.ui.theme.SplitsyBrandGradient
import app.splity.android.ui.theme.SplitsyOrange
import app.splity.android.ui.theme.SplitsyPink
import app.splity.android.ui.theme.SplitsySpectrumColors
import app.splity.android.ui.theme.SplitsyTeal
import app.splity.android.ui.theme.SplitsyViolet
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.abs

private object AvatarBitmapCache {
    private val maxCacheBytes =
        (Runtime.getRuntime().maxMemory() / 16L)
            .toInt()
            .coerceIn(4 * 1024 * 1024, 24 * 1024 * 1024)

    private val cache = object : LruCache<String, Bitmap>(maxCacheBytes) {
        override fun sizeOf(key: String, value: Bitmap): Int = value.byteCount
    }

    private val inFlight = ConcurrentHashMap<String, CompletableDeferred<ImageBitmap?>>()

    fun get(key: String): ImageBitmap? = cache.get(key)?.asImageBitmap()

    suspend fun getOrDecode(key: String, loader: () -> Bitmap?): ImageBitmap? {
        get(key)?.let { return it }
        val newDeferred = CompletableDeferred<ImageBitmap?>()
        val existing = inFlight.putIfAbsent(key, newDeferred)
        if (existing != null) {
            return existing.await()
        }
        return try {
            val bitmap = loader()
            if (bitmap != null) {
                cache.put(key, bitmap)
            }
            val result = bitmap?.asImageBitmap()
            newDeferred.complete(result)
            result
        } catch (t: Throwable) {
            newDeferred.complete(null)
            null
        } finally {
            inFlight.remove(key)
        }
    }
}

private suspend fun loadAvatarBitmap(avatarUrl: String): ImageBitmap? =
    withContext(Dispatchers.IO) {
        AvatarBitmapCache.getOrDecode(avatarUrl) {
            runCatching {
                if (avatarUrl.startsWith("data:image", ignoreCase = true)) {
                    val base64Idx = avatarUrl.indexOf("base64,")
                    if (base64Idx < 0) return@runCatching null
                    val payload = avatarUrl.substring(base64Idx + 7)
                    val bytes = Base64.decode(payload, Base64.DEFAULT)
                    BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                } else if (avatarUrl.startsWith("http://") || avatarUrl.startsWith("https://")) {
                    val conn = URL(avatarUrl).openConnection().apply {
                        connectTimeout = 8_000
                        readTimeout = 8_000
                        useCaches = true
                    }
                    conn.getInputStream().use { BitmapFactory.decodeStream(it) }
                } else {
                    null
                }
            }.getOrNull()
        }
    }

private val AVATAR_PALETTES = listOf(
    listOf(SplitsyViolet, SplitsyPink),
    listOf(SplitsyOrange, SplitsyAmber),
    listOf(SplitsyTeal, SplitsyViolet),
    listOf(SplitsyPink, SplitsyOrange),
)

@Composable
fun AvatarBadge(
    name: String,
    size: Dp = 42.dp,
    avatarUrl: String? = null,
    containerColor: Color? = null,
    contentColor: Color = Color.White,
    modifier: Modifier = Modifier,
) {
    val cleanUrl = avatarUrl?.trim()?.takeIf { it.isNotEmpty() }
    var imageBitmap by remember(cleanUrl) {
        mutableStateOf(cleanUrl?.let { AvatarBitmapCache.get(it) })
    }

    LaunchedEffect(cleanUrl) {
        if (cleanUrl != null && imageBitmap == null) {
            imageBitmap = loadAvatarBitmap(cleanUrl)
        } else if (cleanUrl == null) {
            imageBitmap = null
        }
    }

    val palette = remember(name) {
        val idx = abs(name.lowercase().hashCode()) % AVATAR_PALETTES.size
        AVATAR_PALETTES[idx]
    }

    val bgModifier = if (containerColor != null) {
        Modifier.background(containerColor)
    } else {
        Modifier.background(Brush.linearGradient(palette))
    }

    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .then(bgModifier)
            .border(
                width = if (imageBitmap != null) 1.5.dp else 0.dp,
                brush = Brush.linearGradient(SplitsyBrandGradient),
                shape = CircleShape,
            ),
        contentAlignment = Alignment.Center,
    ) {
        val bmp = imageBitmap
        if (bmp != null) {
            Image(
                bitmap = bmp,
                contentDescription = name,
                modifier = Modifier
                    .fillMaxSize()
                    .clip(CircleShape),
                contentScale = ContentScale.Crop,
            )
        } else {
            Text(
                text = initialsOf(name),
                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                color = contentColor,
                maxLines = 1,
            )
        }
    }
}

@Composable
fun SplitsySpectrumBar(
    modifier: Modifier = Modifier,
    height: Dp = 3.dp,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(RoundedCornerShape(999.dp))
            .background(Brush.horizontalGradient(SplitsySpectrumColors)),
    )
}

@Composable
fun SplitsyLogoMark(
    size: Dp = 44.dp,
    modifier: Modifier = Modifier,
    showFrame: Boolean = true,
) {
    if (showFrame) {
        Surface(
            modifier = modifier.size(size),
            shape = RoundedCornerShape(size * 0.28f),
            color = Color.White,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            shadowElevation = 2.dp,
        ) {
            Image(
                painter = painterResource(id = R.drawable.splitsy_logo),
                contentDescription = "Splitsy",
                modifier = Modifier
                    .fillMaxSize()
                    .padding(size * 0.14f),
                contentScale = ContentScale.Fit,
            )
        }
    } else {
        Image(
            painter = painterResource(id = R.drawable.splitsy_logo),
            contentDescription = "Splitsy",
            modifier = modifier.size(size),
            contentScale = ContentScale.Fit,
        )
    }
}

@Composable
fun SplitsyGradientButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    isLoading: Boolean = false,
    icon: ImageVector? = null,
) {
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && enabled && !isLoading) 0.97f else 1f,
        animationSpec = spring(dampingRatio = 0.65f, stiffness = 500f),
        label = "btn_scale",
    )

    val gradient = if (enabled) {
        Brush.horizontalGradient(listOf(SplitsyViolet, SplitsyPink, SplitsyOrange))
    } else {
        Brush.horizontalGradient(
            listOf(
                MaterialTheme.colorScheme.surfaceVariant,
                MaterialTheme.colorScheme.surfaceVariant,
            ),
        )
    }

    Button(
        onClick = onClick,
        enabled = enabled && !isLoading,
        interactionSource = interactionSource,
        modifier = modifier
            .scale(scale)
            .height(50.dp),
        shape = RoundedCornerShape(14.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color.Transparent,
            disabledContainerColor = Color.Transparent,
            contentColor = Color.White,
            disabledContentColor = MaterialTheme.colorScheme.onSurfaceVariant,
        ),
        contentPadding = PaddingValues(0.dp),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(gradient, shape = RoundedCornerShape(14.dp))
                .padding(horizontal = 18.dp),
            contentAlignment = Alignment.Center,
        ) {
            if (isLoading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp),
                    strokeWidth = 2.5.dp,
                    color = Color.White,
                )
            } else {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    if (icon != null) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                    Text(
                        text = text,
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

@Composable
fun UpiPaymentQrCard(
    payeeName: String,
    upiId: String?,
    amountMinor: Int? = null,
    currencySymbol: String = "₹",
    currencyCode: String = "INR",
    note: String? = null,
    onCopyUpi: (String) -> Unit = {},
    onOpenUpiApp: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val cleanUpi = upiId?.trim()?.takeIf { it.isNotEmpty() }
    val clipboard = LocalClipboardManager.current
    var copiedRecently by remember(cleanUpi) { mutableStateOf(false) }

    LaunchedEffect(copiedRecently) {
        if (copiedRecently) {
            kotlinx.coroutines.delay(2200)
            copiedRecently = false
        }
    }

    if (cleanUpi == null) {
        Surface(
            modifier = modifier.fillMaxWidth(),
            shape = RoundedCornerShape(16.dp),
            color = MaterialTheme.colorScheme.surfaceContainerLow,
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        ) {
            Row(
                modifier = Modifier.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.tertiaryContainer),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.QrCode2,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onTertiaryContainer,
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "No saved UPI ID for $payeeName",
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                    )
                    Text(
                        text = "They can add their UPI ID in Account Settings, or enter it below for a QR code.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
        return
    }

    val upiUri = remember(cleanUpi, payeeName, amountMinor, currencyCode, note) {
        buildUpiPayUri(
            payeeUpiId = cleanUpi,
            payeeName = payeeName,
            amountMinor = amountMinor,
            currency = currencyCode,
            note = note,
        )
    }
    val qrBitmap = remember(upiUri) {
        generateQrBitmap(upiUri, sizePx = 512)?.asImageBitmap()
    }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Scan & Pay via UPI",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    )
                    Text(
                        text = if (amountMinor != null && amountMinor > 0) {
                            "To $payeeName · ${formatMoney(amountMinor.toLong(), currencySymbol, currencyCode)}"
                        } else {
                            "To $payeeName"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = MaterialTheme.colorScheme.primaryContainer,
                ) {
                    Text(
                        text = "UPI QR",
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                    )
                }
            }

            if (qrBitmap != null) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = Color.White,
                    border = BorderStroke(
                        width = 2.dp,
                        brush = Brush.linearGradient(SplitsyBrandGradient),
                    ),
                    shadowElevation = 2.dp,
                ) {
                    Image(
                        bitmap = qrBitmap,
                        contentDescription = "UPI QR code for $cleanUpi",
                        modifier = Modifier
                            .size(180.dp)
                            .padding(10.dp),
                        contentScale = ContentScale.Fit,
                    )
                }
            }

            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(
                        text = cleanUpi,
                        modifier = Modifier.weight(1f),
                        style = MaterialTheme.typography.bodyMedium.copy(
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.SemiBold,
                        ),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Surface(
                        onClick = {
                            clipboard.setText(AnnotatedString(cleanUpi))
                            copiedRecently = true
                            onCopyUpi(cleanUpi)
                        },
                        shape = RoundedCornerShape(999.dp),
                        color = if (copiedRecently) {
                            LocalSplityColors.current.positiveContainer
                        } else {
                            MaterialTheme.colorScheme.primaryContainer
                        },
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Icon(
                                imageVector = if (copiedRecently) Icons.Rounded.Check else Icons.Rounded.ContentCopy,
                                contentDescription = "Copy UPI ID",
                                modifier = Modifier.size(14.dp),
                                tint = if (copiedRecently) {
                                    LocalSplityColors.current.positive
                                } else {
                                    MaterialTheme.colorScheme.onPrimaryContainer
                                },
                            )
                            Text(
                                text = if (copiedRecently) "Copied" else "Copy",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                color = if (copiedRecently) {
                                    LocalSplityColors.current.positive
                                } else {
                                    MaterialTheme.colorScheme.onPrimaryContainer
                                },
                            )
                        }
                    }
                }
            }

            if (onOpenUpiApp != null) {
                OutlinedButton(
                    onClick = { onOpenUpiApp(upiUri) },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.OpenInNew,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Open UPI App (GPay / PhonePe / Paytm)")
                }
            }
        }
    }
}

@Composable
fun BalancePill(
    text: String,
    isPositive: Boolean?,
    modifier: Modifier = Modifier,
) {
    val semantic = LocalSplityColors.current
    val (bg, fg) = when (isPositive) {
        true -> semantic.positiveContainer to semantic.positive
        false -> semantic.negativeContainer to semantic.negative
        null -> MaterialTheme.colorScheme.surfaceVariant to MaterialTheme.colorScheme.onSurfaceVariant
    }
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(999.dp),
        color = bg,
    ) {
        Text(
            text = text,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = FontWeight.SemiBold,
                fontFeatureSettings = "tnum",
            ),
            color = fg,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun SplityCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable () -> Unit,
) {
    val border = BorderStroke(1.dp, LocalSplityColors.current.subtleBorder)
    if (onClick != null) {
        val interactionSource = remember { MutableInteractionSource() }
        val pressed by interactionSource.collectIsPressedAsState()
        val scale by animateFloatAsState(
            targetValue = if (pressed) 0.985f else 1f,
            animationSpec = spring(dampingRatio = 0.7f, stiffness = 500f),
            label = "card_scale",
        )
        Surface(
            onClick = onClick,
            interactionSource = interactionSource,
            modifier = modifier
                .fillMaxWidth()
                .scale(scale),
            shape = RoundedCornerShape(20.dp),
            color = MaterialTheme.colorScheme.surface,
            border = border,
            tonalElevation = 1.dp,
        ) {
            Box(modifier = Modifier.padding(contentPadding)) {
                content()
            }
        }
    } else {
        Surface(
            modifier = modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            color = MaterialTheme.colorScheme.surface,
            border = border,
            tonalElevation = 1.dp,
        ) {
            Box(modifier = Modifier.padding(contentPadding)) {
                content()
            }
        }
    }
}

@Composable
fun LoadingScreen(message: String = "Loading Splitsy...") {
    val transition = rememberInfiniteTransition(label = "loading_pulse")
    val pulse by transition.animateFloat(
        initialValue = 0.94f,
        targetValue = 1.06f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 850, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "logo_pulse",
    )

    Box(
        modifier = Modifier.fillMaxSize(),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            SplitsyLogoMark(
                size = 64.dp,
                modifier = Modifier.scale(pulse),
            )
            CircularProgressIndicator(
                modifier = Modifier.size(28.dp),
                strokeWidth = 3.dp,
                color = MaterialTheme.colorScheme.primary,
            )
            Text(
                text = message,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
fun EmptyStateCard(
    icon: ImageVector,
    title: String,
    subtitle: String,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    SplityCard {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 18.dp, horizontal = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .clip(CircleShape)
                    .background(MaterialTheme.colorScheme.primaryContainer),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                    modifier = Modifier.size(28.dp),
                )
            }
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                textAlign = TextAlign.Center,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
            if (actionLabel != null && onAction != null) {
                Spacer(modifier = Modifier.height(4.dp))
                SplitsyGradientButton(
                    text = actionLabel,
                    onClick = onAction,
                )
            }
        }
    }
}

fun groupTypeIcon(groupType: String): ImageVector = when (groupType.lowercase()) {
    "trip" -> Icons.Rounded.Flight
    "home" -> Icons.Rounded.Home
    "couple" -> Icons.Rounded.Favorite
    "friends" -> Icons.Rounded.People
    else -> Icons.Rounded.Group
}

fun groupTypeLabel(groupType: String): String = when (groupType.lowercase()) {
    "trip" -> "Trip"
    "home" -> "Home"
    "couple" -> "Couple"
    "friends" -> "Friends"
    else -> "Group"
}

fun categoryIcon(grouping: String?, name: String?): ImageVector {
    val combined = "${grouping.orEmpty()} ${name.orEmpty()}".lowercase()
    return when {
        "grocer" in combined || "supermarket" in combined -> Icons.Rounded.LocalGroceryStore
        "dining" in combined || "restaurant" in combined -> Icons.Rounded.Restaurant
        "food" in combined || "drink" in combined || "coffee" in combined -> Icons.Rounded.Fastfood
        "home" in combined || "rent" in combined || "mortgage" in combined -> Icons.Rounded.Home
        "util" in combined || "internet" in combined || "wifi" in combined || "electric" in combined -> Icons.Rounded.Wifi
        "car" in combined || "taxi" in combined || "uber" in combined || "fuel" in combined || "gas" in combined -> Icons.Rounded.DirectionsCar
        "flight" in combined || "hotel" in combined || "travel" in combined || "trip" in combined -> Icons.Rounded.Flight
        "movie" in combined || "entertain" in combined || "game" in combined -> Icons.Rounded.Movie
        "shop" in combined || "cloth" in combined -> Icons.Rounded.ShoppingBag
        else -> Icons.Rounded.ReceiptLong
    }
}

@Composable
fun TnumText(
    text: String,
    style: TextStyle = MaterialTheme.typography.titleMedium,
    color: Color = MaterialTheme.colorScheme.onSurface,
    modifier: Modifier = Modifier,
) {
    Text(
        text = text,
        style = style.copy(fontFeatureSettings = "tnum"),
        color = color,
        modifier = modifier,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
    )
}
