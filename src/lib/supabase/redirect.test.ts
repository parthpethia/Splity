import { resolveOriginFromHeaders, sanitizeNextPath } from './redirect'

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

describe('resolveOriginFromHeaders', () => {
  const makeHeaders = (entries: Record<string, string>) => ({
    get: (name: string) => entries[name.toLowerCase()] ?? null,
  })

  it('prefers x-forwarded-host and x-forwarded-proto', () => {
    expect(
      resolveOriginFromHeaders(
        makeHeaders({
          'x-forwarded-host': 'splitsy.pethiya.com, proxy.internal',
          'x-forwarded-proto': 'https',
          host: 'internal:3000',
        }),
      ),
    ).toBe('https://splitsy.pethiya.com')
  })

  it('uses http for localhost when proto is omitted', () => {
    expect(
      resolveOriginFromHeaders(makeHeaders({ host: 'localhost:3000' })),
    ).toBe('http://localhost:3000')
  })

  it('returns null when host is missing or malformed', () => {
    expect(resolveOriginFromHeaders(makeHeaders({}))).toBeNull()
    expect(
      resolveOriginFromHeaders(makeHeaders({ host: 'bad host/path' })),
    ).toBeNull()
  })
})
