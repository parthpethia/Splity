import {
  isValidPhoneNumber,
  looksLikePhoneInput,
  maskEmailForDisplay,
  normalizePhoneNumber,
} from './phone'

describe('phone helpers', () => {
  it('normalizes Indian and international phone numbers to canonical E.164', () => {
    expect(normalizePhoneNumber('9876543210')).toBe('+919876543210')
    expect(normalizePhoneNumber('09876543210')).toBe('+919876543210')
    expect(normalizePhoneNumber('919876543210')).toBe('+919876543210')
    expect(normalizePhoneNumber('+91 98765 43210')).toBe('+919876543210')
    expect(normalizePhoneNumber('+1 (415) 555-2671')).toBe('+14155552671')
    expect(normalizePhoneNumber('0044 7700 900077')).toBe('+447700900077')
  })

  it('rejects invalid phone strings', () => {
    expect(normalizePhoneNumber('')).toBeNull()
    expect(normalizePhoneNumber('12345')).toBeNull()
    expect(normalizePhoneNumber('user@example.com')).toBeNull()
    expect(isValidPhoneNumber('abc1234567')).toBe(false)
    expect(isValidPhoneNumber('9876543210')).toBe(true)
  })

  it('detects phone vs email inputs and masks email safely', () => {
    expect(looksLikePhoneInput('9876543210')).toBe(true)
    expect(looksLikePhoneInput('+91 98765 43210')).toBe(true)
    expect(looksLikePhoneInput('aarav@example.com')).toBe(false)
    expect(maskEmailForDisplay('aarav@gmail.com')).toBe('aa***@gmail.com')
  })
})
