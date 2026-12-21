package app.splity.android.ui.screens

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.BugReport
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.ClearAll
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.splity.android.BuildConfig
import app.splity.android.core.LogLevel
import app.splity.android.core.SplityLogger
import app.splity.android.core.isValidPhoneNumber
import app.splity.android.core.isValidUpiId
import app.splity.android.core.normalizeUpiId
import app.splity.android.data.model.AuthenticatedUser
import app.splity.android.ui.components.AdaptiveCenteredBox
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.SplitsyGradientButton
import app.splity.android.ui.components.SplitsySpectrumBar
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.TopStatusBarScrim
import app.splity.android.ui.components.UpiPaymentQrCard
import app.splity.android.ui.components.rememberAdaptiveMetrics
import app.splity.android.ui.components.rememberSafeLazyPadding
import app.splity.android.ui.theme.LocalSplityColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AccountScreen(
    outerPadding: PaddingValues = PaddingValues(0.dp),
    user: AuthenticatedUser?,
    themeMode: String,
    isProfileSaving: Boolean,
    isAvatarBusy: Boolean,
    onThemeChange: (String) -> Unit,
    onSaveProfile: (fullName: String, upiId: String?, phoneNumber: String?) -> Unit,
    onUploadAvatar: (bytes: ByteArray, mimeType: String, fileName: String) -> Unit,
    onRemoveAvatar: () -> Unit,
    onShowMessage: (String) -> Unit,
    onSignOut: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val adaptive = rememberAdaptiveMetrics()
    var showLogsSheet by remember { mutableStateOf(false) }
    var showQrPreview by remember { mutableStateOf(false) }

    var fullName by remember(user?.fullName) { mutableStateOf(user?.fullName.orEmpty()) }
    var upiInput by remember(user?.upiId) { mutableStateOf(user?.upiId.orEmpty()) }
    var phoneInput by remember(user?.phoneNumber) { mutableStateOf(user?.phoneNumber.orEmpty()) }

    LaunchedEffect(user?.fullName, user?.upiId, user?.phoneNumber) {
        if (fullName.isBlank() && !user?.fullName.isNullOrBlank()) {
            fullName = user?.fullName.orEmpty()
        }
        if (user?.upiId != null) {
            upiInput = user.upiId
        }
        if (user?.phoneNumber != null) {
            phoneInput = user.phoneNumber
        }
    }

    val photoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            val payload = withContext(Dispatchers.IO) {
                prepareAvatarUpload(context.contentResolver, uri)
            }
            if (payload == null) {
                onShowMessage("Could not read selected image.")
            } else {
                onUploadAvatar(payload.first, payload.second, payload.third)
            }
        }
    }

    val existingPhone = user?.phoneNumber?.trim()?.takeIf { it.isNotEmpty() }
    val normalizedUpi = normalizeUpiId(upiInput)
    val upiValid = normalizedUpi == null || isValidUpiId(normalizedUpi)
    val phoneValid = existingPhone != null || phoneInput.trim().isEmpty() || isValidPhoneNumber(phoneInput)
    val nameValid = fullName.trim().length >= 2

    val hasChanges = fullName.trim() != user?.fullName.orEmpty().trim() ||
        normalizedUpi != normalizeUpiId(user?.upiId) ||
        (existingPhone == null && phoneInput.trim().isNotEmpty())

    val semantic = LocalSplityColors.current
    val lazyPadding = rememberSafeLazyPadding(
        outerPadding = outerPadding,
        horizontal = adaptive.screenHorizontalPadding,
        extraTop = 10.dp,
        extraBottom = 96.dp,
    )

    Box(modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .imePadding(),
            contentPadding = lazyPadding,
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            item {
                AdaptiveCenteredBox(maxWidth = adaptive.maxFormWidth) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("Account", style = MaterialTheme.typography.headlineMedium)
                        SplitsySpectrumBar()
                    }
                }
            }

            // Profile Photo + Identity Card
            item {
                AdaptiveCenteredBox(maxWidth = adaptive.maxFormWidth) {
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(14.dp),
                            ) {
                                Box(contentAlignment = Alignment.BottomEnd) {
                                    AvatarBadge(
                                        name = user?.fullName ?: user?.email ?: "S",
                                        size = 72.dp,
                                        avatarUrl = user?.avatarUrl,
                                    )
                                    Surface(
                                        onClick = {
                                            if (!isAvatarBusy) {
                                                photoPicker.launch(
                                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly),
                                                )
                                            }
                                        },
                                        shape = CircleShape,
                                        color = MaterialTheme.colorScheme.primary,
                                        border = BorderStroke(2.dp, MaterialTheme.colorScheme.surface),
                                        modifier = Modifier.size(26.dp),
                                    ) {
                                        Box(contentAlignment = Alignment.Center) {
                                            if (isAvatarBusy) {
                                                CircularProgressIndicator(
                                                    modifier = Modifier.size(12.dp),
                                                    strokeWidth = 2.dp,
                                                    color = MaterialTheme.colorScheme.onPrimary,
                                                )
                                            } else {
                                                Icon(
                                                    imageVector = Icons.Rounded.CameraAlt,
                                                    contentDescription = "Change profile photo",
                                                    tint = MaterialTheme.colorScheme.onPrimary,
                                                    modifier = Modifier.size(14.dp),
                                                )
                                            }
                                        }
                                    }
                                }

                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Text(
                                        text = user?.fullName ?: "Splitsy User",
                                        style = MaterialTheme.typography.titleLarge,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    if (!user?.email.isNullOrBlank()) {
                                        Text(
                                            text = user?.email.orEmpty(),
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    FlowRow(
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        verticalArrangement = Arrangement.spacedBy(6.dp),
                                    ) {
                                        if (existingPhone != null) {
                                            Surface(
                                                shape = RoundedCornerShape(999.dp),
                                                color = semantic.positiveContainer,
                                            ) {
                                                Row(
                                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                                    verticalAlignment = Alignment.CenterVertically,
                                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                                ) {
                                                    Icon(
                                                        imageVector = Icons.Rounded.Verified,
                                                        contentDescription = null,
                                                        tint = semantic.positive,
                                                        modifier = Modifier.size(12.dp),
                                                    )
                                                    Text(
                                                        text = existingPhone,
                                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                                        color = semantic.positive,
                                                        maxLines = 1,
                                                    )
                                                }
                                            }
                                        }
                                        if (!user?.upiId.isNullOrBlank()) {
                                            Surface(
                                                shape = RoundedCornerShape(999.dp),
                                                color = MaterialTheme.colorScheme.primaryContainer,
                                            ) {
                                                Text(
                                                    text = "UPI Ready",
                                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                                                    maxLines = 1,
                                                )
                                            }
                                        }
                                    }
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                OutlinedButton(
                                    onClick = {
                                        photoPicker.launch(
                                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly),
                                        )
                                    },
                                    enabled = !isAvatarBusy,
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(12.dp),
                                ) {
                                    Icon(Icons.Rounded.CameraAlt, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = if (user?.avatarUrl != null) "Change photo" else "Upload photo",
                                        maxLines = 1,
                                        softWrap = false,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }

                                if (!user?.avatarUrl.isNullOrBlank()) {
                                    OutlinedButton(
                                        onClick = onRemoveAvatar,
                                        enabled = !isAvatarBusy,
                                        shape = RoundedCornerShape(12.dp),
                                        colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
                                    ) {
                                        Icon(Icons.Rounded.DeleteOutline, contentDescription = "Remove photo", modifier = Modifier.size(18.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Profile, Phone Number & My UPI ID Card
            item {
                AdaptiveCenteredBox(maxWidth = adaptive.maxFormWidth) {
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.AccountBalanceWallet,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.primary,
                                )
                                Column {
                                    Text("Profile & UPI Settings", style = MaterialTheme.typography.titleMedium)
                                    Text(
                                        text = "Friends see your photo & UPI QR automatically when paying you",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                }
                            }

                            OutlinedTextField(
                                value = fullName,
                                onValueChange = { fullName = it },
                                label = { Text("Full name") },
                                leadingIcon = { Icon(Icons.Rounded.Person, contentDescription = null) },
                                isError = fullName.isNotEmpty() && !nameValid,
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                            )

                            if (existingPhone != null) {
                                Surface(
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(14.dp),
                                    color = MaterialTheme.colorScheme.surfaceContainerLow,
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 14.dp, vertical = 12.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Phone,
                                            contentDescription = null,
                                            tint = semantic.positive,
                                        )
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = existingPhone,
                                                style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                                            )
                                            Text(
                                                text = "One-time setup complete · Used for phone login",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            )
                                        }
                                        Icon(
                                            imageVector = Icons.Rounded.Lock,
                                            contentDescription = "Locked",
                                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                            modifier = Modifier.size(18.dp),
                                        )
                                    }
                                }
                            } else {
                                OutlinedTextField(
                                    value = phoneInput,
                                    onValueChange = { phoneInput = it },
                                    label = { Text("Phone number (One-time setup)") },
                                    placeholder = { Text("+91 98765 43210") },
                                    supportingText = {
                                        Text(
                                            if (!phoneValid) {
                                                "Enter a valid 10-digit mobile number or include country code."
                                            } else {
                                                "Set once and locked — lets you sign in with your phone number."
                                            },
                                        )
                                    },
                                    isError = !phoneValid,
                                    leadingIcon = { Icon(Icons.Rounded.Phone, contentDescription = null) },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(14.dp),
                                    keyboardOptions = KeyboardOptions(
                                        keyboardType = KeyboardType.Phone,
                                        imeAction = ImeAction.Next,
                                    ),
                                )
                            }

                            OutlinedTextField(
                                value = upiInput,
                                onValueChange = { upiInput = it },
                                label = { Text("My UPI ID (optional)") },
                                placeholder = { Text("yourname@okicici or 9876543210@ybl") },
                                supportingText = {
                                    Text(
                                        if (!upiValid) {
                                            "Enter a valid UPI ID (e.g. yourname@okicici)"
                                        } else {
                                            "Used to generate instant Scan & Pay QR codes whenever someone owes you"
                                        },
                                    )
                                },
                                isError = !upiValid,
                                leadingIcon = { Icon(Icons.Rounded.QrCode2, contentDescription = null) },
                                trailingIcon = {
                                    if (normalizedUpi != null && upiValid) {
                                        TextButton(onClick = { showQrPreview = !showQrPreview }) {
                                            Text(if (showQrPreview) "Hide QR" else "Show QR")
                                        }
                                    }
                                },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                                keyboardOptions = KeyboardOptions(
                                    keyboardType = KeyboardType.Email,
                                    imeAction = ImeAction.Done,
                                ),
                            )

                            AnimatedVisibility(visible = showQrPreview && normalizedUpi != null && upiValid) {
                                UpiPaymentQrCard(
                                    payeeName = fullName.trim().ifEmpty { user?.fullName ?: "Splitsy User" },
                                    upiId = normalizedUpi,
                                    note = "Splitsy Payment",
                                    onCopyUpi = { onShowMessage("Copied UPI ID: $it") },
                                )
                            }

                            SplitsyGradientButton(
                                text = if (isProfileSaving) "Saving..." else "Save profile & UPI",
                                onClick = {
                                    onSaveProfile(
                                        fullName.trim(),
                                        normalizedUpi,
                                        if (existingPhone == null) phoneInput.trim().ifEmpty { null } else null,
                                    )
                                },
                                enabled = !isProfileSaving && nameValid && upiValid && phoneValid && hasChanges,
                                isLoading = isProfileSaving,
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }
                    }
                }
            }

            // Appearance Card
            item {
                AdaptiveCenteredBox(maxWidth = adaptive.maxFormWidth) {
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Icon(Icons.Rounded.Palette, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                Text("Appearance", style = MaterialTheme.typography.titleMedium)
                            }
                            val options = listOf("system" to "System", "light" to "Light", "dark" to "Dark")
                            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                                options.forEachIndexed { idx, (key, label) ->
                                    SegmentedButton(
                                        selected = themeMode == key,
                                        onClick = { onThemeChange(key) },
                                        shape = SegmentedButtonDefaults.itemShape(idx, options.size),
                                    ) {
                                        Text(
                                            text = label,
                                            maxLines = 1,
                                            softWrap = false,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (BuildConfig.DEBUG) {
                item {
                    AdaptiveCenteredBox(maxWidth = adaptive.maxFormWidth) {
                        SplityCard(onClick = { showLogsSheet = true }) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    Icon(Icons.Rounded.BugReport, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                    Column {
                                        Text("Debug Logs", style = MaterialTheme.typography.titleMedium)
                                        Text(
                                            text = "Inspect live network, auth & app logs",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        )
                                    }
                                }
                                Text("View", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                }
            }

            item {
                AdaptiveCenteredBox(maxWidth = adaptive.maxFormWidth) {
                    OutlinedButton(
                        onClick = onSignOut,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp),
                        shape = RoundedCornerShape(16.dp),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error),
                    ) {
                        Icon(Icons.Rounded.Logout, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.size(8.dp))
                        Text("Sign out")
                    }
                }
            }

            item {
                AdaptiveCenteredBox(maxWidth = adaptive.maxFormWidth) {
                    Text(
                        text = "Splitsy · v${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE}) · Created by Parth Pethia",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                }
            }
        }

        TopStatusBarScrim()
    }

    if (BuildConfig.DEBUG && showLogsSheet) {
        DebugLogsSheet(onDismiss = { showLogsSheet = false })
    }
}

private fun prepareAvatarUpload(
    contentResolver: android.content.ContentResolver,
    uri: Uri,
): Triple<ByteArray, String, String>? {
    return runCatching {
        val rawBytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return@runCatching null
        if (rawBytes.size <= 1_800_000) {
            val mime = contentResolver.getType(uri)?.takeIf { it.startsWith("image/") } ?: "image/jpeg"
            return@runCatching Triple(rawBytes, mime, "avatar.jpg")
        }
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size, bounds)
        var sampleSize = 1
        while (bounds.outWidth / sampleSize > 1024 || bounds.outHeight / sampleSize > 1024) {
            sampleSize *= 2
        }
        val opts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
        val bmp = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size, opts)
            ?: return@runCatching Triple(rawBytes, "image/jpeg", "avatar.jpg")
        val out = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.JPEG, 88, out)
        bmp.recycle()
        Triple(out.toByteArray(), "image/jpeg", "avatar.jpg")
    }.getOrNull()
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DebugLogsSheet(onDismiss: () -> Unit) {
    val logs by SplityLogger.entries.collectAsState()

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .heightIn(min = 240.dp, max = 480.dp)
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Live Logs (adb tag: Splity)", style = MaterialTheme.typography.titleMedium)
                IconButton(onClick = { SplityLogger.clear() }) {
                    Icon(Icons.Rounded.ClearAll, contentDescription = "Clear logs")
                }
            }

            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(4.dp),
                contentPadding = PaddingValues(bottom = 24.dp),
            ) {
                items(logs.asReversed()) { entry ->
                    val color = when (entry.level) {
                        LogLevel.ERROR -> MaterialTheme.colorScheme.error
                        LogLevel.WARN -> Color(0xFFD97706)
                        LogLevel.NET -> MaterialTheme.colorScheme.primary
                        LogLevel.INFO -> MaterialTheme.colorScheme.onSurface
                    }
                    Text(
                        text = "${entry.timestamp} [${entry.tag}] ${entry.message}",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 11.sp,
                        lineHeight = 15.sp,
                        color = color,
                    )
                }
            }
        }
    }
}
