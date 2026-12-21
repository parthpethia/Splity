package app.splity.android.ui.theme

import android.graphics.Color as AndroidColor
import android.os.Build
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

// Splitsy brand spectrum derived from Splitsy-logo.png
val SplitsyAmber = Color(0xFFFBBF24)
val SplitsyOrange = Color(0xFFF97316)
val SplitsyPink = Color(0xFFEC4899)
val SplitsyViolet = Color(0xFF5B3DF5)
val SplitsyVioletBright = Color(0xFF818CF8)
val SplitsyTeal = Color(0xFF0D9488)
val SplitsyTealBright = Color(0xFF2DD4BF)

val SplitsyBrandGradient = listOf(SplitsyOrange, SplitsyPink, SplitsyViolet)
val SplitsyHeroGradient = listOf(SplitsyViolet, SplitsyPink, SplitsyOrange)
val SplitsySpectrumColors = listOf(
    SplitsyAmber,
    SplitsyOrange,
    SplitsyPink,
    SplitsyViolet,
    SplitsyTeal,
)

// Semantic financial colors
val PositiveLight = Color(0xFF0D9488)
val PositiveDark = Color(0xFF2DD4BF)
val NegativeLight = Color(0xFFE11D48)
val NegativeDark = Color(0xFFFB7185)
val AmberWarning = Color(0xFFD97706)

// Legacy aliases kept so older callers keep compiling cleanly
val EmeraldDeep = SplitsyViolet
val EmeraldBright = SplitsyVioletBright
val TealAccent = SplitsyTeal
val TealBright = SplitsyTealBright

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
        positiveContainer = Color(0xFFCCFBF1),
        negative = NegativeLight,
        negativeContainer = Color(0xFFFFE4E6),
        subtleBorder = Color(0xFFE5E1F8),
    )
}

private val LightColorScheme = lightColorScheme(
    primary = SplitsyViolet,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFEDE9FE),
    onPrimaryContainer = Color(0xFF2E1065),
    secondary = SplitsyPink,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFFCE7F3),
    onSecondaryContainer = Color(0xFF831843),
    tertiary = SplitsyOrange,
    onTertiary = Color.White,
    tertiaryContainer = Color(0xFFFFEDD5),
    onTertiaryContainer = Color(0xFF7C2D12),
    background = Color(0xFFF8F7FF),
    onBackground = Color(0xFF0F172A),
    surface = Color.White,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFEFECFE),
    onSurfaceVariant = Color(0xFF475569),
    surfaceContainerLow = Color(0xFFFCFBFF),
    surfaceContainer = Color(0xFFF3F1FE),
    surfaceContainerHigh = Color(0xFFEAE6FD),
    outline = Color(0xFFCBD5E1),
    outlineVariant = Color(0xFFE5E1F8),
    error = NegativeLight,
)

private val DarkColorScheme = darkColorScheme(
    primary = SplitsyVioletBright,
    onPrimary = Color(0xFF1E1B4B),
    primaryContainer = Color(0xFF312E81),
    onPrimaryContainer = Color(0xFFE0E7FF),
    secondary = Color(0xFFF472B6),
    onSecondary = Color(0xFF500724),
    secondaryContainer = Color(0xFF831843),
    onSecondaryContainer = Color(0xFFFCE7F3),
    tertiary = Color(0xFFFB923C),
    onTertiary = Color(0xFF431407),
    tertiaryContainer = Color(0xFF7C2D12),
    onTertiaryContainer = Color(0xFFFFEDD5),
    background = Color(0xFF0B0A14),
    onBackground = Color(0xFFF1F5F9),
    surface = Color(0xFF131122),
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = Color(0xFF1D1A33),
    onSurfaceVariant = Color(0xFF94A3B8),
    surfaceContainerLow = Color(0xFF110F1E),
    surfaceContainer = Color(0xFF19162D),
    surfaceContainerHigh = Color(0xFF221E3A),
    outline = Color(0xFF3B355C),
    outlineVariant = Color(0xFF2B2647),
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
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val activity = view.context as? ComponentActivity
            activity?.enableEdgeToEdge(
                statusBarStyle = if (darkTheme) {
                    SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                } else {
                    SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                },
                navigationBarStyle = if (darkTheme) {
                    SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                } else {
                    SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                },
            )
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                activity?.window?.isNavigationBarContrastEnforced = false
            }
        }
    }
    val semanticColors = if (darkTheme) {
        SplitySemanticColors(
            positive = PositiveDark,
            positiveContainer = Color(0xFF134E4A),
            negative = NegativeDark,
            negativeContainer = Color(0xFF4C0519),
            subtleBorder = Color(0xFF2B2647),
        )
    } else {
        SplitySemanticColors(
            positive = PositiveLight,
            positiveContainer = Color(0xFFCCFBF1),
            negative = NegativeLight,
            negativeContainer = Color(0xFFFFE4E6),
            subtleBorder = Color(0xFFE5E1F8),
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
