import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { getSupabaseConfig } from './config'

const PROTECTED_PAGE_PREFIXES = ['/groups', '/friends', '/account']
const PROTECTED_API_PREFIXES = ['/api/trpc', '/api/s3-upload', '/api/mobile']
const PUBLIC_API_PREFIXES = ['/api/mobile/auth']
const AUTH_PAGE_PATHS = ['/login', '/signup']

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

export async function updateSession(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const isProtectedPage = matchesPrefix(pathname, PROTECTED_PAGE_PREFIXES)
  const isProtectedApi =
    matchesPrefix(pathname, PROTECTED_API_PREFIXES) &&
    !matchesPrefix(pathname, PUBLIC_API_PREFIXES)
  const isAuthPage = AUTH_PAGE_PATHS.includes(pathname)

  // Public routes, health probes, and unauthenticated auth endpoints (/api/mobile/auth)
  // do not need a Supabase session lookup.
  if (!isProtectedPage && !isProtectedApi && !isAuthPage) {
    return NextResponse.next({ request })
  }

  // On /login and /signup, skip calling Supabase if the browser has no Supabase auth cookie.
  if (
    isAuthPage &&
    !request.cookies.getAll().some((c) => c.name.startsWith('sb-'))
  ) {
    return NextResponse.next({ request })
  }

  const { url, publishableKey, isConfigured } = getSupabaseConfig()
  if (!isConfigured || !url || !publishableKey) {
    if (isProtectedApi) {
      return NextResponse.json(
        { error: 'Authentication service is not configured.' },
        { status: 503 },
      )
    }
    if (isProtectedPage) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      loginUrl.searchParams.set('next', `${pathname}${search}`)
      return NextResponse.redirect(loginUrl)
    }
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        )
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        )
        if (headers) {
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          )
        }
      },
    },
  })

  // Do not run code between createServerClient and supabase.auth.getClaims().
  const authHeader = request.headers.get('authorization')
  const bearerToken =
    authHeader && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim() || null
      : null
  const { data } = bearerToken
    ? await supabase.auth.getClaims(bearerToken)
    : await supabase.auth.getClaims()
  const isAuthenticated = Boolean(data?.claims?.sub)

  if (!isAuthenticated && isProtectedApi) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!isAuthenticated && isProtectedPage) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.searchParams.set('next', `${pathname}${search}`)
    return NextResponse.redirect(loginUrl)
  }

  if (isAuthenticated && isAuthPage) {
    const groupsUrl = request.nextUrl.clone()
    groupsUrl.pathname = '/groups'
    groupsUrl.search = ''
    return NextResponse.redirect(groupsUrl)
  }

  return supabaseResponse
}
