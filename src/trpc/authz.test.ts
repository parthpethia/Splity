/** @jest-environment node */
import { prisma } from '../lib/prisma'
import { linkUserInvitesByEmail } from '../lib/api'
import { appRouter } from './routers/_app'

jest.mock('superjson', () => ({
  __esModule: true,
  default: {
    registerCustom: jest.fn(),
    serialize: (v: unknown) => ({ json: v }),
    deserialize: (v: { json: unknown }) => v?.json ?? v,
  },
}))

jest.mock('../lib/random', () => ({
  randomId: jest.fn(() => 'generated-id-00000001'),
}))

jest.mock('../lib/email', () => ({
  sendFriendInviteEmail: jest.fn().mockResolvedValue({ sent: true }),
  sendGroupInviteEmail: jest.fn().mockResolvedValue({ sent: true }),
}))

jest.mock('../lib/request-base-url', () => ({
  resolveRequestBaseUrl: jest.fn().mockResolvedValue('https://splitsy.test'),
}))

jest.mock('../lib/supabase/server', () => ({
  getAuthenticatedUser: jest.fn(),
  createClient: jest.fn(),
  createImplicitAuthClient: jest.fn(),
}))

jest.mock('../lib/prisma', () => ({
  prisma: {
    $queryRaw: jest.fn().mockResolvedValue([]),
    $executeRaw: jest.fn().mockResolvedValue(0),
    $transaction: jest.fn(),
    group: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    participant: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    userGroup: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      upsert: jest.fn(),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    friend: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    expense: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    expensePaidFor: {
      findMany: jest.fn(),
    },
    expenseComment: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    expenseDocument: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    recurringExpenseLink: {
      findMany: jest.fn(),
    },
    activity: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    groupBalanceCache: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    category: {
      findMany: jest.fn(),
    },
  },
}))

const USER_A = {
  id: 'user-a-0000-0000-0000-000000000001',
  email: 'alice@example.com',
  fullName: 'Alice Owner',
}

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
  createdByUserId: USER_A.id,
  inviteToken: 'secret-opaque-token-1234567890abcdef',
  inviteTokenRotatedAt: new Date('2026-01-01T00:00:00.000Z'),
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  deleteAt: null,
  participants: [
    {
      id: 'p-shared-a',
      name: 'Alice',
      userId: USER_A.id,
      email: USER_A.email,
      groupId: 'group-shared-a',
    },
    {
      id: 'p-shared-guest',
      name: 'Charlie (Invited)',
      userId: null,
      email: 'charlie@example.com',
      groupId: 'group-shared-a',
    },
  ],
  _count: { participants: 2, expenses: 1 },
}

const USER_C = {
  id: 'user-c-0000-0000-0000-000000000003',
  email: 'charlie@example.com',
  fullName: 'Charlie Member',
}

const GROUP_B = {
  id: 'group-owned-by-b',
  name: 'Mallory Own Group',
  information: null,
  currency: '₹',
  currencyCode: 'INR',
  groupType: 'other',
  simplifyDebts: true,
  isDirect: false,
  createdByUserId: USER_B.id,
  inviteToken: null,
  inviteTokenRotatedAt: null,
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
  deleteAt: null,
  participants: [
    {
      id: 'p-group-b-owner',
      name: 'Mallory',
      userId: USER_B.id,
      email: USER_B.email,
      groupId: 'group-owned-by-b',
    },
  ],
  _count: { participants: 1, expenses: 0 },
}

