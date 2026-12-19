package app.splity.android.core

import android.util.Log
import app.splity.android.BuildConfig
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class LogLevel { INFO, WARN, ERROR, NET }

data class LogEntry(
    val timestamp: String,
    val level: LogLevel,
    val tag: String,
    val message: String,
)

object SplityLogger {
    private const val ROOT_TAG = "Splity"
    private const val MAX_ENTRIES = 250

    private val timeFormat = SimpleDateFormat("HH:mm:ss.SSS", Locale.US)
    private val _entries = MutableStateFlow<List<LogEntry>>(emptyList())
    val entries: StateFlow<List<LogEntry>> = _entries.asStateFlow()

    fun i(tag: String, message: String) {
        if (!BuildConfig.DEBUG) return
        Log.i(ROOT_TAG, "[$tag] $message")
        append(LogLevel.INFO, tag, message)
    }

    fun w(tag: String, message: String) {
        if (!BuildConfig.DEBUG) return
        Log.w(ROOT_TAG, "[$tag] $message")
        append(LogLevel.WARN, tag, message)
    }

    fun e(tag: String, message: String, throwable: Throwable? = null) {
        if (BuildConfig.DEBUG) {
            val full = if (throwable != null) "$message: ${throwable.message}" else message
            Log.e(ROOT_TAG, "[$tag] $full", throwable)
            append(LogLevel.ERROR, tag, full)
        } else {
            Log.e(ROOT_TAG, "[$tag] $message")
        }
    }

    fun net(message: String) {
        if (!BuildConfig.DEBUG) return
        Log.d(ROOT_TAG, "[NET] $message")
        append(LogLevel.NET, "NET", message)
    }

    fun clear() {
        _entries.value = emptyList()
    }

    @Synchronized
    private fun append(level: LogLevel, tag: String, message: String) {
        val entry = LogEntry(
            timestamp = timeFormat.format(Date()),
            level = level,
            tag = tag,
            message = message,
        )
        val updated = (_entries.value + entry).takeLast(MAX_ENTRIES)
        _entries.value = updated
    }
}
