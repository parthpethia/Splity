import { buildUpiPayUri, isValidUpiId, normalizeUpiId } from './upi'

describe('upi helpers', () => {
  it('validates and normalizes UPI IDs', () => {
    expect(normalizeUpiId('  Parth.P@OkICICI  ')).toBe('parth.p@okicici')
    expect(normalizeUpiId('   ')).toBeNull()
    expect(isValidUpiId('parth@okicici')).toBe(true)
    expect(isValidUpiId('9876543210@ybl')).toBe(true)
    expect(isValidUpiId('user_1-2@paytm')).toBe(true)
    expect(isValidUpiId('not-a-upi-id')).toBe(false)
    expect(isValidUpiId('a@b')).toBe(false)
    expect(isValidUpiId('user@bank.com')).toBe(false)
  })

  it('builds a valid upi://pay URI with INR amount and %20 spaces', () => {
    const uri = buildUpiPayUri({
      upiId: 'Aarav@OkICICI',
      payeeName: 'Aarav Mehta',
      amountMinorUnits: 60050,
      currency: { code: 'INR', symbol: '₹', decimal_digits: 2 },
      note: 'Splitsy Goa Trip',
    })

    expect(uri).toBe(
      'upi://pay?pa=aarav%40okicici&pn=Aarav%20Mehta&cu=INR&am=600.50&tn=Splitsy%20Goa%20Trip',
    )
  })

  it('omits amount when currency is not INR so payer enters INR amount safely', () => {
    const uri = buildUpiPayUri({
      upiId: 'aarav@ybl',
      payeeName: 'Aarav',
      amountMinorUnits: 2500,
      currency: { code: 'USD', symbol: '$', decimal_digits: 2 },
    })

    expect(uri).toBe('upi://pay?pa=aarav%40ybl&pn=Aarav&cu=INR')
  })
})