const COMMENT_A = {
  id: 'comment-a-1',
  expenseId: 'expense-shared-1',
  participantId: 'p-shared-a',
  userId: USER_A.id,
  authorName: 'Alice',
  content: 'Private comment',
  createdAt: new Date('2026-01-10T00:00:00.000Z'),
  expense: {
    groupId: SHARED_GROUP.id,
    group: {
      createdByUserId: USER_A.id,
      isDirect: false,
      participants: SHARED_GROUP.participants,
    },
  },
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
  createdByUserId: USER_A.id,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  deleteAt: new Date('2028-01-01T00:00:00.000Z'),
  participants: [
    {
      id: 'p-direct-a',
      name: 'Alice',
      userId: USER_A.id,
      email: USER_A.email,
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
  _count: { participants: 2, expenses: 1 },
}

const EXPENSE_IN_SHARED = {
  id: 'expense-shared-1',
  groupId: SHARED_GROUP.id,
  title: 'Secret Flight',
  amount: 50000,
  categoryId: 0,
  category: { id: 0, grouping: 'General', name: 'General' },
  expenseDate: new Date('2026-01-10T00:00:00.000Z'),
  createdAt: new Date('2026-01-10T00:00:00.000Z'),
  paidById: 'p-shared-a',
  paidBy: SHARED_GROUP.participants[0],
  payers: [],
  paidFor: [
    {
      expenseId: 'expense-shared-1',
      participantId: 'p-shared-a',
      shares: 1,
      participant: SHARED_GROUP.participants[0],
    },
    {
      expenseId: 'expense-shared-1',
      participantId: 'p-shared-guest',
      shares: 1,
      participant: SHARED_GROUP.participants[1],
    },
  ],
  documents: [],
  comments: [],
  isReimbursement: false,
  splitMode: 'EVENLY' as const,
  recurrenceRule: 'NONE' as const,
  recurringExpenseLink: null,
  notes: 'Confidential',
  items: null,
  _count: { documents: 0, comments: 0 },
}

const EXPENSE_IN_DIRECT = {
  ...EXPENSE_IN_SHARED,
  id: 'expense-direct-1',
  groupId: DIRECT_GROUP.id,
  paidById: 'p-direct-a',
  paidBy: DIRECT_GROUP.participants[0],
  paidFor: [
    {
      expenseId: 'expense-direct-1',
      participantId: 'p-direct-a',
      shares: 1,
      participant: DIRECT_GROUP.participants[0],
    },
    {
      expenseId: 'expense-direct-1',
      participantId: 'p-direct-guest',
      shares: 1,
      participant: DIRECT_GROUP.participants[1],
    },
  ],
}

const VALID_EXPENSE_FORM = {
  expenseDate: new Date('2026-01-12T00:00:00.000Z'),
  title: 'Injected Expense',
  category: 0,
  amount: 1000,
  paidBy: 'p-shared-a',
  paidFor: [{ participant: 'p-shared-a', shares: 1 }],
  splitMode: 'EVENLY' as const,
  saveDefaultSplittingOptions: false,
  isReimbursement: false,
  documents: [],
  recurrenceRule: 'NONE' as const,
}

function getGroupById(id: string) {
  if (id === SHARED_GROUP.id) return SHARED_GROUP
  if (id === DIRECT_GROUP.id) return DIRECT_GROUP
  if (id === GROUP_B.id) return GROUP_B
  return null
}

function getExpenseById(id: string) {
  if (id === EXPENSE_IN_SHARED.id) return EXPENSE_IN_SHARED
  if (id === EXPENSE_IN_DIRECT.id) return EXPENSE_IN_DIRECT
  return null
}

function callerAsUserA() {
  return appRouter.createCaller({ user: USER_A })
}

function callerAsUserB() {
  return appRouter.createCaller({ user: USER_B })
}

function callerAsUserC() {
  return appRouter.createCaller({ user: USER_C })
}

beforeEach(() => {
  jest.clearAllMocks()

  jest.mocked(prisma.group.findUnique).mockImplementation((async ({ where }: { where: { id: string } }) => {
    return getGroupById(where.id)
  }) as never)

  jest.mocked(prisma.group.findMany).mockImplementation((async ({ where }: { where?: Record<string, any> }) => {
    const all = [SHARED_GROUP, DIRECT_GROUP, GROUP_B]
    const matchesOr = (g: (typeof all)[number], clause: Record<string, any>): boolean => {
      if (clause.isDirect === true) {
        const uid = clause.participants?.some?.userId
        return g.isDirect && g.participants.some((p) => p.userId === uid)
      }
      if (clause.isDirect === false && Array.isArray(clause.OR)) {
        return !g.isDirect && (clause.OR as Record<string, any>[]).some((sub) => matchesOr(g, sub))
      }
      if (clause.createdByUserId) return g.createdByUserId === clause.createdByUserId
      if (clause.participants?.some?.userId) {
        return g.participants.some((p) => p.userId === clause.participants.some.userId)
      }
      if (clause.userGroups?.some?.userId) {
        return false
      }
      if (clause.id?.in) return new Set(clause.id.in as string[]).has(g.id)
      return false
    }

    let pool = all
    if (where?.id && typeof where.id === 'object' && 'in' in where.id) {
      const ids = new Set(where.id.in as string[])
      pool = pool.filter((g) => ids.has(g.id))
    }
    if (where?.isDirect === false) {
      pool = pool.filter((g) => !g.isDirect)
    }
    if (where?.OR && Array.isArray(where.OR)) {
      pool = pool.filter((g) =>
        where.OR.some((clause: Record<string, any>) => matchesOr(g, clause)),
      )
    }
    return pool
  }) as never)

  jest.mocked(prisma.userGroup.findUnique).mockResolvedValue(null as never)
  jest.mocked(prisma.userGroup.findMany).mockResolvedValue([] as never)
  jest.mocked(prisma.userGroup.upsert).mockResolvedValue({
    id: 'ug-injected',
    userId: USER_B.id,
    groupId: SHARED_GROUP.id,
    isStarred: false,
    isArchived: false,
    createdAt: new Date(),
  } as never)
  jest.mocked(prisma.userGroup.createMany).mockResolvedValue({ count: 1 } as never)

  jest.mocked(prisma.friend.findMany).mockResolvedValue([] as never)
  jest.mocked(prisma.recurringExpenseLink.findMany).mockResolvedValue([] as never)
  jest.mocked(prisma.groupBalanceCache.findMany).mockResolvedValue([] as never)
  jest.mocked(prisma.groupBalanceCache.deleteMany).mockResolvedValue({ count: 0 } as never)

  jest.mocked(prisma.expense.findUnique).mockImplementation((async ({ where }: { where: { id: string } }) => {
    return getExpenseById(where.id)
  }) as never)
  jest.mocked(prisma.expense.findFirst).mockImplementation((async ({ where }: { where: { id: string; groupId: string } }) => {
    const exp = getExpenseById(where.id)
    if (!exp || exp.groupId !== where.groupId) return null
    return exp
  }) as never)
  jest.mocked(prisma.expense.findMany).mockImplementation((async ({ where }: { where?: { groupId?: string | { in: string[] } } }) => {
    if (where?.groupId === SHARED_GROUP.id) return [EXPENSE_IN_SHARED]
    if (where?.groupId === DIRECT_GROUP.id) return [EXPENSE_IN_DIRECT]
    if (where?.groupId && typeof where.groupId === 'object' && 'in' in where.groupId) {
      const ids = new Set(where.groupId.in)
      return [EXPENSE_IN_SHARED, EXPENSE_IN_DIRECT].filter((e) => ids.has(e.groupId))
    }
    return []
  }) as never)
  jest.mocked(prisma.expense.create).mockImplementation((async ({ data }: { data: Record<string, any> }) => ({
    ...EXPENSE_IN_SHARED,
    id: data.id,
    groupId: data.groupId,
    title: data.title,
  })) as never)
  jest.mocked(prisma.expense.update).mockImplementation((async ({ data }: { data: Record<string, any> }) => ({
    ...EXPENSE_IN_SHARED,
    title: data.title,
  })) as never)
  jest.mocked(prisma.expense.delete).mockResolvedValue(EXPENSE_IN_SHARED as never)
  jest.mocked(prisma.expensePaidFor.findMany).mockResolvedValue([] as never)

  jest.mocked(prisma.expenseComment.findMany).mockResolvedValue([
    {
      id: 'comment-1',
      expenseId: EXPENSE_IN_SHARED.id,
      participantId: 'p-shared-a',
      userId: USER_A.id,
      authorName: 'Alice',
      content: 'Private comment',
      createdAt: new Date(),
    },
  ] as never)
  jest.mocked(prisma.expenseComment.create).mockImplementation((async ({ data }: { data: Record<string, any> }) => ({
    ...data,
    createdAt: new Date(),
  })) as never)

  jest.mocked(prisma.activity.findMany).mockResolvedValue([
    {
      id: 'act-1',
      groupId: SHARED_GROUP.id,
      time: new Date(),
      activityType: 'CREATE_EXPENSE',
      participantId: 'p-shared-a',
      expenseId: EXPENSE_IN_SHARED.id,
      data: 'Secret Flight',
    },
  ] as never)
  jest.mocked(prisma.activity.create).mockResolvedValue({ id: 'act-new' } as never)

  jest.mocked(prisma.group.update).mockResolvedValue(DIRECT_GROUP as never)
  jest.mocked(prisma.group.updateMany).mockResolvedValue({ count: 1 } as never)

  jest.mocked(prisma.participant.findFirst).mockImplementation((async ({ where }: { where: { groupId: string; id: string } }) => {
    const group = getGroupById(where.groupId)
    return group?.participants.find((p) => p.id === where.id) ?? null
  }) as never)
  jest.mocked(prisma.participant.updateMany).mockResolvedValue({ count: 1 } as never)
  jest.mocked(prisma.participant.update).mockResolvedValue(DIRECT_GROUP.participants[1] as never)

  jest.mocked(prisma.$transaction).mockImplementation((async (fn: (tx: unknown) => unknown) =>
    fn(prisma)) as never)
})

describe.each([
  { label: 'shared group', group: SHARED_GROUP, expense: EXPENSE_IN_SHARED, paidBy: 'p-shared-a' },
  { label: 'direct group', group: DIRECT_GROUP, expense: EXPENSE_IN_DIRECT, paidBy: 'p-direct-a' },
])('User B accessing User A $label (tRPC)', ({ group, expense, paidBy }) => {
  it('blocks reading group metadata via groups.get', async () => {
    await expect(
      callerAsUserB().groups.get({ groupId: group.id }),
    ).rejects.toThrow()
  })

  it('blocks reading group details via groups.getDetails', async () => {
    await expect(
      callerAsUserB().groups.getDetails({ groupId: group.id }),
    ).rejects.toThrow()
  })

  it('excludes unauthorized group from groups.list', async () => {
    const res = await callerAsUserB().groups.list({ groupIds: [group.id] })
    expect(res.groups).toEqual([])
  })

  it('blocks listing expenses via groups.expenses.list', async () => {
    await expect(
      callerAsUserB().groups.expenses.list({ groupId: group.id }),
    ).rejects.toThrow()
  })

  it('blocks reading a single expense via groups.expenses.get', async () => {
    await expect(
      callerAsUserB().groups.expenses.get({
        groupId: group.id,
        expenseId: expense.id,
      }),
    ).rejects.toThrow()
  })

  it('blocks reading expense comments via groups.expenses.comments.list', async () => {
    await expect(
      callerAsUserB().groups.expenses.comments.list({ expenseId: expense.id }),
    ).rejects.toThrow()
  })

  it('blocks reading balances via groups.balances.list', async () => {
    await expect(
      callerAsUserB().groups.balances.list({ groupId: group.id }),
    ).rejects.toThrow()
  })

  it('excludes unauthorized balance from groups.balances.forUser', async () => {
    const res = await callerAsUserB().groups.balances.forUser({
      groups: [{ groupId: group.id, participantId: paidBy }],
    })
    expect(res.balances).toEqual([])
  })

  it('blocks reading stats overview via groups.stats.overview', async () => {
    await expect(
      callerAsUserB().groups.stats.overview({ groupId: group.id }),
    ).rejects.toThrow()
  })

  it('blocks reading monthly stats drill-down via groups.stats.monthExpenses', async () => {
    await expect(
      callerAsUserB().groups.stats.monthExpenses({
        groupId: group.id,
        month: '2026-01',
      }),
    ).rejects.toThrow()
  })

  it('blocks reading category stats drill-down via groups.stats.categoryExpenses', async () => {
    await expect(
      callerAsUserB().groups.stats.categoryExpenses({
        groupId: group.id,
        categoryId: 0,
      }),
    ).rejects.toThrow()
  })

  it('blocks reading activity log via groups.activities.list', async () => {
    await expect(
      callerAsUserB().groups.activities.list({ groupId: group.id }),
    ).rejects.toThrow()
  })

  it('blocks creating an expense via groups.expenses.create', async () => {
    await expect(
      callerAsUserB().groups.expenses.create({
        groupId: group.id,
        expenseFormValues: {
          ...VALID_EXPENSE_FORM,
          paidBy,
          paidFor: [{ participant: paidBy, shares: 1 }],
        },
      }),
    ).rejects.toThrow()
    expect(prisma.expense.create).not.toHaveBeenCalled()
  })

  it('blocks editing an expense via groups.expenses.update', async () => {
    await expect(
      callerAsUserB().groups.expenses.update({
        groupId: group.id,
        expenseId: expense.id,
        expenseFormValues: {
          ...VALID_EXPENSE_FORM,
          paidBy,
          paidFor: [{ participant: paidBy, shares: 1 }],
        },
      }),
    ).rejects.toThrow()
    expect(prisma.expense.update).not.toHaveBeenCalled()
  })

  it('blocks deleting an expense via groups.expenses.delete', async () => {
    await expect(
      callerAsUserB().groups.expenses.delete({
        groupId: group.id,
        expenseId: expense.id,
      }),
    ).rejects.toThrow()
    expect(prisma.expense.delete).not.toHaveBeenCalled()
  })

  it('blocks posting a comment via groups.expenses.comments.create', async () => {
    await expect(
      callerAsUserB().groups.expenses.comments.create({
        groupId: group.id,
        expenseId: expense.id,
        content: 'Intrusion comment',
      }),
    ).rejects.toThrow()
    expect(prisma.expenseComment.create).not.toHaveBeenCalled()
  })

  it('blocks claiming an unlinked participant slot via groups.claimParticipant', async () => {
    const unlinkedParticipantId = group.participants.find((p) => !p.userId)!.id
    await expect(
      callerAsUserB().groups.claimParticipant({
        groupId: group.id,
        participantId: unlinkedParticipantId,
      }),
    ).rejects.toThrow()
    expect(prisma.participant.updateMany).not.toHaveBeenCalled()
    expect(prisma.userGroup.upsert).not.toHaveBeenCalled()
  })
})

describe('User B joining User A shared group (tRPC)', () => {
  it('blocks joining via groups.sync', async () => {
    await expect(
      callerAsUserB().groups.sync({ groupId: SHARED_GROUP.id }),
    ).rejects.toThrow()
    expect(prisma.userGroup.upsert).not.toHaveBeenCalled()
  })

  it('does not leak or auto-join via groups.dashboard extraGroupIds', async () => {
    const res = await callerAsUserB().groups.dashboard({
      extraGroupIds: [SHARED_GROUP.id],
    })
    expect(res.groups.map((g) => g.id)).not.toContain(SHARED_GROUP.id)
    expect(prisma.userGroup.createMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ groupId: SHARED_GROUP.id }),
        ]),
      }),
    )
  })
})

