import { linkUserInvitesByEmail } from '@/lib/api'
import {
  resolveOriginFromHeaders,
  sanitizeNextPath,
} from '@/lib/supabase/redirect'
import { createClient } from '@/lib/supabase/server'
import { type EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

function renderVerifiedPage(nextPath: string) {
  const safeNext = sanitizeNextPath(nextPath)
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Email Verified · Splitsy</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; min-height: 100dvh; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #fff7ed 0%, #fdf2f8 48%, #eef2ff 100%); color: #0f172a; padding: 20px; }
      .card { max-width: 420px; width: 100%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 28px; text-align: center; box-shadow: 0 16px 40px -12px rgba(109, 40, 217, 0.22); }
      .badge { width: 52px; height: 52px; border-radius: 16px; background: linear-gradient(135deg, #fdf2f8, #ede9fe); color: #6d28d9; display: inline-flex; align-items: center; justify-content: center; font-size: 26px; margin-bottom: 14px; }
      h1 { font-size: 22px; margin: 0 0 8px; }
      p { font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 20px; }
      a.btn { display: inline-block; width: 100%; box-sizing: border-box; background: linear-gradient(135deg, #f97316 0%, #ec4899 50%, #6d28d9 100%); color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 18px; border-radius: 9999px; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="badge">✓</div>
      <h1 id="title">Email verified!</h1>
      <p id="desc">Your Splitsy account is confirmed. You can now open the Splitsy Android app and sign in, or continue in your browser.</p>
      <a class="btn" id="cta" href="/login?next=${encodeURIComponent(safeNext)}">Continue to Splitsy</a>
    </div>
    <script>
      (function () {
        var hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        if (hash.get('type') === 'recovery' && hash.get('access_token')) {
          window.location.replace('/reset-password' + window.location.hash);
          return;
        }
        var err = hash.get('error_description') || hash.get('error');
        if (err) {
          document.getElementById('title').textContent = 'Verification issue';
          document.getElementById('desc').textContent = err;
          document.querySelector('.badge').textContent = '!';
        }
      })();
    </script>
  </body>
</html>`
  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const errorParam =
    searchParams.get('error_description') ?? searchParams.get('error')
  const fallbackNext = type === 'recovery' ? '/reset-password' : '/groups'
  const next = sanitizeNextPath(searchParams.get('next'), fallbackNext)
  const isRecovery = type === 'recovery' || next.startsWith('/reset-password')
  const errorSuffix = isRecovery ? '?reason=recovery' : ''

  const redirectOrigin =
    process.env.NODE_ENV === 'development'
      ? origin
      : (resolveOriginFromHeaders(request.headers) ?? origin)

  if (errorParam) {
    return NextResponse.redirect(`${redirectOrigin}/auth/error${errorSuffix}`)
  }

  const supabase = await createClient()

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      if (data.user?.id && data.user?.email) {
        await linkUserInvitesByEmail(data.user.id, data.user.email).catch(
          (err) => {
            console.error('Failed to link invites on auth callback:', err)
          },
        )
      }
      return NextResponse.redirect(`${redirectOrigin}${next}`)
    }
    return NextResponse.redirect(`${redirectOrigin}/auth/error${errorSuffix}`)
  }

  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    })
    if (!error) {
      if (data.user?.id && data.user?.email) {
        await linkUserInvitesByEmail(data.user.id, data.user.email).catch(
          (err) => {
            console.error('Failed to link invites on auth callback otp:', err)
          },
        )
      }
      return NextResponse.redirect(`${redirectOrigin}${next}`)
    }
    return NextResponse.redirect(`${redirectOrigin}/auth/error${errorSuffix}`)
  }

  // Supabase REST signups (e.g. from Android) verify on Supabase's server and
  // redirect here with `#access_token=...` in the URL hash fragment.
  return renderVerifiedPage(next)
}
