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

export type SplitsyEmailDetailRow = {
  label: string
  value: string
}

export type SplitsyEmailHighlight = {
  dotColor: string
  title: string
  description: string
}

export type SplitsyEmailTemplateParams = {
  baseUrl: string
  preheader: string
  badge: string
  headingPrefix: string
  headingHighlight: string
  greeting: string
  bodyParagraphs: string[]
  ctaLabel: string
  ctaUrl: string
  detailRows?: SplitsyEmailDetailRow[]
  highlights?: SplitsyEmailHighlight[]
  footerNote: string
}

const DEFAULT_SPLITSY_HIGHLIGHTS: SplitsyEmailHighlight[] = [
  {
    dotColor: '#f97316',
    title: 'Equal & Flexible Splits',
    description: 'even, exact amounts, percentages, shares & itemized bills',
  },
  {
    dotColor: '#ec4899',
    title: '&#8377; INR &amp; UPI Ready',
    description: 'settle with GPay, PhonePe, Paytm, or 170+ currencies',
  },
  {
    dotColor: '#14b8a6',
    title: 'Web &amp; Android Synced',
    description: 'shared expenses and balances link automatically',
  },
]

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function resolveBaseUrl(baseUrlOverride?: string): string {
  return (baseUrlOverride || effectiveBaseUrl).replace(/\/+$/, '')
}

function renderDetailRows(rows: SplitsyEmailDetailRow[]): string {
  if (rows.length === 0) return ''

  const renderedRows = rows
    .map((row, index) => {
      const borderStyle =
        index < rows.length - 1 ? 'border-bottom:1px solid #ece8f8;' : ''
      return `
        <tr>
          <td style="padding:9px 0; ${borderStyle} font-size:12px; font-weight:600; color:#646787; text-transform:uppercase; letter-spacing:0.04em; vertical-align:top; width:38%;">
            ${escapeHtml(row.label)}
          </td>
          <td style="padding:9px 0; ${borderStyle} font-size:13px; font-weight:700; color:#13162b; text-align:right; vertical-align:top; word-break:break-word;">
            ${escapeHtml(row.value)}
          </td>
        </tr>
      `.trim()
    })
    .join('\n')

  return `
    <tr>
      <td class="splitsy-section-pad" style="padding:0 32px 22px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#faf9fe; border:1px solid #e9e4fa; border-radius:16px;">
          <tr>
            <td style="padding:8px 18px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                ${renderedRows}
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  `.trim()
}

function renderHighlights(highlights: SplitsyEmailHighlight[]): string {
  if (highlights.length === 0) return ''

  const items = highlights
    .map((item, index) =>
      `
        <tr>
          <td style="padding:${index === 0 ? '0 0 8px 0' : index === highlights.length - 1 ? '0' : '0 0 8px 0'}; font-size:13px; line-height:1.5; color:#31344d;">
            <span style="display:inline-block; width:8px; height:8px; border-radius:9999px; background-color:${item.dotColor}; margin-right:8px; vertical-align:middle;"></span>
            <strong style="color:#13162b;">${escapeHtml(item.title)}</strong> &mdash; ${item.description}
          </td>
        </tr>
      `.trim(),
    )
    .join('\n')

  return `
    <tr>
      <td class="splitsy-section-pad" style="padding:0 32px 22px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#faf9fe; border:1px solid #ece8f8; border-radius:16px;">
          <tr>
            <td style="padding:16px 18px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                ${items}
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  `.trim()
}

/**
 * Renders the unified Splitsy responsive HTML email shell used across web and
 * mobile email clients. All dynamic string inputs are HTML-escaped internally
 * except `highlights[].description`, which may include safe HTML entities.
 */