describe('User B bypassing !isDirect && !isGroupAdmin checks on User A direct group (tRPC)', () => {
  it('blocks editing direct group settings via groups.update', async () => {
    await expect(
      callerAsUserB().groups.update({
        groupId: DIRECT_GROUP.id,
        groupFormValues: {
          name: 'Hijacked Direct Group',
          currency: '₹',
          currencyCode: 'INR',
          participants: DIRECT_GROUP.participants.map((p) => ({
            id: p.id,
            name: p.name,
            email: p.email ?? undefined,
          })),
        },
      }),
    ).rejects.toThrow()
    expect(prisma.group.update).not.toHaveBeenCalled()
  })

  it('blocks toggling simplifyDebts on direct group via groups.toggleSimplifyDebts', async () => {
    await expect(
      callerAsUserB().groups.toggleSimplifyDebts({
        groupId: DIRECT_GROUP.id,
        simplifyDebts: false,
      }),
    ).rejects.toThrow()
    expect(prisma.group.update).not.toHaveBeenCalled()
  })

  it('blocks restoring direct group via groups.restore', async () => {
    await expect(
      callerAsUserB().groups.restore({ groupId: DIRECT_GROUP.id }),
    ).rejects.toThrow()
    expect(prisma.group.updateMany).not.toHaveBeenCalled()
  })

  it('blocks sending participant invite on direct group via groups.inviteParticipant', async () => {
    await expect(
      callerAsUserB().groups.inviteParticipant({
        groupId: DIRECT_GROUP.id,
        participantId: 'p-direct-guest',
      }),
    ).rejects.toThrow()
  })
})

