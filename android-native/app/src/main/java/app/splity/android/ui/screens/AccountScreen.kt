package app.splity.android.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BugReport
import androidx.compose.material.icons.rounded.ClearAll
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.Logout
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.splity.android.BuildConfig
import app.splity.android.core.LogLevel
import app.splity.android.core.SplityLogger
import app.splity.android.data.model.AuthenticatedUser
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.SplityCard

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AccountScreen(
    user: AuthenticatedUser?,
    apiBaseUrl: String,
    themeMode: String,
    onUpdateApiBaseUrl: (String) -> Unit,
    onThemeChange: (String) -> Unit,
    onSignOut: () -> Unit,
) {
    var customUrl by remember(apiBaseUrl) { mutableStateOf(apiBaseUrl) }
    var showLogsSheet by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Text("Account", style = MaterialTheme.typography.headlineMedium)
        }

        item {
            SplityCard {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    AvatarBadge(
                        name = user?.fullName ?: user?.email ?: "S",
                        size = 54.dp,
                    )
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = user?.fullName ?: "Splitsy User",
                            style = MaterialTheme.typography.titleLarge,
                        )
                        if (!user?.email.isNullOrBlank()) {
                            Text(
                                text = user?.email.orEmpty(),
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        Text(
                            text = "Default currency: ₹ INR · UPI Ready",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary,
                        )
                    }
                }
            }
        }

        item {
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
                                Text(label)
                            }
                        }
                    }
                }
            }
        }

        item {
            SplityCard {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(Icons.Rounded.Dns, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Text("Backend Server", style = MaterialTheme.typography.titleMedium)
                    }
                    Text(
                        text = "Use USB Localhost (with adb reverse tcp:3000 tcp:3000) for local debugging, or Production once deployed.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(
                            selected = customUrl == "http://127.0.0.1:3000",
                            onClick = {
                                customUrl = "http://127.0.0.1:3000"
                                onUpdateApiBaseUrl(customUrl)
                            },
                            label = { Text("USB Localhost") },
                        )
                        FilterChip(
                            selected = customUrl == BuildConfig.PROD_API_BASE_URL,
                            onClick = {
                                customUrl = BuildConfig.PROD_API_BASE_URL
                                onUpdateApiBaseUrl(customUrl)
                            },
                            label = { Text("Production") },
                        )
                    }
                    OutlinedTextField(
                        value = customUrl,
                        onValueChange = { customUrl = it },
                        label = { Text("Server URL") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                    )
                    Button(
                        onClick = { onUpdateApiBaseUrl(customUrl) },
                        modifier = Modifier.align(Alignment.End),
                    ) {
                        Text("Apply Server URL")
                    }
                }
            }
        }

        item {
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

        item {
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

        item {
            Text(
                text = "Splitsy Android · v${BuildConfig.VERSION_NAME} · Created by Parth Pethia",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
    }

    if (showLogsSheet) {
        DebugLogsSheet(onDismiss = { showLogsSheet = false })
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun DebugLogsSheet(onDismiss: () -> Unit) {
    val logs by SplityLogger.entries.collectAsState()

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .height(480.dp)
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
                        LogLevel.WARN -> androidx.compose.ui.graphics.Color(0xFFD97706)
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
