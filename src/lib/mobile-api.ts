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

export function mobileErrorResponse(err: unknown, context = 'Mobile API') {
  console.error(`[${context}]`, err)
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
  const status = lower.includes('only the group admin')
    ? 403
    : lower.includes('not found')
      ? 404
      : 400
  return NextResponse.json({ error: message }, { status })
}
