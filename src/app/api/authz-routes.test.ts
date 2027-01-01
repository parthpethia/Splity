/** @jest-environment node */
import { GET as exportCsv } from '../groups/[groupId]/expenses/export/csv/route'
import { GET as exportJson } from '../groups/[groupId]/expenses/export/json/route'
import { DELETE as mobileCommentDelete } from './mobile/groups/[groupId]/expenses/[expenseId]/comments/route'
import { POST as mobileInvite } from './mobile/groups/[groupId]/invite/route'
import {
  GET as mobileInviteLinkGet,
  POST as mobileInviteLinkRotate,
} from './mobile/groups/[groupId]/invite-link/route'
import { POST as mobileJoinGroup } from './mobile/groups/join/route'
import {
  GET as mobileGroupGet,
  PATCH as mobileGroupPatch,
} from './mobile/groups/[groupId]/route'
import { prisma } from '../../lib/prisma'
import { getAuthenticatedUser } from '../../lib/supabase/server'

jest.mock('content-disposition', () => ({
  create: jest.fn((filename: string) => `attachment; filename="${filename}"`),
}))

jest.mock('../../lib/random', () => ({
  randomId: jest.fn(() => 'generated-id-00000001'),
}))

jest.mock('../../lib/email', () => ({
  sendFriendInviteEmail: jest.fn().mockResolvedValue({ sent: true }),
  sendGroupInviteEmail: jest.fn().mockResolvedValue({ sent: true }),
}))

jest.mock('../../lib/request-base-url', () => ({
  resolveRequestBaseUrl: jest.fn().mockResolvedValue('https://splitsy.test'),
}))

jest.mock('../../lib/supabase/server', () => ({
  getAuthenticatedUser: jest.fn(),
  createClient: jest.fn(),
  createImplicitAuthClient: jest.fn(),
}))

jest.mock('../../lib/prisma', () => ({
  prisma: {
    $queryRaw: jest.fn().mockResolvedValue([]),
    $executeRaw: jest.fn().mockResolvedValue(0),
    $transaction: jest.fn(),
    group: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    expenseComment: {
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
    participant: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    userGroup: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
    expense: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    recurringExpenseLink: {
      findMany: jest.fn(),
    },
    activity: {
      findMany: jest.fn(),
    },
    groupBalanceCache: {
      findMany: jest.fn(),
    },
    category: {
      findMany: jest.fn(),
    },
  },
}))

const USER_A_ID = 'user-a-0000-0000-0000-000000000001'
const USER_B = {
  id: 'user-b-0000-0000-0000-000000000002',
  email: 'mallory@example.com',
  fullName: 'Mallory Stranger',
}

const SHARED_GROUP = {
  id: 'group-shared-a',
  name: 'Alice Private Trip',
  information: 'Secret hotel booking ref',
  currency: '₹',
  currencyCode: 'INR',
  groupType: 'trip',
  simplifyDebts: true,
  isDirect: false,
  createdByUserId: USER_A_ID,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  deleteAt: null,
  participants: [
    {
      id: 'p-shared-a',
      name: 'Alice',
      userId: USER_A_ID,
      email: 'alice@example.com',
      groupId: 'group-shared-a',
    },
    {
      id: 'p-shared-guest',
      name: 'Charlie',
      userId: null,
      email: 'charlie@example.com',
      groupId: 'group-shared-a',
    },
  ],
  expenses: [],
  activities: [],
}

const DIRECT_GROUP = {
  id: 'group-direct-a',
  name: 'Alice & Charlie',
  information: null,
  currency: '₹',
  currencyCode: 'INR',
  groupType: 'friends',
  simplifyDebts: true,
  isDirect: true,
  createdByUserId: USER_A_ID,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  deleteAt: null,
  participants: [
    {
      id: 'p-direct-a',
      name: 'Alice',
      userId: USER_A_ID,
      email: 'alice@example.com',
      groupId: 'group-direct-a',
    },
    {
      id: 'p-direct-guest',
      name: 'Charlie',
      userId: null,
      email: 'charlie@example.com',
      groupId: 'group-direct-a',
    },
  ],
  expenses: [],
  activities: [],
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(getAuthenticatedUser).mockResolvedValue(USER_B)
  jest.mocked(prisma.group.findUnique).mockImplementation((async ({ where }: { where: { id: string } }) => {
    if (where.id === SHARED_GROUP.id) return SHARED_GROUP
    if (where.id === DIRECT_GROUP.id) return DIRECT_GROUP
    return null
  }) as never)
  jest.mocked(prisma.userGroup.findUnique).mockResolvedValue(null as never)
  jest.mocked(prisma.userGroup.upsert).mockResolvedValue({
    id: 'ug-injected',
    userId: USER_B.id,
    groupId: SHARED_GROUP.id,
  } as never)
  jest.mocked(prisma.expense.findMany).mockResolvedValue([] as never)
  jest.mocked(prisma.expense.count).mockResolvedValue(0 as never)
  jest.mocked(prisma.recurringExpenseLink.findMany).mockResolvedValue([] as never)
  jest.mocked(prisma.activity.findMany).mockResolvedValue([] as never)
  jest.mocked(prisma.groupBalanceCache.findMany).mockResolvedValue([] as never)
  jest.mocked(prisma.category.findMany).mockResolvedValue([] as never)
  jest.mocked(prisma.participant.findFirst).mockImplementation((async ({ where }: { where: { groupId: string; id: string } }) => {
    const group = where.groupId === SHARED_GROUP.id ? SHARED_GROUP : DIRECT_GROUP
    return group.participants.find((p) => p.id === where.id) ?? null
  }) as never)
  jest.mocked(prisma.participant.updateMany).mockResolvedValue({ count: 1 } as never)
  jest.mocked(prisma.$transaction).mockImplementation((async (fn: (tx: unknown) => unknown) =>
    fn(prisma)) as never)
})

