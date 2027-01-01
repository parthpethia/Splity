import { hasGroupAccess } from '@/lib/api'
import { GroupAccessError } from '@/lib/authz'
import { getAuthenticatedUser, type AuthenticatedUser } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { ZodError } from 'zod'

export async function requireMobileUser(): Promise<
  | { user: AuthenticatedUser; response?: never }
  | { user?: never; response: NextResponse }
> {
  const user = await getAuthenticatedUser()
  if (!user) {
    return {
      response: NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401 },
      ),
    }
  }
  return { user }
}

export async function requireMobileGroupAccess(
  userId: string,
  groupId: string,
): Promise<NextResponse | null> {
  const access = await hasGroupAccess(userId, groupId)
  if (!access.exists) {
    return NextResponse.json({ error: 'Group not found.' }, { status: 404 })
  }
  if (!access.allowed) {
    return NextResponse.json(
      { error: 'Not authorized to access this group.' },
      { status: 403 },
    )
  }
  return null
}

export function mobileErrorResponse(err: unknown, context = 'Mobile API') {
  console.error(`[${context}]`, err)
  if (err instanceof GroupAccessError) {
    const status =
      err.code === 'NOT_FOUND' ? 404 : err.code === 'FORBIDDEN' ? 403 : 400
    return NextResponse.json({ error: err.message }, { status })
  }
  if (err instanceof ZodError) {
    const first = err.issues[0]
    return NextResponse.json(
      {
        error: first?.message || 'Validation failed.',
        issues: err.issues,
      },
      { status: 400 },
    )
  }
  const message =
    err instanceof Error ? err.message : 'An unexpected error occurred.'
  const lower = message.toLowerCase()
  const status =
    lower.includes('only the group admin') ||
    lower.includes('only the involved member') ||
    lower.includes('not authorized') ||
    lower.includes('forbidden')
      ? 403
      : lower.includes('not found')
        ? 404
        : 400
  return NextResponse.json({ error: message }, { status })
}
