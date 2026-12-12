import { linkUserInvitesByEmail } from '@/lib/api'
import {
  resolveOriginFromHeaders,
  sanitizeNextPath,
} from '@/lib/supabase/redirect'
import { createClient } from '@/lib/supabase/server'
import { type EmailOtpType } from '@supabase/supabase-js'
import { type NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = sanitizeNextPath(searchParams.get('next'))

  const redirectOrigin =
    process.env.NODE_ENV === 'development'
      ? origin
      : (resolveOriginFromHeaders(request.headers) ?? origin)

  if (tokenHash && type) {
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

  return NextResponse.redirect(`${redirectOrigin}/auth/error`)
}
