import {
  buildFriendInviteUrl,
  renderSplitsyEmailHtml,
  sendFriendInviteEmail,
  sendGroupInviteEmail,
} from './email'

const mockSend = jest.fn()

jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: {
      send: mockSend,
    },
  })),
}))

jest.mock('./env', () => ({
  effectiveBaseUrl: 'https://splity.example.com',
  env: {
    RESEND_API_KEY: 're_test_key',
    RESEND_FROM_EMAIL: undefined,
  },
}))

describe('email service', () => {
  beforeEach(() => {
    mockSend.mockReset()
  })

  it('builds a signup invite URL with pre-filled email and next path', () => {
    expect(buildFriendInviteUrl('friend@example.com', '/friends')).toBe(
      'https://splity.example.com/signup?email=friend%40example.com&next=%2Ffriends',
    )
  })

  it('renders responsive Splitsy brand HTML and escapes dynamic values', () => {
    const html = renderSplitsyEmailHtml({
      baseUrl: 'https://splity.example.com/',
      preheader: 'Preheader <script>',
      badge: 'Group Invitation',
      headingPrefix: 'Join',
      headingHighlight: '<Goa & Trip>',
      greeting: 'Hi Priya,',
      bodyParagraphs: ['Track shared expenses with friends.'],
      detailRows: [{ label: 'Group', value: '<Goa & Trip>' }],
      ctaLabel: 'Join Now',
      ctaUrl: 'https://splity.example.com/signup?email=priya%40example.com',
      footerNote: 'Footer note',
    })

    expect(html).toContain('https://splity.example.com/splitsy-logo.png')
    expect(html).toContain('@media only screen and (max-width: 600px)')
    expect(html).toContain('splitsy-cta-link')
    expect(html).toContain('&lt;Goa &amp; Trip&gt;')
    expect(html).not.toContain('<script>')
    expect(html).toContain('https://splity.example.com/privacy')
    expect(html).toContain('https://splity.example.com/terms')
  })

  it('sends a friend invite email via Resend with Splitsy brand template', async () => {
    mockSend.mockResolvedValueOnce({ data: { id: 'email_123' }, error: null })

    const result = await sendFriendInviteEmail({
      to: 'priya@example.com',
      friendName: 'Priya',
      inviterName: 'Atul',
      inviterEmail: 'atul@example.com',
    })

    expect(result).toEqual({ sent: true, id: 'email_123' })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'Splitsy <noreply@splity.pethiya.com>',
        to: ['priya@example.com'],
        replyTo: 'atul@example.com',
        subject: 'Atul invited you to split expenses on Splitsy',
        html: expect.stringContaining('Friend Invitation'),
      }),
    )

    const sentPayload = mockSend.mock.calls[0][0]
    expect(sentPayload.html).toContain('1-on-1 Friend Expenses')
    expect(sentPayload.html).toContain(
      'https://splity.example.com/splitsy-logo.png',
    )
  })

  it('returns sent: false with reason when Resend returns an error', async () => {
    mockSend.mockResolvedValueOnce({
      data: null,
      error: { message: 'Domain not verified' },
    })

    const result = await sendFriendInviteEmail({
      to: 'priya@example.com',
      friendName: 'Priya',
      inviterName: 'Atul',
    })

    expect(result).toEqual({
      sent: false,
      reason: 'Domain not verified',
    })
  })

  it('sends a group invite email with group-specific signup redirect and brand HTML', async () => {
    mockSend.mockResolvedValueOnce({ data: { id: 'email_456' }, error: null })

    const result = await sendGroupInviteEmail({
      to: 'neha@example.com',
      participantName: 'Neha',
      groupName: 'Goa Trip',
      groupId: 'grp_123',
      inviterName: 'Parth',
      inviterEmail: 'parth@example.com',
    })

    expect(result).toEqual({
      sent: true,
      id: 'email_456',
      signupUrl:
        'https://splity.example.com/signup?email=neha%40example.com&next=%2Fgroups%2Fgrp_123',
    })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['neha@example.com'],
        subject: 'Parth added you to "Goa Trip" on Splitsy',
        html: expect.stringContaining('Group Invitation'),
      }),
    )

    const sentPayload = mockSend.mock.calls[0][0]
    expect(sentPayload.html).toContain('Goa Trip')
    expect(sentPayload.html).toContain('Join &quot;Goa Trip&quot; Free')
  })
})
