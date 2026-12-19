package app.splity.android.data.remote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ResilientDnsTest {
    @Test
    fun parseDohIpv4Addresses_extractsTypeARecordsOnly() {
        val sample = """
            {
              "Status": 0,
              "Answer": [
                {"name": "splitsy.pethiya.com.", "type": 5, "TTL": 300, "data": "cname.vercel-dns.com."},
                {"name": "splitsy.pethiya.com.", "type": 1, "TTL": 1800, "data": "64.29.17.1"},
                {"name": "splitsy.pethiya.com.", "type": 1, "TTL": 1800, "data": "216.198.79.65"},
                {"name": "splitsy.pethiya.com.", "type": 1, "TTL": 1800, "data": "64.29.17.1"}
              ]
            }
        """.trimIndent()

        val result = ResilientDns.parseDohIpv4Addresses(sample)
        assertEquals(listOf("64.29.17.1", "216.198.79.65"), result)
    }

    @Test
    fun parseDohIpv4Addresses_handlesMissingOrMalformedJson() {
        assertTrue(ResilientDns.parseDohIpv4Addresses("").isEmpty())
        assertTrue(ResilientDns.parseDohIpv4Addresses("{\"Status\":3}").isEmpty())
        assertTrue(ResilientDns.parseDohIpv4Addresses("not json").isEmpty())
    }
}
