/**
 * Ensures post-auth redirects stay on same-origin relative paths and cannot be
 * abused for open redirects (e.g. `//evil.com` or `https://evil.com`).
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  fallback = '/groups',
): string {
  if (!next || typeof next !== 'string') return fallback
  const trimmed = next.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback
  }
  return trimmed
}

/**
 * Resolves the public origin (scheme + host) from forwarded/host headers on
 * reverse proxies such as Vercel, returning `null` if unavailable or invalid.
 */
export function resolveOriginFromHeaders(
  requestHeaders: Pick<Headers, 'get'>,
): string | null {
  const rawHost =
    requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host')
  const host = rawHost?.split(',')[0]?.trim()
  if (!host) return null

  const rawProto = requestHeaders.get('x-forwarded-proto')
  const protoCandidate = rawProto?.split(',')[0]?.trim().toLowerCase()
  const protocol =
    protoCandidate === 'http' || protoCandidate === 'https'
      ? protoCandidate
      : host.startsWith('localhost') ||
          host.startsWith('127.0.0.1') ||
          host.startsWith('10.0.2.2')
        ? 'http'
        : 'https'

  try {
    const parsed = new URL(`${protocol}://${host}`)
    if (parsed.username || parsed.password || parsed.pathname !== '/') {
      return null
    }
    return parsed.origin
  } catch {
    return null
  }
}
