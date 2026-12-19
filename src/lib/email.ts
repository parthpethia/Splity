import { effectiveBaseUrl, env } from './env'

const DEFAULT_FROM_EMAIL = 'Splitsy <onboarding@resend.dev>'

export type InviteEmailResult = {
  sent: boolean
  id?: string
  reason?: string
}

export type SendFriendInviteParams = {
  to: string
  friendName: string
  inviterName: string
  inviterEmail?: string | null
  nextPath?: string
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function buildFriendInviteUrl(
  email: string,
  nextPath = '/friends',
): string {
  const baseUrl = effectiveBaseUrl.replace(/\/+$/, '')
  const params = new URLSearchParams({
    email,
    next: nextPath,
  })
  return `${baseUrl}/signup?${params.toString()}`
}

export async function sendFriendInviteEmail({
  to,
  friendName,
  inviterName,
  inviterEmail,
  nextPath = '/friends',
}: SendFriendInviteParams): Promise<InviteEmailResult> {
  const apiKey = env.RESEND_API_KEY
  if (!apiKey) {
    return {
      sent: false,
      reason: 'RESEND_API_KEY is not configured.',
    }
  }

  const from = env.RESEND_FROM_EMAIL ?? DEFAULT_FROM_EMAIL
  const signupUrl = buildFriendInviteUrl(to, nextPath)
  const safeFriendName = escapeHtml(friendName)
  const safeInviterName = escapeHtml(inviterName)
  const safeSignupUrl = escapeHtml(signupUrl)
  const inviterContact = inviterEmail
    ? `${inviterName} (${inviterEmail})`
    : inviterName

  const subject = `${inviterName} invited you to split expenses on Splitsy`

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
      <h2 style="margin: 0 0 12px; font-size: 20px; color: #059669;">You're invited to Splitsy</h2>
      <p style="margin: 0 0 16px; line-height: 1.5; font-size: 15px;">
        Hi ${safeFriendName},
      </p>
      <p style="margin: 0 0 16px; line-height: 1.5; font-size: 15px;">
        <strong>${safeInviterName}</strong> added you as a friend on <strong>Splitsy</strong> to track and split shared expenses together.
      </p>
      <p style="margin: 24px 0;">
        <a href="${safeSignupUrl}" style="display: inline-block; background-color: #059669; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 20px; border-radius: 8px;">
          Create your free account
        </a>
      </p>
      <p style="margin: 0 0 8px; line-height: 1.5; font-size: 13px; color: #4b5563;">
        Sign up using <strong>${escapeHtml(to)}</strong> and your shared expenses and balances will link automatically.
      </p>
      <p style="margin: 0; line-height: 1.5; font-size: 12px; color: #6b7280;">
        Or copy this link: <a href="${safeSignupUrl}" style="color: #059669;">${safeSignupUrl}</a>
      </p>
    </div>
  `.trim()

  const text = [
    `Hi ${friendName},`,
    '',
    `${inviterContact} added you as a friend on Splitsy to track and split shared expenses together.`,
    '',
    `Create your free account using ${to} so your shared expenses link automatically:`,
    signupUrl,
  ].join('\n')

  try {
    const { Resend } = await import('resend')
    const resend = new Resend(apiKey)
    const { data, error } = await resend.emails.send({
      from,
      to: [to],
      subject,
      html,
      text,
      ...(inviterEmail ? { replyTo: inviterEmail } : {}),
    })

    if (error) {
      return {
        sent: false,
        reason: error.message || 'Failed to send invite email via Resend.',
      }
    }

    return {
      sent: true,
      id: data?.id,
    }
  } catch (err) {
    return {
      sent: false,
      reason:
        err instanceof Error
          ? err.message
          : 'Unexpected error sending invite email.',
    }
  }
}