describe('Allow-paths and inviteToken confidentiality/rotation (tRPC)', () => {
  it('allows admin User A to read shared group without leaking inviteToken', async () => {
    const res = await callerAsUserA().groups.get({ groupId: SHARED_GROUP.id })
    expect(res.group?.id).toBe(SHARED_GROUP.id)
    expect(res.group).not.toHaveProperty('inviteToken')
    expect(res.group).not.toHaveProperty('inviteTokenRotatedAt')
  })

  it('allows admin User A to read details, list, dashboard without leaking inviteToken', async () => {
    jest.mocked(prisma.group.findMany).mockResolvedValue([SHARED_GROUP] as never)
    const details = await callerAsUserA().groups.getDetails({
      groupId: SHARED_GROUP.id,
    })
    expect(details.group).not.toHaveProperty('inviteToken')

    const listed = await callerAsUserA().groups.list({
      groupIds: [SHARED_GROUP.id],
    })
    expect(listed.groups).toHaveLength(1)
    expect(listed.groups[0]).not.toHaveProperty('inviteToken')

    const dash = await callerAsUserA().groups.dashboard()
    expect(dash.groups[0]).not.toHaveProperty('inviteToken')
  })

  it('allows admin User A to read and rotate inviteLink, blocks non-admins and direct groups', async () => {
    jest.mocked(prisma.group.update).mockResolvedValue({
      ...SHARED_GROUP,
      inviteToken: 'rotated-opaque-token-abcdef1234567890',
    } as never)

    const current = await callerAsUserA().groups.getInviteLink({
      groupId: SHARED_GROUP.id,
    })
    expect(current.inviteToken).toBe(SHARED_GROUP.inviteToken)
    expect(current.invitePath).toBe(`/groups/join/${SHARED_GROUP.inviteToken}`)

    const rotated = await callerAsUserA().groups.rotateInviteLink({
      groupId: SHARED_GROUP.id,
    })
    expect(rotated.inviteToken).toBe('rotated-opaque-token-abcdef1234567890')

    // Non-member blocked
    await expect(
      callerAsUserB().groups.getInviteLink({ groupId: SHARED_GROUP.id }),
    ).rejects.toThrow()
    await expect(
      callerAsUserB().groups.rotateInviteLink({ groupId: SHARED_GROUP.id }),
    ).rejects.toThrow()

    // Non-admin member blocked
    jest.mocked(prisma.userGroup.findUnique).mockResolvedValue({ id: 'ug-c' } as never)
    await expect(
      callerAsUserC().groups.getInviteLink({ groupId: SHARED_GROUP.id }),
    ).rejects.toThrow()
    await expect(
      callerAsUserC().groups.rotateInviteLink({ groupId: SHARED_GROUP.id }),
    ).rejects.toThrow()

    // Direct group forbidden even for admin
    await expect(
      callerAsUserA().groups.getInviteLink({ groupId: DIRECT_GROUP.id }),
    ).rejects.toThrow()
    await expect(
      callerAsUserA().groups.rotateInviteLink({ groupId: DIRECT_GROUP.id }),
    ).rejects.toThrow()
  })

  it('allows User B to join shared group via valid inviteToken and rejects invalid/revoked token', async () => {
    jest.mocked(prisma.group.findFirst).mockImplementation((async ({ where }: { where?: { inviteToken?: string; isDirect?: boolean } }) => {
      if (
        where?.inviteToken === SHARED_GROUP.inviteToken &&
        where?.isDirect === false
      ) {
        return { id: SHARED_GROUP.id, name: SHARED_GROUP.name }
      }
      return null
    }) as never)

    const joined = await callerAsUserB().groups.joinByInvite({
      token: SHARED_GROUP.inviteToken!,
    })
    expect(joined).toEqual({
      groupId: SHARED_GROUP.id,
      groupName: SHARED_GROUP.name,
    })
    expect(prisma.userGroup.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_groupId: { userId: USER_B.id, groupId: SHARED_GROUP.id } },
      }),
    )

    await expect(
      callerAsUserB().groups.joinByInvite({ token: 'revoked-or-invalid-token-123456' }),
    ).rejects.toThrow()
  })

  it('allows member User C (with UserGroup) to read expenses, balances, comments, and create expense', async () => {
    jest.mocked(prisma.userGroup.findUnique).mockResolvedValue({ id: 'ug-c' } as never)

    const expenses = await callerAsUserC().groups.expenses.list({
      groupId: SHARED_GROUP.id,
    })
    expect(expenses.expenses).toHaveLength(1)

    const comments = await callerAsUserC().groups.expenses.comments.list({
      expenseId: EXPENSE_IN_SHARED.id,
    })
    expect(comments.comments).toHaveLength(1)

    const balances = await callerAsUserC().groups.balances.list({
      groupId: SHARED_GROUP.id,
    })
    expect(balances.simplifyDebts).toBe(true)

    const created = await callerAsUserC().groups.expenses.create({
      groupId: SHARED_GROUP.id,
      expenseFormValues: VALID_EXPENSE_FORM,
    })
    expect(created.expenseId).toBeTruthy()
  })

  it('prevents an invited member from claiming a slot reserved for a different email', async () => {
    jest.mocked(prisma.userGroup.findUnique).mockResolvedValue({ id: 'ug-b' } as never)
    await expect(
      callerAsUserB().groups.claimParticipant({
        groupId: SHARED_GROUP.id,
        participantId: 'p-shared-guest', // email is charlie@example.com, caller is mallory@example.com
      }),
    ).rejects.toThrow()
    expect(prisma.participant.updateMany).not.toHaveBeenCalled()
  })

  it('allows Charlie to claim the unlinked slot matching Charlie email', async () => {
    jest.mocked(prisma.userGroup.findUnique).mockResolvedValue({ id: 'ug-c' } as never)
    await expect(
      callerAsUserC().groups.claimParticipant({
        groupId: SHARED_GROUP.id,
        participantId: 'p-shared-guest',
      }),
    ).resolves.toEqual({ ok: true })
    expect(prisma.participant.updateMany).toHaveBeenCalled()
  })
})

