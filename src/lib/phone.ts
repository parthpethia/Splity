/**
 * Normalizes a phone number into canonical E.164 format (e.g. "+919876543210").
 * Supports:
 *  - International numbers with leading `+` (8 to 15 digits) or `00` prefix
 *  - 10-digit Indian mobile numbers (starting with 6-9) -> `+91<digits>`
 *  - 11-digit Indian numbers starting with `0` (`09876543210`) -> `+91<digits>`
 *  - 12-digit Indian numbers starting with `91` (`919876543210`) -> `+91<digits>`
 */
export function normalizePhoneNumber(raw?: string | null): string | null {
  if (!raw) return null
  const stripped = raw.trim().replace(/[\s\-().]/g, '')
  if (!stripped) return null

  const withPlus = stripped.startsWith('00')
    ? `+${stripped.slice(2)}`
    : stripped

  if (withPlus.startsWith('+')) {
    return /^\+[1-9]\d{7,14}$/.test(withPlus) ? withPlus : null
  }

  if (!/^\d+$/.test(withPlus)) return null

  if (/^[6-9]\d{9}$/.test(withPlus)) {
    return `+91${withPlus}`
  }

  if (/^0[6-9]\d{9}$/.test(withPlus)) {
    return `+91${withPlus.slice(1)}`
  }

  if (/^91[6-9]\d{9}$/.test(withPlus)) {
    return `+${withPlus}`
  }

  return null
}

export function isValidPhoneNumber(raw?: string | null): boolean {
  return normalizePhoneNumber(raw) !== null
}

export function looksLikePhoneInput(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.includes('@')) return false
  return /^[+\d][\d\s\-().]{6,}$/.test(trimmed)
}

export function maskEmailForDisplay(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return 'your email'
  const visible = local.slice(0, Math.min(2, local.length))
  return `${visible}***@${domain}`
}
