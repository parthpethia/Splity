import { linkUserInvitesByEmail } from '@/lib/api'
import {
  resolveOriginFromHeaders,
  sanitizeNextPath,
} from '@/lib/supabase/redirect'
import { createClient } from '@/lib/supabase/server'
import { type EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const fallbackNext = type === 'recovery' ? '/reset-password' : '/groups'
  const next = sanitizeNextPath(searchParams.get('next'), fallbackNext)
  const isRecovery = type === 'recovery' || next.startsWith('/reset-password')
  const errorSuffix = isRecovery ? '?reason=recovery' : ''

  const redirectOrigin =
    process.env.NODE_ENV === 'development'
      ? origin
      : (resolveOriginFromHeaders(request.headers) ?? origin)

  if (tokenHash && type) {
    // Do not consume single-use recovery tokens on a server GET (email security
    // scanners often prefetch links). Forward to /reset-password so client JS
    // verifies the token_hash in the user's browser.
    if (isRecovery) {
      const resetUrl = new URL(`${redirectOrigin}/reset-password`)
      resetUrl.searchParams.set('token_hash', tokenHash)
      resetUrl.searchParams.set('type', type)
      if (next && next !== '/reset-password') {
        resetUrl.searchParams.set('next', next)
      }
      return NextResponse.redirect(resetUrl)
    }

    const supabase = await createClient()
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    })
    if (!error) {
      if (data.user?.id && data.user?.email) {
        try {
          await linkUserInvitesByEmail(data.user.id, data.user.email)
        } catch (err) {
          console.error('Failed to link invites on auth confirm:', err)
        }
      }
      return NextResponse.redirect(`${redirectOrigin}${next}`)
    }
  }

  return NextResponse.redirect(`${redirectOrigin}/auth/error${errorSuffix}`)
}