describe('Cross-ID attacks: User B supplies own groupId with User A resource IDs', () => {
  it('blocks reading A expenseId using B groupId', async () => {
    await expect(
      callerAsUserB().groups.expenses.get({
        groupId: GROUP_B.id,
        expenseId: EXPENSE_IN_SHARED.id,
      }),
    ).rejects.toThrow()
  })

  it('blocks editing A expenseId using B groupId', async () => {
    await expect(
      callerAsUserB().groups.expenses.update({
        groupId: GROUP_B.id,
        expenseId: EXPENSE_IN_SHARED.id,
        expenseFormValues: {
          ...VALID_EXPENSE_FORM,
          paidBy: 'p-group-b-owner',
          paidFor: [{ participant: 'p-group-b-owner', shares: 1 }],
        },
      }),
    ).rejects.toThrow()
    expect(prisma.expense.update).not.toHaveBeenCalled()
  })

  it('blocks deleting A expenseId using B groupId', async () => {
    await expect(
      callerAsUserB().groups.expenses.delete({
        groupId: GROUP_B.id,
        expenseId: EXPENSE_IN_SHARED.id,
      }),
    ).rejects.toThrow()
    expect(prisma.expense.delete).not.toHaveBeenCalled()
  })

  it('blocks creating expense in B group with A participantId as payer or actor', async () => {
    await expect(
      callerAsUserB().groups.expenses.create({
        groupId: GROUP_B.id,
        participantId: 'p-shared-a',
        expenseFormValues: {
          ...VALID_EXPENSE_FORM,
          paidBy: 'p-group-b-owner',
          paidFor: [{ participant: 'p-group-b-owner', shares: 1 }],
        },
      }),
    ).rejects.toThrow()
    expect(prisma.expense.create).not.toHaveBeenCalled()

    await expect(
      callerAsUserB().groups.expenses.create({
        groupId: GROUP_B.id,
        expenseFormValues: {
          ...VALID_EXPENSE_FORM,
          paidBy: 'p-shared-a',
          paidFor: [{ participant: 'p-group-b-owner', shares: 1 }],
        },
      }),
    ).rejects.toThrow()
    expect(prisma.expense.create).not.toHaveBeenCalled()
  })

  it('blocks posting comment in B group against A expenseId or A participantId', async () => {
    await expect(
      callerAsUserB().groups.expenses.comments.create({
        groupId: GROUP_B.id,
        expenseId: EXPENSE_IN_SHARED.id,
        content: 'Cross-group comment',
      }),
    ).rejects.toThrow()
    expect(prisma.expenseComment.create).not.toHaveBeenCalled()

    await expect(
      callerAsUserB().groups.expenses.comments.create({
        groupId: GROUP_B.id,
        expenseId: EXPENSE_IN_SHARED.id,
        participantId: 'p-shared-a',
        content: 'Spoofed actor',
      }),
    ).rejects.toThrow()
    expect(prisma.expenseComment.create).not.toHaveBeenCalled()
  })

  it('blocks deleting A commentId by User B', async () => {
    jest.mocked(prisma.expenseComment.findUnique).mockResolvedValue(COMMENT_A as never)
    await expect(
      callerAsUserB().groups.expenses.comments.delete({
        commentId: COMMENT_A.id,
      }),
    ).rejects.toThrow()
    expect(prisma.expenseComment.delete).not.toHaveBeenCalled()
  })
})

