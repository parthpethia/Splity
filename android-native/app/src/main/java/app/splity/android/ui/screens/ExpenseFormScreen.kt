package app.splity.android.ui.screens

import android.app.DatePickerDialog
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.CalendarToday
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Notes
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.splity.android.core.formatIsoDateFull
import app.splity.android.core.formatMoney
import app.splity.android.core.majorStringToMinor
import app.splity.android.core.minorToMajorString
import app.splity.android.core.todayIsoDate
import app.splity.android.data.model.CategoryDto
import app.splity.android.data.model.ExpenseDetailDto
import app.splity.android.data.model.ExpenseFormValuesPayload
import app.splity.android.data.model.PaidForShareInput
import app.splity.android.data.model.ParticipantDto
import app.splity.android.data.model.ParticipantProfileDto
import app.splity.android.ui.components.AdaptiveCenteredBox
import app.splity.android.ui.components.AvatarBadge
import app.splity.android.ui.components.SplityCard
import app.splity.android.ui.components.TnumText
import app.splity.android.ui.components.categoryIcon
import app.splity.android.ui.components.horizontalFadingEdge
import app.splity.android.ui.components.rememberAdaptiveMetrics
import java.util.Calendar
import java.util.Locale
import kotlin.math.roundToLong

private val SPLIT_MODES = listOf(
    "EVENLY" to "Equally",
    "BY_SHARES" to "Shares",
    "BY_PERCENTAGE" to "%",
    "BY_AMOUNT" to "Exact",
)