describe('User B accessing User A groups via HTTP Route Handlers', () => {
  it.each([SHARED_GROUP.id, DIRECT_GROUP.id])(
    'blocks CSV export for %s',
    async (groupId) => {
      const res = await exportCsv(
        new Request(`https://splitsy.test/groups/${groupId}/expenses/export/csv`),
        { params: Promise.resolve({ groupId }) },
      )
      expect(res.status).toBe(403)
    },
  )

  it.each([SHARED_GROUP.id, DIRECT_GROUP.id])(
    'blocks JSON export for %s',
    async (groupId) => {
      const res = await exportJson(
        new Request(`https://splitsy.test/groups/${groupId}/expenses/export/json`),
        { params: Promise.resolve({ groupId }) },
      )
      expect(res.status).toBe(403)
    },
  )

  it('blocks mobile GET of shared group and does not auto-join', async () => {
    const res = await mobileGroupGet(
      new Request(`https://splitsy.test/api/mobile/groups/${SHARED_GROUP.id}`),
      { params: Promise.resolve({ groupId: SHARED_GROUP.id }) },
    )
    expect(res.status).toBe(403)
    expect(prisma.userGroup.upsert).not.toHaveBeenCalled()
  })

  it('blocks mobile PATCH starring/joining shared group', async () => {
    const res = await mobileGroupPatch(
      new Request(`https://splitsy.test/api/mobile/groups/${SHARED_GROUP.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isStarred: true }),
      }),
      { params: Promise.resolve({ groupId: SHARED_GROUP.id }) },
    )
    expect(res.status).toBe(403)
    expect(prisma.userGroup.upsert).not.toHaveBeenCalled()
  })

  it('blocks mobile PATCH claiming unlinked participant slot in shared group', async () => {
    const res = await mobileGroupPatch(
      new Request(`https://splitsy.test/api/mobile/groups/${SHARED_GROUP.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimParticipantId: 'p-shared-guest' }),
      }),
      { params: Promise.resolve({ groupId: SHARED_GROUP.id }) },
    )
    expect(res.status).toBe(403)
    expect(prisma.participant.updateMany).not.toHaveBeenCalled()
  })

  it('blocks mobile POST invite on direct group', async () => {
    const res = await mobileInvite(
      new Request(`https://splitsy.test/api/mobile/groups/${DIRECT_GROUP.id}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId: 'p-direct-guest' }),
      }),
      { params: Promise.resolve({ groupId: DIRECT_GROUP.id }) },
    )
    expect(res.status).toBe(403)
  })

  it('blocks mobile invite-link GET/POST for non-admin User B and allows admin User A without leaking token in group GET', async () => {
    jest.mocked(prisma.group.findUnique).mockResolvedValue({
      ...SHARED_GROUP,
      inviteToken: 'opaque-token-1234567890abcdef',
    } as never)

    const bGet = await mobileInviteLinkGet(
      new Request(`https://splitsy.test/api/mobile/groups/${SHARED_GROUP.id}/invite-link`),
      { params: Promise.resolve({ groupId: SHARED_GROUP.id }) },
    )
    expect(bGet.status).toBe(403)

    const bRotate = await mobileInviteLinkRotate(
      new Request(`https://splitsy.test/api/mobile/groups/${SHARED_GROUP.id}/invite-link`, {
        method: 'POST',
      }),
      { params: Promise.resolve({ groupId: SHARED_GROUP.id }) },
    )
    expect(bRotate.status).toBe(403)

    jest.mocked(getAuthenticatedUser).mockResolvedValue({
      id: USER_A_ID,
      email: 'alice@example.com',
      fullName: 'Alice Owner',
    })
    const aDetail = await mobileGroupGet(
      new Request(`https://splitsy.test/api/mobile/groups/${SHARED_GROUP.id}`),
      { params: Promise.resolve({ groupId: SHARED_GROUP.id }) },
    )
    expect(aDetail.status).toBe(200)
    const detailJson = (await aDetail.json()) as { group: Record<string, unknown> }
    expect(detailJson.group).not.toHaveProperty('inviteToken')

    const aLink = await mobileInviteLinkGet(
      new Request(`https://splitsy.test/api/mobile/groups/${SHARED_GROUP.id}/invite-link`),
      { params: Promise.resolve({ groupId: SHARED_GROUP.id }) },
    )
    expect(aLink.status).toBe(200)
    const linkJson = (await aLink.json()) as { inviteToken: string }
    expect(linkJson.inviteToken).toBe('opaque-token-1234567890abcdef')
  })

  it('allows User B to join shared group via mobile POST /api/mobile/groups/join with valid token', async () => {
    jest.mocked(prisma.group.findFirst).mockResolvedValue({
      id: SHARED_GROUP.id,
      name: SHARED_GROUP.name,
    } as never)

    const res = await mobileJoinGroup(
      new Request('https://splitsy.test/api/mobile/groups/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: 'opaque-token-1234567890abcdef' }),
      }),
    )
    expect(res.status).toBe(200)
    expect(prisma.userGroup.upsert).toHaveBeenCalled()
  })

  it('blocks mobile DELETE comment when User B passes own groupId with User A commentId', async () => {
    const GROUP_B = {
      ...SHARED_GROUP,
      id: 'group-owned-by-b',
      createdByUserId: USER_B.id,
      participants: [{ id: 'p-b', name: 'Mallory', userId: USER_B.id, email: USER_B.email, groupId: 'group-owned-by-b' }],
    }
    jest.mocked(prisma.group.findUnique).mockResolvedValue(GROUP_B as never)
    jest.mocked(prisma.expenseComment.findUnique).mockResolvedValue({
      id: 'comment-a-1',
      expenseId: 'expense-shared-1',
      userId: USER_A_ID,
      expense: {
        groupId: SHARED_GROUP.id,
        group: {
          createdByUserId: USER_A_ID,
          isDirect: false,
          participants: SHARED_GROUP.participants,
        },
      },
    } as never)

    const res = await mobileCommentDelete(
      new Request(
        `https://splitsy.test/api/mobile/groups/${GROUP_B.id}/expenses/exp-b/comments?commentId=comment-a-1`,
        { method: 'DELETE' },
      ),
      { params: Promise.resolve({ groupId: GROUP_B.id, expenseId: 'exp-b' }) },
    )
    expect(res.status).toBe(404)
    expect(prisma.expenseComment.delete).not.toHaveBeenCalled()
  })
})