describe('Untrusted client userId, member removal revocation, and unverified auto-linking', () => {
  it('ignores client-supplied userId for other members on groups.create', async () => {
    jest.mocked(prisma.group.create).mockImplementation((async ({ data }: { data: Record<string, any> }) => ({
      ...SHARED_GROUP,
      id: data.id,
      name: data.name,
      participants: (data.participants?.createMany?.data ?? []).map((p: Record<string, unknown>) => ({
        ...p,
        groupId: data.id,
      })),
    })) as never)

    await callerAsUserA().groups.create({
      groupFormValues: {
        name: 'Spoof Test Group',
        currency: '₹',
        currencyCode: 'INR',
        participants: [
          { name: 'Alice', userId: USER_A.id },
          { name: 'Victim', userId: USER_B.id },
        ],
      },
    })

    const createArg = jest.mocked(prisma.group.create).mock.calls[0][0].data
    const createdParticipants = createArg.participants?.createMany?.data as {
      name: string
      userId: string | null
    }[]
    expect(createdParticipants.find((p) => p.name === 'Alice')?.userId).toBe(USER_A.id)
    expect(createdParticipants.find((p) => p.name === 'Victim')?.userId).toBeNull()
    const linkedUsers = createArg.userGroups?.createMany?.data as { userId: string }[]
    expect(linkedUsers.map((u) => u.userId)).toEqual([USER_A.id])
  })

  it('ignores client-supplied userId for other members and revokes removed member access on groups.update', async () => {
    const groupWithC = {
      ...SHARED_GROUP,
      participants: [
        SHARED_GROUP.participants[0],
        {
          id: 'p-shared-c',
          name: 'Charlie',
          userId: USER_C.id,
          email: USER_C.email,
          groupId: SHARED_GROUP.id,
        },
      ],
    }
    jest.mocked(prisma.group.findUnique).mockResolvedValue(groupWithC as never)
    jest.mocked(prisma.group.update).mockResolvedValue({
      ...SHARED_GROUP,
      participants: [SHARED_GROUP.participants[0]],
    } as never)

    await callerAsUserA().groups.update({
      groupId: SHARED_GROUP.id,
      groupFormValues: {
        name: 'Updated Trip',
        currency: '₹',
        currencyCode: 'INR',
        participants: [
          { id: 'p-shared-a', name: 'Alice' },
          { name: 'Spoofed New Member', userId: USER_B.id },
        ],
      },
    })

    const updateData = jest.mocked(prisma.group.update).mock.calls[0][0].data
    const newMembers = updateData.participants?.createMany?.data as {
      name: string
      userId: string | null
    }[]
    expect(newMembers[0].userId).toBeNull()

    expect(prisma.userGroup.deleteMany).toHaveBeenCalledWith({
      where: {
        groupId: SHARED_GROUP.id,
        userId: { in: [USER_C.id] },
      },
    })
  })

  it('never auto-links on unverified email', async () => {
    jest.mocked(prisma.$queryRaw).mockResolvedValue([{ confirmed: false }] as never)
    const res = await linkUserInvitesByEmail(USER_B.id, 'victim@example.com')
    expect(res).toEqual({ linkedFriends: 0, linkedParticipants: 0 })
    expect(prisma.friend.findMany).not.toHaveBeenCalled()
    expect(prisma.participant.updateMany).not.toHaveBeenCalled()
  })
})

