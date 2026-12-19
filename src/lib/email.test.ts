import {
  buildFriendInviteUrl,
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

  it('sends a friend invite email via Resend', async () => {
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
      }),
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

  it('sends a group invite email with group-specific signup redirect', async () => {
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
      }),
    )
  })
})
