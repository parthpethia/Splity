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