describe('Unlinked link-joiner members (no participant slot) — tRPC', () => {
  const VIEWER_ID = 'user-viewer-0000-0000-0000-000000000004'
  const joinedAt = new Date('2026-02-01T12:00:00.000Z')

  beforeEach(() => {
    jest.mocked(prisma.userGroup.findMany).mockResolvedValue([
      { userId: USER_A.id, createdAt: joinedAt },
      { userId: VIEWER_ID, createdAt: joinedAt },
    ] as never)
    jest.mocked(prisma.userGroup.deleteMany).mockResolvedValue({ count: 1 } as never)
    jest.mocked(prisma.$queryRaw).mockResolvedValue([
      {
        id: VIEWER_ID,
        full_name: 'Link Joiner',
        avatar_url: 'https://example.com/v.webp',
        upi_id: 'secret@upi',
        phone_number: '+919999999999',
      },
    ] as never)
  })

  it('allows admin to list only slot-less members without leaking email, phone, or UPI', async () => {
    const res = await callerAsUserA().groups.listUnlinkedMembers({
      groupId: SHARED_GROUP.id,
    })
    expect(res.members).toEqual([
      {
        userId: VIEWER_ID,
        fullName: 'Link Joiner',
        avatarUrl: 'https://example.com/v.webp',
        joinedAt: joinedAt.toISOString(),
      },
    ])
    expect(res.members[0]).not.toHaveProperty('email')
    expect(res.members[0]).not.toHaveProperty('phoneNumber')
    expect(res.members[0]).not.toHaveProperty('upiId')
  })

  it('allows admin to remove a slot-less member', async () => {
    const res = await callerAsUserA().groups.removeUnlinkedMember({
      groupId: SHARED_GROUP.id,
      userId: VIEWER_ID,
    })
    expect(res).toEqual({ ok: true, removedCount: 1 })
    expect(prisma.userGroup.deleteMany).toHaveBeenCalledWith({
      where: { groupId: SHARED_GROUP.id, userId: VIEWER_ID },
    })
  })

  it('refuses to remove the group creator', async () => {
    await expect(
      callerAsUserA().groups.removeUnlinkedMember({
        groupId: SHARED_GROUP.id,
        userId: USER_A.id,
      }),
    ).rejects.toThrow(/creator/i)
    expect(prisma.userGroup.deleteMany).not.toHaveBeenCalled()
  })

  it('refuses to remove a member who has a participant slot via removeUnlinkedMember', async () => {
    const slottedGroup = {
      ...SHARED_GROUP,
      participants: [
        SHARED_GROUP.participants[0],
        {
          id: 'p-shared-c',
          name: 'Charlie',
          userId: USER_C.id,
          email: USER_C.email,
          groupId: SHARED_GROUP.id,
        },
      ],
    }
    jest.mocked(prisma.group.findUnique).mockResolvedValue(slottedGroup as never)
    await expect(
      callerAsUserA().groups.removeUnlinkedMember({
        groupId: SHARED_GROUP.id,
        userId: USER_C.id,
      }),
    ).rejects.toThrow(/participant slot/i)
    expect(prisma.userGroup.deleteMany).not.toHaveBeenCalled()
  })

  it('blocks non-admin members and strangers from listing or removing unlinked members', async () => {
    // Stranger User B
    await expect(
      callerAsUserB().groups.listUnlinkedMembers({ groupId: SHARED_GROUP.id }),
    ).rejects.toThrow()
    await expect(
      callerAsUserB().groups.removeUnlinkedMember({
        groupId: SHARED_GROUP.id,
        userId: VIEWER_ID,
      }),
    ).rejects.toThrow()

    // Non-admin member User C
    jest.mocked(prisma.userGroup.findUnique).mockResolvedValue({ id: 'ug-c' } as never)
    await expect(
      callerAsUserC().groups.listUnlinkedMembers({ groupId: SHARED_GROUP.id }),
    ).rejects.toThrow()
    await expect(
      callerAsUserC().groups.removeUnlinkedMember({
        groupId: SHARED_GROUP.id,
        userId: VIEWER_ID,
      }),
    ).rejects.toThrow()
    expect(prisma.userGroup.deleteMany).not.toHaveBeenCalled()
  })

  it('blocks listing or removing unlinked members on direct groups', async () => {
    await expect(
      callerAsUserA().groups.listUnlinkedMembers({ groupId: DIRECT_GROUP.id }),
    ).rejects.toThrow()
    await expect(
      callerAsUserA().groups.removeUnlinkedMember({
        groupId: DIRECT_GROUP.id,
        userId: VIEWER_ID,
      }),
    ).rejects.toThrow()
  })
})
