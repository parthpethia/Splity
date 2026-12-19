package app.splity.android.data.remote

import app.splity.android.core.SplityLogger
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Dns
import okhttp3.OkHttpClient
import okhttp3.Request
import java.net.InetAddress
import java.net.URLEncoder
import java.net.UnknownHostException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/**
 * Resolves hostnames using system DNS first and falls back to DNS-over-HTTPS
 * (Cloudflare 1.1.1.1, then Google 8.8.8.8) when ISP/router DNS returns NXDOMAIN
 * or fails for newly provisioned domains.
 */
object ResilientDns : Dns {
    private const val CACHE_TTL_MS = 5 * 60 * 1000L
    private val ipv4Regex = Regex("""^\d{1,3}(?:\.\d{1,3}){3}$""")

    private data class CachedEntry(
        val addresses: List<InetAddress>,
        val expiresAtMs: Long,
    )

    private val cache = ConcurrentHashMap<String, CachedEntry>()

    private val dohClient = OkHttpClient.Builder()
        .connectTimeout(6, TimeUnit.SECONDS)
        .readTimeout(6, TimeUnit.SECONDS)
        .build()

    override fun lookup(hostname: String): List<InetAddress> {
        val normalized = hostname.trim().lowercase()
        if (normalized.isEmpty()) {
            throw UnknownHostException("Empty hostname")
        }
        if (ipv4Regex.matches(normalized) || normalized.contains(':')) {
            return Dns.SYSTEM.lookup(normalized)
        }

        val now = System.currentTimeMillis()
        cache[normalized]?.let { entry ->
            if (entry.expiresAtMs > now && entry.addresses.isNotEmpty()) {
                return entry.addresses
            }
        }

        val systemError = try {
            val result = Dns.SYSTEM.lookup(normalized)
            if (result.isNotEmpty()) {
                cache[normalized] = CachedEntry(result, now + CACHE_TTL_MS)
                return result
            }
            null
        } catch (err: UnknownHostException) {
            err
        }

        val encoded = URLEncoder.encode(normalized, "UTF-8")
        val dohEndpoints = listOf(
            "https://1.1.1.1/dns-query?name=$encoded&type=A",
            "https://8.8.8.8/resolve?name=$encoded&type=A",
        )

        for (endpoint in dohEndpoints) {
            val resolved = resolveViaDoh(endpoint)
            if (resolved.isNotEmpty()) {
                SplityLogger.w("DNS", "Resolved $normalized via DoH fallback (${resolved.size} IPs)")
                cache[normalized] = CachedEntry(resolved, now + CACHE_TTL_MS)
                return resolved
            }
        }

        throw systemError ?: UnknownHostException("Unable to resolve host \"$normalized\"")
    }

    private fun resolveViaDoh(url: String): List<InetAddress> = runCatching {
        val req = Request.Builder()
            .url(url)
            .header("Accept", "application/dns-json")
            .get()
            .build()

        dohClient.newCall(req).execute().use { res ->
            if (!res.isSuccessful) return emptyList()
            val body = res.body?.string().orEmpty()
            parseDohIpv4Addresses(body).mapNotNull { ip ->
                runCatching { InetAddress.getByName(ip) }.getOrNull()
            }
        }
    }.getOrDefault(emptyList())

    internal fun parseDohIpv4Addresses(rawJson: String): List<String> {
        if (rawJson.isBlank()) return emptyList()
        return runCatching {
            val root = Json.parseToJsonElement(rawJson).jsonObject
            val answers = root["Answer"]?.jsonArray ?: return emptyList()
            answers.mapNotNull { elem ->
                val obj = elem.jsonObject
                val type = obj["type"]?.jsonPrimitive?.intOrNull
                val data = obj["data"]?.jsonPrimitive?.content?.trim()
                if (type == 1 && data != null && ipv4Regex.matches(data)) data else null
            }.distinct()
        }.getOrDefault(emptyList())
    }
}
