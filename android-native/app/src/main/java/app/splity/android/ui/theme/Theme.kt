package app.splity.android.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val EmeraldDeep = Color(0xFF047857)
val EmeraldBright = Color(0xFF10B981)
val TealAccent = Color(0xFF0D9488)
val TealBright = Color(0xFF2DD4BF)
val PositiveLight = Color(0xFF059669)
val PositiveDark = Color(0xFF34D399)
val NegativeLight = Color(0xFFDC2626)
val NegativeDark = Color(0xFFF87171)
val AmberWarning = Color(0xFFD97706)

data class SplitySemanticColors(
    val positive: Color,
    val positiveContainer: Color,
    val negative: Color,
    val negativeContainer: Color,
    val subtleBorder: Color,
)

val LocalSplityColors = staticCompositionLocalOf {
    SplitySemanticColors(
        positive = PositiveLight,
        positiveContainer = Color(0xFFD1FAE5),
        negative = NegativeLight,
        negativeContainer = Color(0xFFFEE2E2),
        subtleBorder = Color(0xFFE2E8F0),
    )
}

private val LightColorScheme = lightColorScheme(
    primary = EmeraldDeep,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFD1FAE5),
    onPrimaryContainer = Color(0xFF064E3B),
    secondary = TealAccent,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFCCFBF1),
    onSecondaryContainer = Color(0xFF134E4A),
    background = Color(0xFFF4F8F6),
    onBackground = Color(0xFF0F172A),
    surface = Color.White,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFE8F0EC),
    onSurfaceVariant = Color(0xFF475569),
    surfaceContainerLow = Color(0xFFF9FCFA),
    surfaceContainer = Color(0xFFF1F6F3),
    surfaceContainerHigh = Color(0xFFE7EFEA),
    outline = Color(0xFFCBD5E1),
    outlineVariant = Color(0xFFE2E8F0),
    error = NegativeLight,
)

private val DarkColorScheme = darkColorScheme(
    primary = EmeraldBright,
    onPrimary = Color(0xFF022C22),
    primaryContainer = Color(0xFF064E3B),
    onPrimaryContainer = Color(0xFFA7F3D0),
    secondary = TealBright,
    onSecondary = Color(0xFF042F2E),
    secondaryContainer = Color(0xFF134E4A),
    onSecondaryContainer = Color(0xFF99F6E4),
    background = Color(0xFF090D12),
    onBackground = Color(0xFFF1F5F9),
    surface = Color(0xFF111820),
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = Color(0xFF1B2430),
    onSurfaceVariant = Color(0xFF94A3B8),
    surfaceContainerLow = Color(0xFF0F151D),
    surfaceContainer = Color(0xFF151E28),
    surfaceContainerHigh = Color(0xFF1E2936),
    outline = Color(0xFF334155),
    outlineVariant = Color(0xFF1E293B),
    error = NegativeDark,
)

private val SplityTypography = Typography(
    headlineMedium = TextStyle(
        fontWeight = FontWeight.Bold,
        fontSize = 26.sp,
        lineHeight = 32.sp,
        letterSpacing = (-0.5).sp,
    ),
    titleLarge = TextStyle(
        fontWeight = FontWeight.Bold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
    ),
    titleMedium = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp,
    ),
    bodyLarge = TextStyle(
        fontSize = 15.sp,
        lineHeight = 22.sp,
    ),
    bodyMedium = TextStyle(
        fontSize = 14.sp,
        lineHeight = 20.sp,
    ),
    labelMedium = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp,
        lineHeight = 16.sp,
    ),
)

@Composable
fun SplityTheme(
    themeMode: String = "system",
    content: @Composable () -> Unit,
) {
    val darkTheme = when (themeMode) {
        "dark" -> true
        "light" -> false
        else -> isSystemInDarkTheme()
    }

    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    val semanticColors = if (darkTheme) {
        SplitySemanticColors(
            positive = PositiveDark,
            positiveContainer = Color(0xFF064E3B),
            negative = NegativeDark,
            negativeContainer = Color(0xFF450A0A),
            subtleBorder = Color(0xFF1E293B),
        )
    } else {
        SplitySemanticColors(
            positive = PositiveLight,
            positiveContainer = Color(0xFFD1FAE5),
            negative = NegativeLight,
            negativeContainer = Color(0xFFFEE2E2),
            subtleBorder = Color(0xFFE2E8F0),
        )
    }

    CompositionLocalProvider(LocalSplityColors provides semanticColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = SplityTypography,
            content = content,
        )
    }
}
