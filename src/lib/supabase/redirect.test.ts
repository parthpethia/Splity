import { sanitizeNextPath } from './redirect'

describe('sanitizeNextPath', () => {
  it('allows valid relative paths', () => {
    expect(sanitizeNextPath('/groups')).toBe('/groups')
    expect(sanitizeNextPath('/groups/abc123/expenses?tab=all')).toBe(
      '/groups/abc123/expenses?tab=all',
    )
    expect(sanitizeNextPath('/account')).toBe('/account')
  })

  it('rejects empty, external, protocol-relative, or backslash URLs', () => {
    expect(sanitizeNextPath(undefined)).toBe('/groups')
    expect(sanitizeNextPath(null)).toBe('/groups')
    expect(sanitizeNextPath('')).toBe('/groups')
    expect(sanitizeNextPath('https://evil.com')).toBe('/groups')
    expect(sanitizeNextPath('//evil.com/groups')).toBe('/groups')
    expect(sanitizeNextPath('/\\evil.com')).toBe('/groups')
  })
})
