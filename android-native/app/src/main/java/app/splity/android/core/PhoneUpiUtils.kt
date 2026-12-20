package app.splity.android.core

import android.graphics.Bitmap
import android.graphics.Color
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.util.Locale
import kotlin.math.abs

private val UPI_ID_REGEX = Regex("^[a-z0-9._-]{2,256}@[a-z0-9]{2,64}$")

fun normalizePhoneNumber(raw: String?): String? {
    val trimmed = raw?.trim().orEmpty()
    if (trimmed.isEmpty()) return null
    val digits = trimmed.filter { it.isDigit() }
    if (digits.length < 7 || digits.length > 15) return null

    if (trimmed.startsWith("+")) {
        return "+$digits"
    }
    if (trimmed.startsWith("00") && digits.length > 2) {
        return "+${digits.drop(2)}"
    }
    if (digits.length == 11 && digits.startsWith("0")) {
        val local = digits.drop(1)
        return if (Regex("^[6-9]\\d{9}$").matches(local)) "+91$local" else "+$digits"
    }
    if (digits.length == 10) {
        return if (Regex("^[6-9]\\d{9}$").matches(digits)) "+91$digits" else "+1$digits"
    }
    if (digits.length == 12 && digits.startsWith("91")) {
        return "+$digits"
    }
    return "+$digits"
}

fun isValidPhoneNumber(raw: String?): Boolean = normalizePhoneNumber(raw) != null

fun looksLikePhoneInput(raw: String): Boolean {
    val trimmed = raw.trim()
    if (trimmed.isEmpty() || trimmed.contains("@")) return false
    return Regex("^[+\\d\\s().-]+$").matches(trimmed) &&
        trimmed.count { it.isDigit() } >= 7
}

fun normalizeUpiId(raw: String?): String? {
    val cleaned = raw?.trim()?.lowercase(Locale.ROOT)?.replace(Regex("\\s+"), "").orEmpty()
    return cleaned.ifEmpty { null }
}

fun isValidUpiId(raw: String?): Boolean {
    val normalized = normalizeUpiId(raw) ?: return false
    return UPI_ID_REGEX.matches(normalized)
}

fun formatUpiAmount(amountMinor: Int): String {
    val safe = abs(amountMinor)
    val major = safe / 100
    val minor = safe % 100
    return if (minor == 0) "$major" else String.format(Locale.US, "%.2f", safe / 100.0)
}

private fun encodeQueryValue(value: String): String =
    URLEncoder.encode(value, StandardCharsets.UTF_8.name()).replace("+", "%20")

fun buildUpiPayUri(
    payeeUpiId: String,
    payeeName: String,
    amountMinor: Int? = null,
    currency: String = "INR",
    note: String? = null,
): String {
    val normalized = normalizeUpiId(payeeUpiId).orEmpty()
    val safeName = payeeName.trim().ifEmpty { "Splitsy Friend" }
    val safeCurrency = currency.trim().uppercase(Locale.ROOT).ifEmpty { "INR" }
    val params = mutableListOf(
        "pa=${encodeQueryValue(normalized)}",
        "pn=${encodeQueryValue(safeName)}",
        "cu=${encodeQueryValue(safeCurrency)}",
    )
    if (amountMinor != null && amountMinor > 0) {
        params.add("am=${encodeQueryValue(formatUpiAmount(amountMinor))}")
    }
    if (!note.isNullOrBlank()) {
        params.add("tn=${encodeQueryValue(note.trim().take(60))}")
    }
    return "upi://pay?${params.joinToString("&")}"
}

fun generateQrBitmap(content: String, sizePx: Int = 512): Bitmap? {
    if (content.isBlank()) return null
    return runCatching {
        val hints = mapOf(
            EncodeHintType.MARGIN to 1,
            EncodeHintType.CHARACTER_SET to "UTF-8",
        )
        val matrix = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, sizePx, sizePx, hints)
        val width = matrix.width
        val height = matrix.height
        val pixels = IntArray(width * height)
        for (y in 0 until height) {
            val offset = y * width
            for (x in 0 until width) {
                pixels[offset + x] = if (matrix.get(x, y)) Color.parseColor("#0F172A") else Color.WHITE
            }
        }
        Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888).apply {
            setPixels(pixels, 0, width, 0, 0, width, height)
        }
    }.getOrNull()
}
