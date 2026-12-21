package app.splity.android.ui.screens

import android.util.Patterns
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AlternateEmail
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.splity.android.core.isValidPhoneNumber
import app.splity.android.core.looksLikePhoneInput
import app.splity.android.ui.components.SplitsyGradientButton
import app.splity.android.ui.components.SplitsyLogoMark
import app.splity.android.ui.components.SplitsySpectrumBar
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.TopStatusBarScrim
import app.splity.android.ui.components.rememberAdaptiveMetrics
import app.splity.android.ui.theme.SplitsyHeroGradient

@Composable
fun AuthScreen(
    outerPadding: PaddingValues = PaddingValues(0.dp),
    isBusy: Boolean,
    error: String?,
    infoMessage: String?,
    onSignIn: (identifier: String, password: String) -> Unit,
    onSignUp: (fullName: String, email: String, phoneNumber: String, password: String) -> Unit,
    onMagicLink: (identifier: String) -> Unit,
    onForgotPassword: (identifier: String) -> Unit = {},
    onClearFeedback: () -> Unit,
) {
    val adaptive = rememberAdaptiveMetrics()
    val layoutDirection = LocalLayoutDirection.current

    var modeIndex by remember { mutableIntStateOf(0) } // 0 = Sign in, 1 = Create account
    var fullName by remember { mutableStateOf("") }
    var identifier by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phoneNumber by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var showForgotDialog by remember { mutableStateOf(false) }
    var forgotIdentifier by remember { mutableStateOf("") }

    val trimmedIdentifier = identifier.trim()
    val trimmedEmail = email.trim()
    val trimmedPhone = phoneNumber.trim()

    val isValidSignInIdentifier = Patterns.EMAIL_ADDRESS.matcher(trimmedIdentifier).matches() ||
        (looksLikePhoneInput(trimmedIdentifier) && isValidPhoneNumber(trimmedIdentifier))

    val isValidSignupEmail = Patterns.EMAIL_ADDRESS.matcher(trimmedEmail).matches()
    val isValidSignupPhone = isValidPhoneNumber(trimmedPhone)

    val canSubmit = if (modeIndex == 0) {
        !isBusy && isValidSignInIdentifier && password.length >= 6
    } else {
        !isBusy &&
            fullName.trim().length >= 2 &&
            isValidSignupPhone &&
            isValidSignupEmail &&
            password.length >= 6
    }

    val submitAuth = {
        if (canSubmit) {
            if (modeIndex == 0) {
                onSignIn(trimmedIdentifier, password)
            } else {
                onSignUp(fullName.trim(), trimmedEmail, trimmedPhone, password)
            }
        }
    }

    val heroBanner: @Composable (Modifier) -> Unit = { bannerMod ->
        val compactHero = adaptive.isLandscapeCompactHeight || adaptive.heightDp < 640
        Box(
            modifier = bannerMod
                .fillMaxWidth()
                .clip(RoundedCornerShape(if (compactHero) 22.dp else 28.dp))
                .background(Brush.linearGradient(SplitsyHeroGradient))
                .padding(if (compactHero) 18.dp else 22.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(if (compactHero) 8.dp else 12.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    SplitsyLogoMark(size = if (compactHero) 46.dp else 56.dp, showFrame = true)
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Splitsy",
                            style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.ExtraBold),
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = "Split smarter. Settle faster.",
                            style = MaterialTheme.typography.labelLarge,
                            color = Color.White.copy(alpha = 0.9f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
                Text(
                    text = "Track shared group expenses, pay friends via instant UPI QR, and sign in effortlessly with email or phone.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color.White.copy(alpha = 0.92f),
                )
            }
        }
    }

    val formColumn: @Composable (Modifier) -> Unit = { formMod ->
        Column(
            modifier = formMod,
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                listOf("Sign in", "Create account").forEachIndexed { idx, label ->
                    SegmentedButton(
                        selected = modeIndex == idx,
                        onClick = {
                            modeIndex = idx
                            onClearFeedback()
                        },
                        shape = SegmentedButtonDefaults.itemShape(idx, 2),
                    ) {
                        Text(
                            text = label,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }

            SplityCard {
                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    AnimatedVisibility(
                        visible = modeIndex == 0,
                        enter = fadeIn() + expandVertically(),
                        exit = fadeOut() + shrinkVertically(),
                    ) {
                        OutlinedTextField(
                            value = identifier,
                            onValueChange = { identifier = it },
                            label = { Text("Email or Phone Number") },
                            placeholder = { Text("you@example.com or +91 98765 43210") },
                            leadingIcon = { Icon(Icons.Rounded.AlternateEmail, contentDescription = null) },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            keyboardOptions = KeyboardOptions(
                                keyboardType = KeyboardType.Email,
                                imeAction = ImeAction.Next,
                            ),
                        )
                    }

                    AnimatedVisibility(
                        visible = modeIndex == 1,
                        enter = fadeIn() + expandVertically(),
                        exit = fadeOut() + shrinkVertically(),
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            OutlinedTextField(
                                value = fullName,
                                onValueChange = { fullName = it },
                                label = { Text("Full name *") },
                                leadingIcon = { Icon(Icons.Rounded.Person, contentDescription = null) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                            )

                            OutlinedTextField(
                                value = phoneNumber,
                                onValueChange = { phoneNumber = it },
                                label = { Text("Phone number *") },
                                placeholder = { Text("+91 98765 43210") },
                                supportingText = {
                                    Text(
                                        if (trimmedPhone.isNotEmpty() && !isValidSignupPhone) {
                                            "Enter a valid 10-digit mobile number or include country code."
                                        } else {
                                            "Required · Can also be used to sign in later"
                                        },
                                    )
                                },
                                isError = trimmedPhone.isNotEmpty() && !isValidSignupPhone,
                                leadingIcon = { Icon(Icons.Rounded.Phone, contentDescription = null) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                                keyboardOptions = KeyboardOptions(
                                    keyboardType = KeyboardType.Phone,
                                    imeAction = ImeAction.Next,
                                ),
                            )

                            OutlinedTextField(
                                value = email,
                                onValueChange = { email = it },
                                label = { Text("Email address *") },
                                leadingIcon = { Icon(Icons.Rounded.Email, contentDescription = null) },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                                keyboardOptions = KeyboardOptions(
                                    keyboardType = KeyboardType.Email,
                                    imeAction = ImeAction.Next,
                                ),
                            )
                        }
                    }

                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("Password") },
                        supportingText = {
                            if (password.isNotEmpty() && password.length < 6) {
                                Text("Password must be at least 6 characters")
                            }
                        },
                        isError = password.isNotEmpty() && password.length < 6,
                        leadingIcon = { Icon(Icons.Rounded.Lock, contentDescription = null) },
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    imageVector = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                    contentDescription = if (showPassword) "Hide password" else "Show password",
                                )
                            }
                        },
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Password,
                            imeAction = ImeAction.Done,
                        ),
                        keyboardActions = KeyboardActions(
                            onDone = { submitAuth() },
                        ),
                    )

                    if (modeIndex == 0) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.End,
                        ) {
                            TextButton(
                                onClick = {
                                    forgotIdentifier = trimmedIdentifier
                                    onClearFeedback()
                                    showForgotDialog = true
                                },
                                enabled = !isBusy,
                            ) {
                                Text("Forgot password?")
                            }
                        }
                    }

                    if (!error.isNullOrBlank()) {
                        Surface(
                            color = MaterialTheme.colorScheme.error.copy(alpha = 0.12f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = error,
                                color = MaterialTheme.colorScheme.error,
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier.padding(12.dp),
                            )
                        }
                    }

                    if (!infoMessage.isNullOrBlank()) {
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = infoMessage,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier.padding(12.dp),
                            )
                        }
                    }

                    SplitsyGradientButton(
                        text = if (modeIndex == 0) "Sign in" else "Create account",
                        onClick = { submitAuth() },
                        enabled = canSubmit,
                        isLoading = isBusy,
                        modifier = Modifier.fillMaxWidth(),
                    )

                    if (modeIndex == 0) {
                        OutlinedButton(
                            onClick = { onMagicLink(trimmedIdentifier) },
                            enabled = !isBusy && isValidSignInIdentifier,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp),
                            shape = RoundedCornerShape(14.dp),
                        ) {
                            Text(
                                text = "Send magic sign-in link instead",
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(
                    start = outerPadding.calculateStartPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                    end = outerPadding.calculateEndPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                    top = outerPadding.calculateTopPadding() + 16.dp,
                    bottom = outerPadding.calculateBottomPadding() + 24.dp,
                ),
            contentAlignment = Alignment.TopCenter,
        ) {
            if (adaptive.isWideSplitPane) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = adaptive.maxDashboardWidth),
                    horizontalArrangement = Arrangement.spacedBy(24.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(
                        modifier = Modifier.weight(0.46f),
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                    ) {
                        heroBanner(Modifier)
                        SplitsySpectrumBar()
                    }
                    formColumn(Modifier.weight(0.54f))
                }
            } else {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 520.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    heroBanner(Modifier)
                    SplitsySpectrumBar()
                    formColumn(Modifier.fillMaxWidth())
                }
            }
        }

        TopStatusBarScrim()
    }

    if (showForgotDialog) {
        val cleanForgot = forgotIdentifier.trim()
        val isForgotValid = Patterns.EMAIL_ADDRESS.matcher(cleanForgot).matches() ||
            (looksLikePhoneInput(cleanForgot) && isValidPhoneNumber(cleanForgot))

        AlertDialog(
            onDismissRequest = { if (!isBusy) showForgotDialog = false },
            title = { Text("Reset your password") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Enter your email or phone number and we'll send a reset link (active for ~10 minutes) to your registered email.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    OutlinedTextField(
                        value = forgotIdentifier,
                        onValueChange = { forgotIdentifier = it },
                        label = { Text("Email or Phone Number") },
                        placeholder = { Text("you@example.com or +91 98765 43210") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                    )
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        if (isForgotValid && !isBusy) {
                            showForgotDialog = false
                            onForgotPassword(cleanForgot)
                        }
                    },
                    enabled = isForgotValid && !isBusy,
                ) {
                    Text("Send Reset Link")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { showForgotDialog = false },
                    enabled = !isBusy,
                ) {
                    Text("Cancel")
                }
            },
        )
    }
}
