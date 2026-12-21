import { addFriend, matchContactsOnSplitsy } from './api'
import { prisma } from './prisma'

jest.mock('./prisma', () => ({
  prisma: {
    $queryRaw: jest.fn(),
    friend: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    group: {
      create: jest.fn(),
    },
  },
}))

jest.mock('./random', () => ({
  randomId: () => 'id-1',
}))

describe('matchContactsOnSplitsy', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('matches contacts by normalized phone number and email and marks existing friends', async () => {
    jest.mocked(prisma.$queryRaw).mockResolvedValueOnce([
      {
        id: 'user-priya',
        email: 'priya@example.com',
        full_name: 'Priya Sharma',
        avatar_url: 'https://example.com/priya.png',
        upi_id: 'priya@okicici',
        phone_number: '+919876543210',
      },
      {
        id: 'user-rohan',
        email: 'rohan@example.com',
        full_name: 'Rohan Verma',
        avatar_url: null,
        upi_id: null,
        phone_number: '+919123456789',
      },
    ] as never)

    jest.mocked(prisma.friend.findMany).mockResolvedValueOnce([
      {
        id: 'friend-row-rohan',
        friendUserId: 'user-rohan',
        email: 'rohan@example.com',
      },
    ] as never)

    const matches = await matchContactsOnSplitsy('me-user', [
      {
        id: 'c1',
        name: 'Priya',
        phones: ['98765 43210'],
        emails: [],
      },
      {
        id: 'c2',
        name: 'Rohan',
        phones: [],
        emails: ['ROHAN@example.com'],
      },
      {
        id: 'c3',
        name: 'Amit Not On App',
        phones: ['+91 99999 88888'],
        emails: ['amit@example.com'],
      },
    ])

    expect(matches).toEqual([
      {
        contactId: 'c1',
        splitsyUserId: 'user-priya',
        splitsyName: 'Priya Sharma',
        // Matched only by phone and not yet a friend -> email stays hidden.
        email: null,
        phoneNumber: '+919876543210',
        avatarUrl: 'https://example.com/priya.png',
        upiId: 'priya@okicici',
        alreadyFriend: false,
        friendId: null,
      },
      {
        contactId: 'c2',
        splitsyUserId: 'user-rohan',
        splitsyName: 'Rohan Verma',
        email: 'rohan@example.com',
        phoneNumber: '+919123456789',
        avatarUrl: null,
        upiId: null,
        alreadyFriend: true,
        friendId: 'friend-row-rohan',
      },
    ])
  })

  it('returns empty array without hitting DB when contacts have no valid phones or emails', async () => {
    const matches = await matchContactsOnSplitsy('me-user', [
      { id: 'c1', name: 'Invalid', phones: ['abc'], emails: ['not-an-email'] },
    ])
    expect(matches).toEqual([])
    expect(prisma.$queryRaw).not.toHaveBeenCalled()
  })
})

describe('addFriend with friendUserId', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('links friendUserId and resolves profile email when adding from contacts', async () => {
    // 1st queryRaw: lookupProfileById for requestedFriendUserId
    // 2nd queryRaw: lookupProfileById inside ensureReciprocalFriend
    jest
      .mocked(prisma.$queryRaw)
      .mockResolvedValueOnce([
        {
          id: 'user-priya',
          email: 'priya@example.com',
          full_name: 'Priya Sharma',
        },
      ] as never)
      .mockResolvedValueOnce([
        {
          id: 'me-user',
          email: 'me@example.com',
          full_name: 'Me',
        },
      ] as never)

    jest.mocked(prisma.friend.findFirst).mockResolvedValue(null as never)
    jest.mocked(prisma.group.create).mockResolvedValue({ id: 'id-1' } as never)
    jest.mocked(prisma.friend.create).mockResolvedValue({
      id: 'id-1',
      userId: 'me-user',
      friendUserId: 'user-priya',
      name: 'Priya',
      email: 'priya@example.com',
      directGroupId: 'id-1',
    } as never)

    const result = await addFriend('me-user', 'Me', 'me@example.com', {
      name: 'Priya',
      friendUserId: 'user-priya',
    })

    expect(result.friendUserId).toBe('user-priya')
    expect(result.email).toBe('priya@example.com')
    expect(prisma.group.create).toHaveBeenCalled()
    expect(prisma.friend.create).toHaveBeenCalled()
  })
})
