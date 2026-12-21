import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSupabaseConfig, requireSupabaseConfig } from './config'

/**
 * Creates a stateless implicit-flow Supabase client for recovery emails so
 * reset links work across browsers and email apps without requiring a local
 * PKCE `code_verifier` cookie.
 */
export function createImplicitAuthClient() {
  const { url, publishableKey } = requireSupabaseConfig()
  return createSupabaseClient(url, publishableKey, {
    auth: {
      flowType: 'implicit',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

export type AuthenticatedUser = {
  id: string
  email: string | null
  fullName: string | null
}

export async function createClient() {
  const { url, publishableKey } = requireSupabaseConfig()
  const cookieStore = await cookies()

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          )
        } catch {
          // Called from a Server Component; proxy.ts handles cookie refresh.
        }
      },
    },
  })
}

async function getBearerToken(): Promise<string | null> {
  try {
    const headerStore = await headers()
    const auth = headerStore.get('authorization')
    if (auth && auth.toLowerCase().startsWith('bearer ')) {
      const token = auth.slice(7).trim()
      return token || null
    }
  } catch {
    // headers() may be unavailable outside a request context.
  }
  return null
}

/**
 * Verifies the user's JWT claims via Supabase Auth's local JWKS / WebCrypto check.
 * Supports both cookie sessions (web) and `Authorization: Bearer <jwt>` (mobile).
 * Returns null if unauthenticated or if Supabase is not configured.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  if (!getSupabaseConfig().isConfigured) {
    return null
  }

  const supabase = await createClient()
  const bearerToken = await getBearerToken()
  const { data, error } = bearerToken
    ? await supabase.auth.getClaims(bearerToken)
    : await supabase.auth.getClaims()
  if (error || !data?.claims?.sub) {
    return null
  }

  const claims = data.claims as {
    sub: string
    email?: string
    user_metadata?: { full_name?: string; name?: string }
  }

  return {
    id: claims.sub,
    email: claims.email ?? null,
    fullName:
      claims.user_metadata?.full_name ?? claims.user_metadata?.name ?? null,
  }
}

export async function requireAuthenticatedUser(redirectTo = '/groups') {
  const user = await getAuthenticatedUser()
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(redirectTo)}`)
  }
  return user
}
