package app.splity.android.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddCircleOutline
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import app.splity.android.core.formatTimestampRelative
import app.splity.android.data.model.ActivityDto
import app.splity.android.ui.components.EmptyStateCard
import app.splity.android.ui.components.SplityCard

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ActivityScreen(
    activities: List<ActivityDto>,
    isRefreshing: Boolean,
    onRefresh: () -> Unit,
    onOpenGroup: (String) -> Unit,
) {
    PullToRefreshBox(
        isRefreshing = isRefreshing,
        onRefresh = onRefresh,
        modifier = Modifier.fillMaxSize(),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            item {
                Column(modifier = Modifier.padding(bottom = 4.dp)) {
                    Text("Activity", style = MaterialTheme.typography.headlineMedium)
                    Text(
                        text = "Recent expenses, edits, and comments across your groups",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }

            if (activities.isEmpty()) {
                item {
                    EmptyStateCard(
                        icon = Icons.Rounded.History,
                        title = "No recent activity",
                        subtitle = "Expenses, settlements, and group updates will show up here.",
                    )
                }
            } else {
                items(activities, key = { it.id }) { item ->
                    ActivityRowCard(
                        activity = item,
                        onClick = { onOpenGroup(item.groupId) },
                    )
                }
            }
        }
    }
}

@Composable
fun ActivityRowCard(
    activity: ActivityDto,
    onClick: () -> Unit,
) {
    val (icon, actionText) = when (activity.activityType) {
        "CREATE_EXPENSE" -> Icons.Rounded.AddCircleOutline to "added expense"
        "UPDATE_EXPENSE" -> Icons.Rounded.Edit to "updated expense"
        "DELETE_EXPENSE" -> Icons.Rounded.DeleteOutline to "deleted expense"
        "COMMENT_EXPENSE" -> Icons.Rounded.ChatBubbleOutline to "commented on"
        "UPDATE_GROUP" -> Icons.Rounded.Settings to "updated group settings"
        "SCHEDULE_GROUP_DELETION" -> Icons.Rounded.DeleteOutline to "scheduled group deletion"
        "RESTORE_GROUP" -> Icons.Rounded.History to "restored group"
        else -> Icons.Rounded.History to activity.activityType.lowercase().replace("_", " ")
    }
    val actor = activity.participantName ?: "Someone"
    val subject = activity.data?.takeIf { it.isNotBlank() }?.let { "\"$it\"" } ?: ""

    SplityCard(onClick = onClick, contentPadding = PaddingValues(14.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(MaterialTheme.colorScheme.primaryContainer),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                    modifier = Modifier.size(20.dp),
                )
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = "$actor $actionText $subject".trim(),
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                )
                Text(
                    text = listOfNotNull(
                        activity.groupName?.takeIf { it.isNotBlank() },
                        formatTimestampRelative(activity.time),
                    ).joinToString(" · "),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}
