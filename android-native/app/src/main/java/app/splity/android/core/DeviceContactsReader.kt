package app.splity.android.core

import android.content.Context
import android.provider.ContactsContract
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class DeviceContact(
    val id: String,
    val name: String,
    val displayPhones: List<String>,
    val normalizedPhones: List<String>,
    val emails: List<String>,
) {
    val primaryPhone: String? get() = displayPhones.firstOrNull() ?: normalizedPhones.firstOrNull()
    val primaryEmail: String? get() = emails.firstOrNull()
}

private class MutableContactAccumulator(
    val id: String,
    var name: String,
    val displayPhones: LinkedHashSet<String> = LinkedHashSet(),
    val normalizedPhones: LinkedHashSet<String> = LinkedHashSet(),
    val emails: LinkedHashSet<String> = LinkedHashSet(),
)

/**
 * Reads contacts from the Android ContactsProvider on an IO dispatcher,
 * normalizing phone numbers into canonical E.164 format for Splitsy matching.
 */
suspend fun readDeviceContacts(context: Context, limit: Int = 1200): List<DeviceContact> =
    withContext(Dispatchers.IO) {
        val resolver = context.contentResolver
        val map = LinkedHashMap<String, MutableContactAccumulator>()

        resolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.Phone.CONTACT_ID,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME_PRIMARY,
                ContactsContract.CommonDataKinds.Phone.NUMBER,
            ),
            null,
            null,
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME_PRIMARY + " ASC",
        )?.use { cursor ->
            val idIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.CONTACT_ID)
            val nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME_PRIMARY)
            val numIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER)
            while (cursor.moveToNext()) {
                val cid = if (idIdx >= 0) cursor.getString(idIdx)?.trim() else null
                val name = if (nameIdx >= 0) cursor.getString(nameIdx)?.trim() else null
                val rawPhone = if (numIdx >= 0) cursor.getString(numIdx)?.trim() else null
                if (cid.isNullOrEmpty() || name.isNullOrEmpty() || rawPhone.isNullOrEmpty()) continue
                if (map.size >= limit && !map.containsKey(cid)) continue

                val acc = map.getOrPut(cid) { MutableContactAccumulator(cid, name) }
                if (acc.name.isBlank()) acc.name = name
                acc.displayPhones.add(rawPhone)
                normalizePhoneNumber(rawPhone)?.let { acc.normalizedPhones.add(it) }
            }
        }

        resolver.query(
            ContactsContract.CommonDataKinds.Email.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.Email.CONTACT_ID,
                ContactsContract.CommonDataKinds.Email.DISPLAY_NAME_PRIMARY,
                ContactsContract.CommonDataKinds.Email.ADDRESS,
            ),
            null,
            null,
            ContactsContract.CommonDataKinds.Email.DISPLAY_NAME_PRIMARY + " ASC",
        )?.use { cursor ->
            val idIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Email.CONTACT_ID)
            val nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Email.DISPLAY_NAME_PRIMARY)
            val emailIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Email.ADDRESS)
            while (cursor.moveToNext()) {
                val cid = if (idIdx >= 0) cursor.getString(idIdx)?.trim() else null
                val name = if (nameIdx >= 0) cursor.getString(nameIdx)?.trim() else null
                val rawEmail = if (emailIdx >= 0) cursor.getString(emailIdx)?.trim()?.lowercase() else null
                if (cid.isNullOrEmpty() || rawEmail.isNullOrEmpty() || !rawEmail.contains("@")) continue
                val resolvedName = name?.takeIf { it.isNotEmpty() } ?: rawEmail.substringBefore("@")
                if (map.size >= limit && !map.containsKey(cid)) continue

                val acc = map.getOrPut(cid) { MutableContactAccumulator(cid, resolvedName) }
                if (acc.name.isBlank()) acc.name = resolvedName
                acc.emails.add(rawEmail)
            }
        }

        map.values
            .filter { it.normalizedPhones.isNotEmpty() || it.emails.isNotEmpty() }
            .map {
                DeviceContact(
                    id = it.id,
                    name = it.name,
                    displayPhones = it.displayPhones.toList(),
                    normalizedPhones = it.normalizedPhones.toList(),
                    emails = it.emails.toList(),
                )
            }
            .sortedBy { it.name.lowercase() }
    }