private val RECURRENCE_OPTIONS = listOf(
    "NONE" to "One-time",
    "DAILY" to "Daily",
    "WEEKLY" to "Weekly",
    "MONTHLY" to "Monthly",
    "YEARLY" to "Yearly",
)

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ExpenseFormScreen(
    groupCurrency: String,
    groupCurrencyCode: String?,
    participants: List<ParticipantDto>,
    participantProfiles: Map<String, ParticipantProfileDto> = emptyMap(),
    avatarByUserId: Map<String, String> = emptyMap(),
    categories: List<CategoryDto>,
    myParticipantId: String?,
    existingExpense: ExpenseDetailDto? = null,
    isSaving: Boolean,
    errorMessage: String?,
    onBack: () -> Unit,
    onSave: (ExpenseFormValuesPayload) -> Unit,
) {
    val context = LocalContext.current
    val adaptive = rememberAdaptiveMetrics()
    val layoutDirection = LocalLayoutDirection.current

    var title by remember(existingExpense) { mutableStateOf(existingExpense?.title ?: "") }
    var amountText by remember(existingExpense) {
        mutableStateOf(
            if (existingExpense != null) minorToMajorString(existingExpense.amount, groupCurrencyCode) else "",
        )
    }
    var expenseDate by remember(existingExpense) {
        mutableStateOf(existingExpense?.expenseDate?.take(10) ?: todayIsoDate())
    }
    var selectedCategoryId by remember(existingExpense, categories) {
        mutableIntStateOf(existingExpense?.categoryId ?: categories.firstOrNull()?.id ?: 0)
    }
    var paidById by remember(existingExpense, participants, myParticipantId) {
        mutableStateOf(existingExpense?.paidById ?: myParticipantId ?: participants.firstOrNull()?.id ?: "")
    }
    var splitMode by remember(existingExpense) { mutableStateOf(existingExpense?.splitMode ?: "EVENLY") }
    var recurrenceRule by remember(existingExpense) { mutableStateOf(existingExpense?.recurrenceRule ?: "NONE") }
    var notes by remember(existingExpense) { mutableStateOf(existingExpense?.notes ?: "") }

    val selectedParticipants = remember(existingExpense, participants) {
        mutableStateMapOf<String, Boolean>().apply {
            val initialIds = existingExpense?.paidFor?.map { it.participantId }?.toSet()
            participants.forEach { p ->
                this[p.id] = initialIds?.contains(p.id) ?: true
            }
        }
    }

    val shareInputs = remember(existingExpense, participants) {
        mutableStateMapOf<String, String>().apply {
            participants.forEach { p ->
                val existingRow = existingExpense?.paidFor?.find { it.participantId == p.id }
                this[p.id] = when {
                    existingRow == null -> if (splitMode == "BY_PERCENTAGE") "" else "1"
                    existingExpense.splitMode == "BY_AMOUNT" -> minorToMajorString(existingRow.shares, groupCurrencyCode)
                    existingExpense.splitMode == "BY_PERCENTAGE" -> (existingRow.shares / 100.0).toString().removeSuffix(".0")
                    existingExpense.splitMode == "BY_SHARES" -> (existingRow.shares / 100.0).toString().removeSuffix(".0")
                    else -> "1"
                }
            }
        }
    }

    val amountMinor = majorStringToMinor(amountText, groupCurrencyCode) ?: 0L
    val activeParticipantIds = participants.filter { selectedParticipants[it.id] == true }.map { it.id }

    val sharePreviewMap: Map<String, Long> = remember(amountMinor, splitMode, activeParticipantIds, shareInputs.toMap()) {
        if (amountMinor <= 0L || activeParticipantIds.isEmpty()) return@remember emptyMap()
        when (splitMode) {
            "EVENLY" -> {
                val base = amountMinor / activeParticipantIds.size
                val rem = (amountMinor % activeParticipantIds.size).toInt()
                activeParticipantIds.mapIndexed { idx, id ->
                    id to (base + if (idx < rem) 1L else 0L)
                }.toMap()
            }
            "BY_AMOUNT" -> {
                activeParticipantIds.associateWith { id ->
                    majorStringToMinor(shareInputs[id].orEmpty(), groupCurrencyCode) ?: 0L
                }
            }
            "BY_PERCENTAGE" -> {
                activeParticipantIds.associateWith { id ->
                    val pct = shareInputs[id]?.replace(",", ".")?.toDoubleOrNull() ?: 0.0
                    ((amountMinor * pct) / 100.0).roundToLong()
                }
            }
            else -> {
                val weights = activeParticipantIds.associateWith { id ->
                    (shareInputs[id]?.replace(",", ".")?.toDoubleOrNull() ?: 0.0).coerceAtLeast(0.0)
                }
                val totalWeight = weights.values.sum()
                if (totalWeight <= 0.0) emptyMap()
                else activeParticipantIds.associateWith { id ->
                    ((amountMinor * (weights[id] ?: 0.0)) / totalWeight).roundToLong()
                }
            }
        }
    }

    val splitValidationError: String? = remember(amountMinor, splitMode, activeParticipantIds, shareInputs.toMap()) {
        if (activeParticipantIds.isEmpty()) return@remember "Select at least 1 person to split with."
        if (amountMinor <= 0L) return@remember null
        when (splitMode) {
            "BY_AMOUNT" -> {
                val sum = activeParticipantIds.sumOf { id ->
                    majorStringToMinor(shareInputs[id].orEmpty(), groupCurrencyCode) ?: 0L
                }
                if (sum != amountMinor) {
                    val diff = amountMinor - sum
                    "Exact amounts must sum to ${formatMoney(amountMinor, groupCurrency, groupCurrencyCode)} (${if (diff > 0) "${formatMoney(diff, groupCurrency, groupCurrencyCode)} left" else "${formatMoney(-diff, groupCurrency, groupCurrencyCode)} over"})"
                } else null
            }
            "BY_PERCENTAGE" -> {
                val sumBp = activeParticipantIds.sumOf { id ->
                    val pct = shareInputs[id]?.replace(",", ".")?.toDoubleOrNull() ?: 0.0
                    (pct * 100.0).roundToLong()
                }
                if (sumBp != 10000L) "Percentages must add up to 100% (currently ${String.format(Locale.US, "%.1f", sumBp / 100.0)}%)"
                else null
            }
            "BY_SHARES" -> {
                val anyInvalid = activeParticipantIds.any { id ->
                    (shareInputs[id]?.replace(",", ".")?.toDoubleOrNull() ?: 0.0) <= 0.0
                }
                if (anyInvalid) "Each selected person needs a positive share weight." else null
            }
            else -> null
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets.safeDrawing,
        topBar = {
            TopAppBar(
                windowInsets = WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal),
                title = { Text(if (existingExpense == null) "Add Expense" else "Edit Expense") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                    }
                },
            )
        },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(top = padding.calculateTopPadding())
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(
                    start = padding.calculateStartPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                    end = padding.calculateEndPadding(layoutDirection) + adaptive.screenHorizontalPadding,
                    top = 12.dp,
                    bottom = padding.calculateBottomPadding() + 28.dp,
                ),
        ) {
            AdaptiveCenteredBox(maxWidth = adaptive.maxFormWidth) {
                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    // Amount & Title Card
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            OutlinedTextField(
                                value = amountText,
                                onValueChange = { amountText = it },
                                label = { Text("Amount ($groupCurrency)") },
                                prefix = {
                                    Text(
                                        text = "$groupCurrency ",
                                        style = MaterialTheme.typography.titleLarge,
                                        fontWeight = FontWeight.Bold,
                                    )
                                },
                                textStyle = MaterialTheme.typography.headlineMedium.copy(fontFeatureSettings = "tnum"),
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(16.dp),
                            )

                            FlowRow(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                listOf(100, 250, 500, 1000).forEach { addVal ->
                                    FilterChip(
                                        selected = false,
                                        onClick = {
                                            val current = amountText.replace(",", ".").toDoubleOrNull() ?: 0.0
                                            val next = current + addVal
                                            amountText = if (next % 1.0 == 0.0) next.toInt().toString() else String.format(Locale.US, "%.2f", next)
                                        },
                                        label = { Text("+$groupCurrency$addVal", maxLines = 1, softWrap = false) },
                                    )
                                }
                            }

                            OutlinedTextField(
                                value = title,
                                onValueChange = { title = it },
                                label = { Text("Description (e.g. Dinner, Cab, Groceries)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                            )

                            Surface(
                                onClick = {
                                    val parts = expenseDate.split("-")
                                    val cal = Calendar.getInstance()
                                    val y = parts.getOrNull(0)?.toIntOrNull() ?: cal.get(Calendar.YEAR)
                                    val m = (parts.getOrNull(1)?.toIntOrNull() ?: (cal.get(Calendar.MONTH) + 1)) - 1
                                    val d = parts.getOrNull(2)?.toIntOrNull() ?: cal.get(Calendar.DAY_OF_MONTH)
                                    DatePickerDialog(context, { _, year, month, day ->
                                        expenseDate = String.format(Locale.US, "%04d-%02d-%02d", year, month + 1, day)
                                    }, y, m, d).show()
                                },
                                shape = RoundedCornerShape(12.dp),
                                color = MaterialTheme.colorScheme.surfaceContainer,
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    Icon(Icons.Rounded.CalendarToday, contentDescription = null, modifier = Modifier.size(18.dp), tint = MaterialTheme.colorScheme.primary)
                                    Text("Date: ${formatIsoDateFull(expenseDate)}", style = MaterialTheme.typography.bodyMedium)
                                }
                            }
                        }
                    }

                    // Categories
                    if (categories.isNotEmpty()) {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("Category", style = MaterialTheme.typography.labelLarge)
                            val catScroll = rememberScrollState()
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalFadingEdge(catScroll)
                                    .horizontalScroll(catScroll),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                categories.take(16).forEach { cat ->
                                    FilterChip(
                                        selected = selectedCategoryId == cat.id,
                                        onClick = { selectedCategoryId = cat.id },
                                        leadingIcon = {
                                            Icon(
                                                imageVector = categoryIcon(cat.grouping, cat.name),
                                                contentDescription = null,
                                                modifier = Modifier.size(16.dp),
                                            )
                                        },
                                        label = { Text(cat.name, maxLines = 1, softWrap = false) },
                                    )
                                }
                            }
                        }
                    }

                    // Paid By
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text("Paid by", style = MaterialTheme.typography.titleMedium)
                            val paidByScroll = rememberScrollState()
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalFadingEdge(paidByScroll)
                                    .horizontalScroll(paidByScroll),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                participants.forEach { p ->
                                    FilterChip(
                                        selected = paidById == p.id,
                                        onClick = { paidById = p.id },
                                        label = {
                                            Text(
                                                text = if (p.id == myParticipantId) "${p.name} (You)" else p.name,
                                                maxLines = 1,
                                                softWrap = false,
                                            )
                                        },
                                    )
                                }
                            }
                        }
                    }

                    // Split Mode & Participants
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text("Split with", style = MaterialTheme.typography.titleMedium)
                                Text(
                                    text = if (activeParticipantIds.size == participants.size) "All (${participants.size})" else "${activeParticipantIds.size} selected",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.primary,
                                    modifier = Modifier.clickable {
                                        val selectAll = activeParticipantIds.size < participants.size
                                        participants.forEach { selectedParticipants[it.id] = selectAll }
                                    },
                                )
                            }

                            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                                SPLIT_MODES.forEachIndexed { idx, (modeKey, modeLabel) ->
                                    SegmentedButton(
                                        selected = splitMode == modeKey,
                                        onClick = {
                                            splitMode = modeKey
                                            if (modeKey == "BY_PERCENTAGE" && activeParticipantIds.isNotEmpty()) {
                                                val count = activeParticipantIds.size
                                                val baseTenths = 1000 / count
                                                val remTenths = 1000 % count
                                                activeParticipantIds.forEachIndexed { i, id ->
                                                    val tenths = baseTenths + if (i < remTenths) 1 else 0
                                                    shareInputs[id] = String.format(Locale.US, "%.1f", tenths / 10.0)
                                                }
                                            }
                                        },
                                        shape = SegmentedButtonDefaults.itemShape(idx, SPLIT_MODES.size),
                                        icon = {},
                                    ) {
                                        Text(
                                            text = modeLabel,
                                            maxLines = 1,
                                            softWrap = false,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                }
                            }

                            participants.forEach { p ->
                                val checked = selectedParticipants[p.id] == true
                                val previewMinor = sharePreviewMap[p.id] ?: 0L
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { selectedParticipants[p.id] = !checked }
                                        .padding(vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    Checkbox(
                                        checked = checked,
                                        onCheckedChange = { selectedParticipants[p.id] = it },
                                    )
                                    AvatarBadge(
                                        name = p.name,
                                        size = 34.dp,
                                        avatarUrl = participantProfiles[p.id]?.avatarUrl
                                            ?: p.userId?.let { avatarByUserId[it] },
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = if (p.id == myParticipantId) "${p.name} (You)" else p.name,
                                            style = MaterialTheme.typography.bodyLarge,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                        if (checked && amountMinor > 0L) {
                                            TnumText(
                                                text = formatMoney(previewMinor, groupCurrency, groupCurrencyCode),
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.primary,
                                            )
                                        }
                                    }
                                    if (checked && splitMode != "EVENLY") {
                                        OutlinedTextField(
                                            value = shareInputs[p.id].orEmpty(),
                                            onValueChange = { shareInputs[p.id] = it },
                                            singleLine = true,
                                            suffix = {
                                                Text(
                                                    when (splitMode) {
                                                        "BY_PERCENTAGE" -> "%"
                                                        "BY_AMOUNT" -> groupCurrency
                                                        else -> "x"
                                                    },
                                                )
                                            },
                                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                            modifier = Modifier.widthIn(min = 92.dp, max = 112.dp),
                                            shape = RoundedCornerShape(12.dp),
                                        )
                                    }
                                }
                            }

                            if (splitValidationError != null) {
                                Text(
                                    text = splitValidationError,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.error,
                                )
                            }
                        }
                    }

                    // Recurrence & Notes
                    SplityCard {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Icon(Icons.Rounded.Repeat, contentDescription = null, modifier = Modifier.size(18.dp), tint = MaterialTheme.colorScheme.primary)
                                Text("Repeat", style = MaterialTheme.typography.titleMedium)
                            }
                            val repeatScroll = rememberScrollState()
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalFadingEdge(repeatScroll)
                                    .horizontalScroll(repeatScroll),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                RECURRENCE_OPTIONS.forEach { (key, label) ->
                                    FilterChip(
                                        selected = recurrenceRule == key,
                                        onClick = { recurrenceRule = key },
                                        label = { Text(label, maxLines = 1, softWrap = false) },
                                    )
                                }
                            }
                            OutlinedTextField(
                                value = notes,
                                onValueChange = { notes = it },
                                label = { Text("Notes (optional)") },
                                leadingIcon = { Icon(Icons.Rounded.Notes, contentDescription = null) },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(14.dp),
                                minLines = 2,
                                maxLines = 4,
                            )
                        }
                    }

                    if (!errorMessage.isNullOrBlank()) {
                        Text(
                            text = errorMessage,
                            color = MaterialTheme.colorScheme.error,
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }

                    val canSubmit = !isSaving &&
                        title.trim().length >= 2 &&
                        amountMinor > 0L &&
                        paidById.isNotBlank() &&
                        splitValidationError == null

                    Button(
                        onClick = {
                            if (isSaving) return@Button
                            val paidForPayload = activeParticipantIds.map { id ->
                                val shares = when (splitMode) {
                                    "EVENLY" -> 1L
                                    "BY_AMOUNT" -> majorStringToMinor(shareInputs[id].orEmpty(), groupCurrencyCode) ?: 0L
                                    "BY_PERCENTAGE" -> {
                                        val pct = shareInputs[id]?.replace(",", ".")?.toDoubleOrNull() ?: 0.0
                                        (pct * 100.0).roundToLong()
                                    }
                                    else -> {
                                        val weight = shareInputs[id]?.replace(",", ".")?.toDoubleOrNull() ?: 1.0
                                        (weight * 100.0).roundToLong().coerceAtLeast(1L)
                                    }
                                }
                                PaidForShareInput(participant = id, shares = shares)
                            }

                            onSave(
                                ExpenseFormValuesPayload(
                                    expenseDate = expenseDate,
                                    title = title.trim(),
                                    category = selectedCategoryId,
                                    amount = amountMinor,
                                    paidBy = paidById,
                                    paidFor = paidForPayload,
                                    splitMode = splitMode,
                                    saveDefaultSplittingOptions = false,
                                    isReimbursement = existingExpense?.isReimbursement ?: false,
                                    notes = notes.trim().ifEmpty { null },
                                    recurrenceRule = recurrenceRule,
                                ),
                            )
                        },
                        enabled = canSubmit,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp),
                        shape = RoundedCornerShape(16.dp),
                    ) {
                        if (isSaving) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(20.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.onPrimary,
                            )
                        } else {
                            Icon(Icons.Rounded.Check, contentDescription = null, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.size(8.dp))
                            Text(if (existingExpense == null) "Save Expense" else "Update Expense")
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                }
            }
        }
    }
}
