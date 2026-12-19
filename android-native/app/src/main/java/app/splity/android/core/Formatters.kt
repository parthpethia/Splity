package app.splity.android.core

import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Currency
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.math.abs
import kotlin.math.pow
import kotlin.math.roundToLong

private val ZERO_DECIMAL_CURRENCIES = setOf(
    "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"
)

fun decimalDigitsFor(currencyCode: String?): Int {
    val code = currencyCode?.uppercase(Locale.US) ?: return 2
    return if (code in ZERO_DECIMAL_CURRENCIES) 0 else 2
}

fun formatMoney(
    amountMinor: Long,
    currencySymbol: String = "₹",
    currencyCode: String? = "INR",
    showSign: Boolean = false,
): String {
    val digits = decimalDigitsFor(currencyCode)
    val divisor = 10.0.pow(digits)
    val value = abs(amountMinor) / divisor

    val locale = if (currencyCode.equals("INR", ignoreCase = true) || currencySymbol == "₹") {
        Locale("en", "IN")
    } else {
        Locale.getDefault()
    }

    val numberFormat = NumberFormat.getNumberInstance(locale).apply {
        minimumFractionDigits = if (digits == 0) 0 else 2
        maximumFractionDigits = digits
    }

    val formattedNumber = numberFormat.format(value)
    val symbol = when {
        currencyCode.equals("INR", ignoreCase = true) -> "₹"
        currencySymbol.isNotBlank() -> currencySymbol
        !currencyCode.isNullOrBlank() -> runCatching {
            Currency.getInstance(currencyCode).getSymbol(locale)
        }.getOrDefault(currencyCode)
        else -> "₹"
    }

    val sign = when {
        amountMinor < 0 -> "-"
        showSign && amountMinor > 0 -> "+"
        else -> ""
    }
    return "$sign$symbol$formattedNumber"
}

fun minorToMajorString(amountMinor: Long, currencyCode: String? = "INR"): String {
    val digits = decimalDigitsFor(currencyCode)
    if (digits == 0) return amountMinor.toString()
    val value = amountMinor / 10.0.pow(digits)
    return String.format(Locale.US, "%.${digits}f", value)
}

fun majorStringToMinor(input: String, currencyCode: String? = "INR"): Long? {
    val normalized = input.trim().replace(",", ".")
    if (normalized.isEmpty()) return null
    val parsed = normalized.toDoubleOrNull() ?: return null
    val digits = decimalDigitsFor(currencyCode)
    return (parsed * 10.0.pow(digits)).roundToLong()
}

fun formatIsoDateShort(isoDate: String?): String {
    if (isoDate.isNullOrBlank()) return ""
    return runCatching {
        val datePart = isoDate.take(10)
        val parser = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }
        val date = parser.parse(datePart) ?: return isoDate.take(10)
        SimpleDateFormat("dd MMM", Locale.getDefault()).format(date)
    }.getOrDefault(isoDate.take(10))
}

fun formatIsoDateFull(isoDate: String?): String {
    if (isoDate.isNullOrBlank()) return ""
    return runCatching {
        val datePart = isoDate.take(10)
        val parser = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }
        val date = parser.parse(datePart) ?: return isoDate.take(10)
        SimpleDateFormat("dd MMM yyyy", Locale.getDefault()).format(date)
    }.getOrDefault(isoDate.take(10))
}

fun formatTimestampRelative(isoTimestamp: String?): String {
    if (isoTimestamp.isNullOrBlank()) return ""
    return runCatching {
        val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }
        val date = parser.parse(isoTimestamp.take(19)) ?: return formatIsoDateShort(isoTimestamp)
        val diffMs = System.currentTimeMillis() - date.time
        val mins = diffMs / 60_000
        val hours = mins / 60
        val days = hours / 24
        when {
            mins < 1 -> "Just now"
            mins < 60 -> "${mins}m ago"
            hours < 24 -> "${hours}h ago"
            days < 7 -> "${days}d ago"
            else -> SimpleDateFormat("dd MMM", Locale.getDefault()).format(date)
        }
    }.getOrDefault(formatIsoDateShort(isoTimestamp))
}

fun todayIsoDate(): String {
    val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    return fmt.format(Date())
}

fun initialsOf(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    return when {
        parts.isEmpty() -> "?"
        parts.size == 1 -> parts[0].take(2).uppercase(Locale.getDefault())
        else -> "${parts[0].first()}${parts[1].first()}".uppercase(Locale.getDefault())
    }
}
