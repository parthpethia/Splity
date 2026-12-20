import { Currency } from './currency'

const UPI_ID_REGEX = /^[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z0-9]{2,32}$/

export function normalizeUpiId(raw?: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim().toLowerCase()
  return trimmed.length > 0 ? trimmed : null
}

export function isValidUpiId(upiId: string): boolean {
  return UPI_ID_REGEX.test(upiId.trim())
}

/**
 * Formats minor currency units to a clean UPI `am` string (e.g. 60000 -> "600.00").
 */
export function formatUpiAmount(
  amountMinorUnits: number,
  currency: Pick<Currency, 'decimal_digits'>,
): string {
  const factor = 10 ** currency.decimal_digits
  return (Math.abs(amountMinorUnits) / factor).toFixed(
    Math.min(2, currency.decimal_digits),
  )
}

/**
 * Builds an NPCI-compatible `upi://pay` URI for QR codes and Android/iOS UPI deep links.
 * Uses `%20` (encodeURIComponent) rather than `+` for spaces so GPay/PhonePe/Paytm parse names cleanly.
 */
export function buildUpiPayUri({
  upiId,
  payeeName,
  amountMinorUnits,
  currency,
  note,
}: {
  upiId: string
  payeeName: string
  amountMinorUnits?: number | null
  currency?: Pick<Currency, 'code' | 'symbol' | 'decimal_digits'> | null
  note?: string | null
}): string {
  const pa = normalizeUpiId(upiId) ?? upiId.trim()
  const pn = (payeeName.trim() || 'Splitsy User').slice(0, 60)
  const parts: string[] = [
    `pa=${encodeURIComponent(pa)}`,
    `pn=${encodeURIComponent(pn)}`,
    `cu=INR`,
  ]

  const isInr =
    !currency ||
    currency.code === 'INR' ||
    currency.symbol === '₹'

  if (
    isInr &&
    amountMinorUnits !== undefined &&
    amountMinorUnits !== null &&
    amountMinorUnits > 0
  ) {
    const decimalDigits = currency?.decimal_digits ?? 2
    parts.push(
      `am=${encodeURIComponent(formatUpiAmount(amountMinorUnits, { decimal_digits: decimalDigits }))}`,
    )
  }

  const cleanNote = note?.trim().slice(0, 80)
  if (cleanNote) {
    parts.push(`tn=${encodeURIComponent(cleanNote)}`)
  }

  return `upi://pay?${parts.join('&')}`
}
