import { effectiveBaseUrl, env } from '@/lib/env'
import { resolveOriginFromHeaders } from '@/lib/supabase/redirect'
import { headers } from 'next/headers'

function isLocalhostUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '10.0.2.2'
  } catch {
    return false
  }
}

/**
 * Resolves the public origin for auth confirmation links and email invites.
 * Prefers the live incoming request origin when non-localhost so production
 * deployments never emit `http://localhost:3000` links even if a local env var
 * was left set.
 */
export async function resolveRequestBaseUrl(
  request?: Request,
): Promise<string> {
  const headerStore = request ? request.headers : await headers()
  const requestOrigin = resolveOriginFromHeaders(headerStore)

  if (requestOrigin && !isLocalhostUrl(requestOrigin)) {
    return requestOrigin.replace(/\/+$/, '')
  }

  if (env.BASE_URL && !isLocalhostUrl(env.BASE_URL)) {
    return env.BASE_URL.replace(/\/+$/, '')
  }

  if (!isLocalhostUrl(effectiveBaseUrl)) {
    return effectiveBaseUrl.replace(/\/+$/, '')
  }

  return (requestOrigin ?? effectiveBaseUrl).replace(/\/+$/, '')
}