export function renderSplitsyEmailHtml({
  baseUrl,
  preheader,
  badge,
  headingPrefix,
  headingHighlight,
  greeting,
  bodyParagraphs,
  ctaLabel,
  ctaUrl,
  detailRows = [],
  highlights = DEFAULT_SPLITSY_HIGHLIGHTS,
  footerNote,
}: SplitsyEmailTemplateParams): string {
  const cleanBaseUrl = resolveBaseUrl(baseUrl)
  const logoUrl = escapeHtml(`${cleanBaseUrl}/splitsy-logo.png`)
  const privacyUrl = escapeHtml(`${cleanBaseUrl}/privacy`)
  const termsUrl = escapeHtml(`${cleanBaseUrl}/terms`)
  const safeCtaUrl = escapeHtml(ctaUrl)
  const safePreheader = escapeHtml(preheader)

  const paragraphsHtml = bodyParagraphs
    .map((paragraph, index) =>
      `
        <p style="margin:0${index < bodyParagraphs.length - 1 ? ' 0 12px 0' : ''}; font-size:15px; line-height:1.6; color:#4b4e68;">
          ${paragraph}
        </p>
      `.trim(),
    )
    .join('\n')

  return `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${escapeHtml(headingPrefix)} ${escapeHtml(headingHighlight)} &middot; Splitsy</title>
    <style>
      @media only screen and (max-width: 600px) {
        .splitsy-outer { padding: 16px 10px !important; }
        .splitsy-card { border-radius: 20px !important; }
        .splitsy-section-pad { padding-left: 20px !important; padding-right: 20px !important; }
        .splitsy-header-pad { padding: 24px 20px 14px 20px !important; }
        .splitsy-h1 { font-size: 22px !important; }
        .splitsy-cta-table { width: 100% !important; }
        .splitsy-cta-link { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; padding: 14px 18px !important; }
      }
    </style>
  </head>
  <body style="margin:0; padding:0; background-color:#f6f5fc; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#13162b; -webkit-font-smoothing:antialiased;">
    <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; line-height:1px; color:#f6f5fc;">
      ${safePreheader}
    </div>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="splitsy-outer" style="background-color:#f6f5fc; background-image:radial-gradient(circle at 12% 8%, rgba(249,115,22,0.08), transparent 44%), radial-gradient(circle at 88% 12%, rgba(109,40,217,0.10), transparent 46%); padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="splitsy-card" style="max-width:560px; background-color:#ffffff; border:1px solid #e4e0f5; border-radius:24px; overflow:hidden; box-shadow:0 18px 42px -14px rgba(109,40,217,0.18), 0 8px 20px -10px rgba(236,72,153,0.12);">
            <tr>
              <td height="6" style="height:6px; line-height:6px; font-size:1px; background-color:#7c3aed; background-image:linear-gradient(90deg, #fbbf24 0%, #f97316 24%, #ec4899 48%, #7c3aed 72%, #14b8a6 100%);">&nbsp;</td>
            </tr>

            <tr>
              <td align="center" class="splitsy-header-pad" style="padding:30px 32px 14px 32px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="center" style="padding-bottom:14px;">
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td align="center" valign="middle" style="background-color:#faf9fe; border:1px solid #ebe6fa; border-radius:16px; padding:8px;">
                            <img src="${logoUrl}" alt="Splitsy" width="44" height="44" style="display:block; width:44px; height:44px; border:0; outline:none; text-decoration:none;" />
                          </td>
                          <td style="padding-left:12px; text-align:left; vertical-align:middle;">
                            <div style="font-size:21px; line-height:1.1; font-weight:800; letter-spacing:-0.02em; color:#13162b;">Splitsy</div>
                            <div style="margin-top:3px; font-size:10px; line-height:1.1; font-weight:700; letter-spacing:0.12em; text-transform:uppercase; color:#6d28d9;">Free Expense Sharing</div>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td align="center">
                      <span style="display:inline-block; padding:5px 14px; border-radius:9999px; border:1px solid #ddd6fe; background-color:#faf5ff; background-image:linear-gradient(90deg, #fff7ed 0%, #fdf2f8 50%, #f5f3ff 100%); color:#6d28d9; font-size:11px; font-weight:700; letter-spacing:0.05em; text-transform:uppercase;">
                        ${escapeHtml(badge)}
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <tr>
              <td align="center" class="splitsy-section-pad" style="padding:6px 32px 20px 32px;">
                <h1 class="splitsy-h1" style="margin:0 0 12px 0; font-size:26px; line-height:1.22; font-weight:800; letter-spacing:-0.02em; color:#13162b;">
                  ${escapeHtml(headingPrefix)} <span style="color:#7c3aed;">${escapeHtml(headingHighlight)}</span>
                </h1>
                <p style="margin:0 0 10px 0; font-size:15px; line-height:1.6; font-weight:600; color:#13162b;">
                  ${greeting}
                </p>
                ${paragraphsHtml}
              </td>
            </tr>

            ${renderDetailRows(detailRows)}

            <tr>
              <td align="center" class="splitsy-section-pad" style="padding:2px 32px 26px 32px;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" class="splitsy-cta-table">
                  <tr>
                    <td align="center" style="border-radius:9999px; background-color:#6d28d9; background-image:linear-gradient(135deg, #f97316 0%, #ec4899 48%, #6d28d9 100%); box-shadow:0 12px 26px -10px rgba(236,72,153,0.50), 0 6px 16px -8px rgba(109,40,217,0.40);">
                      <a href="${safeCtaUrl}" target="_blank" class="splitsy-cta-link" style="display:inline-block; padding:14px 32px; font-size:15px; font-weight:700; color:#ffffff; text-decoration:none; border-radius:9999px; letter-spacing:0.01em;">
                        ${escapeHtml(ctaLabel)} &rarr;
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            ${renderHighlights(highlights)}

            <tr>
              <td class="splitsy-section-pad" style="padding:0 32px 24px 32px; border-bottom:1px solid #f0edf9;">
                <p style="margin:0 0 6px 0; font-size:12px; line-height:1.5; color:#646787; text-align:center;">
                  Button not working? Copy and paste this link into your browser:
                </p>
                <p style="margin:0; font-size:12px; line-height:1.5; word-break:break-all; overflow-wrap:anywhere; text-align:center;">
                  <a href="${safeCtaUrl}" style="color:#6d28d9; text-decoration:underline;">${safeCtaUrl}</a>
                </p>
              </td>
            </tr>

            <tr>
              <td align="center" class="splitsy-section-pad" style="padding:18px 32px 22px 32px; background-color:#fcfbfe;">
                <span style="display:inline-block; padding:5px 14px; border-radius:9999px; border:1px solid #e9e4fa; background-color:#f6f3ff; color:#6d28d9; font-size:11px; font-weight:700;">
                  &#8377; INR Ready &middot; UPI Settlements &middot; 100% Free
                </span>
                <p style="margin:12px 0 0 0; font-size:12px; line-height:1.5; color:#7c7f99;">
                  ${escapeHtml(footerNote)}
                </p>
              </td>
            </tr>
          </table>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;">
            <tr>
              <td align="center" style="padding:18px 16px 0 16px; font-size:12px; line-height:1.6; color:#7c7f99;">
                <strong style="color:#4b4e68;">Splitsy</strong> &middot; Free Expense Sharing on Web &amp; Android
                <br />
                <a href="${privacyUrl}" style="color:#7c7f99; text-decoration:underline;">Privacy Policy</a>
                &nbsp;&middot;&nbsp;
                <a href="${termsUrl}" style="color:#7c7f99; text-decoration:underline;">Terms</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim()
}

export function buildFriendInviteUrl(
  email: string,
  nextPath = '/friends',
  baseUrlOverride?: string,
): string {
  const baseUrl = resolveBaseUrl(baseUrlOverride)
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
  const resolvedBaseUrl = resolveBaseUrl(baseUrl)
  const signupUrl = buildFriendInviteUrl(to, nextPath, resolvedBaseUrl)
  const safeFriendName = escapeHtml(friendName)
  const safeInviterName = escapeHtml(inviterName)
  const safeEmail = escapeHtml(to)
  const inviterContact = inviterEmail
    ? `${inviterName} (${inviterEmail})`
    : inviterName

  const subject = `${inviterName} invited you to split expenses on Splitsy`

  const html = renderSplitsyEmailHtml({
    baseUrl: resolvedBaseUrl,
    preheader: `${inviterName} added you as a friend on Splitsy to split shared expenses together.`,
    badge: 'Friend Invitation',
    headingPrefix: 'Split expenses with',
    headingHighlight: inviterName,
    greeting: `Hi ${safeFriendName},`,
    bodyParagraphs: [
      `<strong style="color:#13162b;">${safeInviterName}</strong> added you as a friend on <strong style="color:#13162b;">Splitsy</strong> so you can track and settle shared expenses together.`,
      `Create your free account with <strong style="color:#13162b;">${safeEmail}</strong> and your shared expenses and balances will sync automatically.`,
    ],
    detailRows: [
      { label: 'Invited by', value: inviterName },
      { label: 'Split mode', value: '1-on-1 Friend Expenses' },
      { label: 'Your email', value: to },
    ],
    ctaLabel: 'Accept Invite & Join Free',
    ctaUrl: signupUrl,
    footerNote: `Sent on behalf of ${inviterName}. Sign up with ${to} to auto-link your shared balances.`,
  })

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
  const resolvedBaseUrl = resolveBaseUrl(baseUrl)
  const signupUrl = buildFriendInviteUrl(
    to,
    `/groups/${groupId}`,
    resolvedBaseUrl,
  )
  const safeName = escapeHtml(participantName)
  const safeGroup = escapeHtml(groupName)
  const safeInviter = escapeHtml(inviterName)
  const safeEmail = escapeHtml(to)
  const inviterContact = inviterEmail
    ? `${inviterName} (${inviterEmail})`
    : inviterName

  const subject = `${inviterName} added you to "${groupName}" on Splitsy`

  const html = renderSplitsyEmailHtml({
    baseUrl: resolvedBaseUrl,
    preheader: `${inviterName} added you to "${groupName}" on Splitsy. Join free to view expenses and balances.`,
    badge: 'Group Invitation',
    headingPrefix: "You're invited to",
    headingHighlight: `"${groupName}"`,
    greeting: `Hi ${safeName},`,
    bodyParagraphs: [
      `<strong style="color:#13162b;">${safeInviter}</strong> added you to the group <strong style="color:#13162b;">${safeGroup}</strong> on <strong style="color:#13162b;">Splitsy</strong> to track and split shared bills together.`,
      `Create your free account or sign in using <strong style="color:#13162b;">${safeEmail}</strong> and this group will appear in your dashboard automatically.`,
    ],
    detailRows: [
      { label: 'Group', value: groupName },
      { label: 'Invited by', value: inviterName },
      { label: 'Your email', value: to },
    ],
    ctaLabel: `Join "${groupName}" Free`,
    ctaUrl: signupUrl,
    footerNote: `Sent on behalf of ${inviterName}. Sign in with ${to} to access "${groupName}".`,
  })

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
