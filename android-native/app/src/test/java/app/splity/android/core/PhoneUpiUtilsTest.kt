package app.splity.android.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PhoneUpiUtilsTest {

    @Test
    fun normalizePhoneNumber_handlesIndianAndInternationalFormats() {
        assertEquals("+919876543210", normalizePhoneNumber("98765 43210"))
        assertEquals("+919876543210", normalizePhoneNumber("09876543210"))
        assertEquals("+919876543210", normalizePhoneNumber("+91 98765-43210"))
        assertEquals("+14155552671", normalizePhoneNumber("+1 (415) 555-2671"))
        assertNull(normalizePhoneNumber("12345"))
        assertNull(normalizePhoneNumber(""))
    }

    @Test
    fun looksLikePhoneInput_distinguishesEmailAndPhone() {
        assertTrue(looksLikePhoneInput("9876543210"))
        assertTrue(looksLikePhoneInput("+91 98765 43210"))
        assertFalse(looksLikePhoneInput("user@example.com"))
        assertFalse(looksLikePhoneInput("abc"))
    }

    @Test
    fun upiHelpers_validateAndBuildPaymentUri() {
        assertEquals("parth@okicici", normalizeUpiId("  PARTH @okicici "))
        assertTrue(isValidUpiId("parth.pethia@okicici"))
        assertTrue(isValidUpiId("9876543210@ybl"))
        assertFalse(isValidUpiId("not-a-upi"))
        assertFalse(isValidUpiId("a@b"))

        assertEquals("250", formatUpiAmount(25000))
        assertEquals("125.50", formatUpiAmount(12550))

        val uri = buildUpiPayUri(
            payeeUpiId = "Parth@okicici",
            payeeName = "Parth Pethia",
            amountMinor = 12550,
            currency = "INR",
            note = "Goa Trip",
        )
        assertTrue(uri.startsWith("upi://pay?"))
        assertTrue(uri.contains("pa=parth%40okicici"))
        assertTrue(uri.contains("pn=Parth%20Pethia"))
        assertTrue(uri.contains("am=125.50"))
        assertTrue(uri.contains("cu=INR"))
        assertTrue(uri.contains("tn=Goa%20Trip"))
    }
}
