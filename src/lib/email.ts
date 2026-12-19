import { effectiveBaseUrl, env } from './env'

const DEFAULT_FROM_EMAIL = 'Splitsy <noreply@splity.pethiya.com>'

export type InviteEmailResult = {
  sent: boolean
  id?: string
  reason?: string
}

export type GroupInviteEmailResult = InviteEmailResult & {
  signupUrl?: string
}

export type SendFriendInviteParams = {
  to: string
  friendName: string
  inviterName: string
  inviterEmail?: string | null
  nextPath?: string
  baseUrl?: string
}

export type SendGroupInviteParams = {
  to: string
  participantName: string
  groupName: string
  groupId: string
  inviterName: string
  inviterEmail?: string | null
  baseUrl?: string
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
  baseUrlOverride?: string,
): string {
  const baseUrl = (baseUrlOverride || effectiveBaseUrl).replace(/\/+$/, '')
  const params = new URLSearchParams({
    email,
    next: nextPath,
  })
  return `${baseUrl}/signup?${params.toString()}`
}

async function sendResendEmail(params: {
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string | null
}): Promise<InviteEmailResult> {
  const apiKey = env.RESEND_API_KEY
  if (!apiKey) {
    return {
      sent: false,
      reason: 'RESEND_API_KEY is not configured.',
    }
  }

  const from = env.RESEND_FROM_EMAIL ?? DEFAULT_FROM_EMAIL
  try {
    const { Resend } = await import('resend')
    const resend = new Resend(apiKey)
    const { data, error } = await resend.emails.send({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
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

export async function sendFriendInviteEmail({
  to,
  friendName,
  inviterName,
  inviterEmail,
  nextPath = '/friends',
  baseUrl,
}: SendFriendInviteParams): Promise<InviteEmailResult> {
  const signupUrl = buildFriendInviteUrl(to, nextPath, baseUrl)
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

  return sendResendEmail({
    to,
    subject,
    html,
    text,
    replyTo: inviterEmail,
  })
}

export async function sendGroupInviteEmail({
  to,
  participantName,
  groupName,
  groupId,
  inviterName,
  inviterEmail,
  baseUrl,
}: SendGroupInviteParams): Promise<GroupInviteEmailResult> {
  const signupUrl = buildFriendInviteUrl(to, `/groups/${groupId}`, baseUrl)
  const safeName = escapeHtml(participantName)
  const safeGroup = escapeHtml(groupName)
  const safeInviter = escapeHtml(inviterName)
  const safeUrl = escapeHtml(signupUrl)
  const inviterContact = inviterEmail
    ? `${inviterName} (${inviterEmail})`
    : inviterName

  const subject = `${inviterName} added you to "${groupName}" on Splitsy`

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
      <h2 style="margin: 0 0 12px; font-size: 20px; color: #059669;">You're invited to "${safeGroup}"</h2>
      <p style="margin: 0 0 16px; line-height: 1.5; font-size: 15px;">
        Hi ${safeName},
      </p>
      <p style="margin: 0 0 16px; line-height: 1.5; font-size: 15px;">
        <strong>${safeInviter}</strong> added you to the group <strong>${safeGroup}</strong> on <strong>Splitsy</strong> to track and split shared expenses together.
      </p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="display: inline-block; background-color: #059669; color: #ffffff; text-decoration: none; font-weight: 600; padding: 12px 20px; border-radius: 8px;">
          Join "${safeGroup}" on Splitsy
        </a>
      </p>
      <p style="margin: 0 0 8px; line-height: 1.5; font-size: 13px; color: #4b5563;">
        Sign up or sign in with <strong>${escapeHtml(to)}</strong> and this group will appear in your Splitsy account automatically.
      </p>
      <p style="margin: 0; line-height: 1.5; font-size: 12px; color: #6b7280;">
        Or copy this link: <a href="${safeUrl}" style="color: #059669;">${safeUrl}</a>
      </p>
    </div>
  `.trim()

  const text = [
    `Hi ${participantName},`,
    '',
    `${inviterContact} added you to "${groupName}" on Splitsy to track and split shared expenses together.`,
    '',
    `Create your free account or sign in using ${to} to access the group:`,
    signupUrl,
  ].join('\n')

  const res = await sendResendEmail({
    to,
    subject,
    html,
    text,
    replyTo: inviterEmail,
  })
  return { ...res, signupUrl }
}
