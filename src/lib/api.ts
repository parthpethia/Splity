import {
  ActivityType,
  Expense,
  Prisma,
  RecurrenceRule,
  RecurringExpenseLink,
} from '@/generated/prisma/client'
import {
  assertGroupAccess,
  checkGroupAccess,
  generateOpaqueInviteToken,
  GroupAccessError,
  stripGroupSecrets,
} from '@/lib/authz'
import {
  Balances,
  getBalances,
  getPairwiseReimbursements,
  Reimbursement,
} from '@/lib/balances'
import { sendFriendInviteEmail, sendGroupInviteEmail } from '@/lib/email'
import { canManageSettlement, isGroupAdmin } from '@/lib/group-admin'
import { normalizePhoneNumber } from '@/lib/phone'
import { prisma } from '@/lib/prisma'
import { randomId } from '@/lib/random'
import { nextRecurringDate, usesAnchorDay } from '@/lib/recurrence'
import { ExpenseFormValues, FriendFormValues, GroupFormValues } from '@/lib/schemas'

// Re-exported for backwards compatibility with existing server-side importers.
export { randomId }

const IS_TEST_ENV = process.env['NODE_ENV'] === 'test'
const CATEGORIES_CACHE_TTL_MS = 10 * 60 * 1000
const RECURRING_CHECK_COOLDOWN_MS = 60 * 1000

type CachedCategoriesEntry = {
  value: Awaited<ReturnType<typeof prisma.category.findMany>>
  expiresAtMs: number
}

let categoriesCache: CachedCategoriesEntry | null = null
const recurringCheckCooldown = new Map<string, number>()

function clearRecurringCooldown(groupId: string) {
  recurringCheckCooldown.delete(groupId)
}

export async function invalidateGroupBalanceCache(groupId: string) {
  try {
    const cacheRepo = (
      prisma as unknown as {
        groupBalanceCache?: { deleteMany?: (args: unknown) => Promise<unknown> }
      }
    ).groupBalanceCache
    if (typeof cacheRepo?.deleteMany === 'function') {
      await cacheRepo.deleteMany({ where: { groupId } })
    }
  } catch {
    // Non-fatal in mocked unit tests or if cache table is absent.
  }
}

export type GroupBalanceSnapshot = {
  balances: Balances
  pairwise: Reimbursement[]
}

export async function getGroupBalanceSnapshotsBatched(
  groupIds: string[],
): Promise<Map<string, GroupBalanceSnapshot>> {
  const uniqueIds = Array.from(new Set(groupIds.filter(Boolean)))
  const result = new Map<string, GroupBalanceSnapshot>()
  if (uniqueIds.length === 0) return result

  const cacheRepo = (
    prisma as unknown as {
      groupBalanceCache?: {
        findMany?: (args: {
          where: { groupId: { in: string[] } }
        }) => Promise<
          {
            groupId: string
            balancesJson: unknown
            pairwiseJson: unknown
          }[]
        >
        upsert?: (args: unknown) => Promise<unknown>
      }
    }
  ).groupBalanceCache

  const missedIds: string[] = []
  if (!IS_TEST_ENV && typeof cacheRepo?.findMany === 'function') {
    try {
      const cachedRows = await cacheRepo.findMany({
        where: { groupId: { in: uniqueIds } },
      })
      const cachedMap = new Map(cachedRows.map((row) => [row.groupId, row]))
      for (const id of uniqueIds) {
        const hit = cachedMap.get(id)
        if (hit && hit.balancesJson && Array.isArray(hit.pairwiseJson)) {
          result.set(id, {
            balances: hit.balancesJson as Balances,
            pairwise: hit.pairwiseJson as Reimbursement[],
          })
        } else {
          missedIds.push(id)
        }
      }
    } catch {
      missedIds.push(...uniqueIds)
    }
  } else {
    missedIds.push(...uniqueIds)
  }

  if (missedIds.length > 0) {
    const expensesByGroup = await getExpensesForGroupsBatched(missedIds)
    const rowsToWrite: {
      groupId: string
      balances: Balances
      pairwise: Reimbursement[]
    }[] = []

    for (const id of missedIds) {
      const expenses = expensesByGroup.get(id) ?? []
      const balances = getBalances(expenses)
      const pairwise = getPairwiseReimbursements(expenses)
      result.set(id, { balances, pairwise })
      rowsToWrite.push({ groupId: id, balances, pairwise })
    }

    if (
      !IS_TEST_ENV &&
      rowsToWrite.length > 0 &&
      typeof (prisma as unknown as { $executeRaw?: unknown }).$executeRaw ===
        'function'
    ) {
      const values = rowsToWrite.map(
        (r) =>
          Prisma.sql`(${r.groupId}, ${JSON.stringify(r.balances)}::jsonb, ${JSON.stringify(r.pairwise)}::jsonb, now())`,
      )
      await prisma
        .$executeRaw`
          INSERT INTO "GroupBalanceCache" ("groupId", "balancesJson", "pairwiseJson", "updatedAt")
          VALUES ${Prisma.join(values)}
          ON CONFLICT ("groupId") DO UPDATE
          SET
            "balancesJson" = EXCLUDED."balancesJson",
            "pairwiseJson" = EXCLUDED."pairwiseJson",
            "updatedAt" = now()
        `
        .catch(() => {})
    }
  }

  return result
}

async function resolveParticipantIdentity(params: {
  name: string
  email?: string | null
  isOwner: boolean
  owner?: { userId: string; email?: string | null }
  ownerFriendsByName: Map<
    string,
    { email: string | null; friendUserId: string | null }
  >
  existing?: { email: string | null; userId: string | null }
}) {
  const ownerEmail = params.owner?.email?.trim().toLowerCase() || null
  let cleanEmail =
    params.email !== undefined
      ? params.email?.trim().toLowerCase() || null
      : params.existing?.email?.trim().toLowerCase() ?? null

  // Guard against browser autofill / form row-0 copy leaving the creator's
  // own email on another member's row.
  if (!params.isOwner && ownerEmail && cleanEmail === ownerEmail) {
    cleanEmail = null
  }
  if (params.isOwner && !cleanEmail && ownerEmail) {
    cleanEmail = ownerEmail
  }

  // Never trust client-supplied userId for other members. Only assign:
  // - the authenticated owner's own userId for their own row
  // - an existing DB-verified link if the email didn't change
  // - a server-resolved link from the owner's Friend row or a VERIFIED email profile
  let resolvedUserId: string | null = params.isOwner
    ? params.owner?.userId ?? null
    : params.existing &&
        (!cleanEmail || params.existing.email?.toLowerCase() === cleanEmail)
      ? params.existing.userId
      : null

  if (!params.isOwner && !cleanEmail && !resolvedUserId) {
    const matchedFriend = params.ownerFriendsByName.get(
      params.name.trim().toLowerCase(),
    )
    if (matchedFriend) {
      cleanEmail = matchedFriend.email?.trim().toLowerCase() || null
      resolvedUserId = matchedFriend.friendUserId
    }
  }

  if (!resolvedUserId && cleanEmail) {
    const matched = await lookupProfileByEmail(cleanEmail)
    if (matched) {
      resolvedUserId = matched.id
    }
  }

  return { cleanEmail, resolvedUserId }
}

async function getOwnerFriendsByName(userId?: string) {
  if (!userId) {
    return new Map<
      string,
      { email: string | null; friendUserId: string | null }
    >()
  }
  const rows = await prisma.friend.findMany({
    where: { userId },
    select: { name: true, email: true, friendUserId: true },
  })
  const map = new Map<
    string,
    { email: string | null; friendUserId: string | null }
  >()
  for (const row of rows) {
    map.set(row.name.trim().toLowerCase(), {
      email: row.email,
      friendUserId: row.friendUserId,
    })
  }
  return map
}

export async function createGroup(
  groupFormValues: GroupFormValues,
  owner?: {
    userId: string
    email?: string | null
    fullName?: string | null
    baseUrl?: string
  },
) {
  const groupId = randomId()
  const hasExplicitOwner = Boolean(
    owner && groupFormValues.participants.some((x) => x.userId === owner.userId),
  )
  const ownerFriendsByName = await getOwnerFriendsByName(owner?.userId)

  const participantsData = await Promise.all(
    groupFormValues.participants.map(async (p, index) => {
      const isOwner = Boolean(
        owner &&
          (p.userId === owner.userId || (!hasExplicitOwner && index === 0)),
      )
      const { cleanEmail, resolvedUserId } = await resolveParticipantIdentity({
        name: p.name,
        email: p.email,
        isOwner,
        owner,
        ownerFriendsByName,
      })

      return {
        id: randomId(),
        name: p.name,
        email: cleanEmail,
        userId: resolvedUserId,
      }
    }),
  )

  const userIdsToLink = Array.from(
    new Set([
      ...(owner ? [owner.userId] : []),
      ...participantsData
        .map((p) => p.userId)
        .filter((id): id is string => Boolean(id)),
    ]),
  )

  const createdGroup = await prisma.group.create({
    data: {
      id: groupId,
      name: groupFormValues.name,
      information: groupFormValues.information,
      currency: groupFormValues.currency || '₹',
      currencyCode: groupFormValues.currencyCode ?? 'INR',
      groupType: groupFormValues.groupType ?? 'other',
      simplifyDebts: groupFormValues.simplifyDebts ?? true,
      createdByUserId: owner?.userId ?? null,
      participants: {
        createMany: {
          data: participantsData,
        },
      },
      ...(userIdsToLink.length > 0
        ? {
            userGroups: {
              createMany: {
                data: userIdsToLink.map((userId) => ({
                  id: randomId(),
                  userId,
                })),
              },
            },
          }
        : {}),
    },
    include: { participants: true },
  })

  if (owner) {
    const inviterName =
      owner.fullName || owner.email?.split('@')[0] || 'Someone'
    const unlinkedWithEmail = createdGroup.participants.filter(
      (p) => p.email && !p.userId,
    )
    await Promise.allSettled(
      unlinkedWithEmail.map((p) =>
        sendGroupInviteEmail({
          to: p.email!,
          participantName: p.name,
          groupName: createdGroup.name,
          groupId: createdGroup.id,
          inviterName,
          inviterEmail: owner.email,
          baseUrl: owner.baseUrl,
        }),
      ),
    )
  }

  return stripGroupSecrets(createdGroup)
}

async function assertSettlementPermission(
  group: Awaited<ReturnType<typeof getGroup>>,
  actingUserId: string,
  involvedParticipantIds: string[],
  action: 'record' | 'update' | 'delete',
) {
  if (!canManageSettlement(group, actingUserId, involvedParticipantIds)) {
    throw new Error(
      `Only the involved member or the group admin can ${action} this settlement.`,
    )
  }
}

export async function createExpense(
  expenseFormValues: ExpenseFormValues,
  groupId: string,
  participantId?: string,
  // The expense form mints the id up front so the split it previews is the
  // one the saved expense gets (the id seeds who takes the leftover minor
  // unit, see `getExpenseShares`).
  expenseId: string = randomId(),
  actingUserId?: string,
): Promise<Expense> {
  const group = await getGroup(groupId)
  if (!group) throw new Error(`Invalid group ID: ${groupId}`)

  const involvedIds = [
    expenseFormValues.paidBy,
    ...expenseFormValues.paidFor.map((p) => p.participant),
    ...(expenseFormValues.payers?.map((p) => p.participant) ?? []),
  ]
  for (const participant of involvedIds) {
    if (!group.participants.some((p) => p.id === participant))
      throw new Error(`Invalid participant ID: ${participant}`)
  }

  if (actingUserId !== undefined && expenseFormValues.isReimbursement) {
    await assertSettlementPermission(group, actingUserId, involvedIds, 'record')
  }

  const isCreateRecurrence =
    expenseFormValues.recurrenceRule !== RecurrenceRule.NONE
  const recurringExpenseLinkPayload = createPayloadForNewRecurringExpenseLink(
    expenseFormValues.recurrenceRule as RecurrenceRule,
    expenseFormValues.expenseDate,
    groupId,
  )

  const [created] = await Promise.all([
    prisma.expense.create({
    data: {
      id: expenseId,
      groupId,
      expenseDate: expenseFormValues.expenseDate,
      categoryId: expenseFormValues.category,
      amount: expenseFormValues.amount,
      originalAmount: expenseFormValues.originalAmount,
      originalCurrency: expenseFormValues.originalCurrency,
      conversionRate: expenseFormValues.conversionRate,
      title: expenseFormValues.title,
      paidById: expenseFormValues.paidBy,
      splitMode: expenseFormValues.splitMode,
      recurrenceRule: expenseFormValues.recurrenceRule,
      recurringExpenseLink: {
        ...(isCreateRecurrence
          ? {
              create: recurringExpenseLinkPayload,
            }
          : {}),
      },
      ...(expenseFormValues.payers && expenseFormValues.payers.length > 0
        ? {
            payers: {
              createMany: {
                data: expenseFormValues.payers.map((payer) => ({
                  participantId: payer.participant,
                  amount: Number(payer.amount),
                })),
              },
            },
          }
        : {}),
      paidFor: {
        createMany: {
          data: expenseFormValues.paidFor.map((paidFor) => ({
            participantId: paidFor.participant,
            shares: paidFor.shares,
          })),
        },
      },
      isReimbursement: expenseFormValues.isReimbursement,
      documents: {
        createMany: {
          data: expenseFormValues.documents.map((doc) => ({
            id: randomId(),
            url: doc.url,
            width: doc.width,
            height: doc.height,
          })),
        },
      },
      notes: expenseFormValues.notes,
      ...(expenseFormValues.items
        ? { items: expenseFormValues.items as Prisma.InputJsonValue }
        : {}),
    },
  }),
    logActivity(groupId, ActivityType.CREATE_EXPENSE, {
      participantId,
      expenseId,
      data: expenseFormValues.title,
    }),
    invalidateGroupBalanceCache(groupId),
  ])
  clearRecurringCooldown(groupId)
  return created
}

export async function deleteExpense(
  groupId: string,
  expenseId: string,
  participantId?: string,
  actingUserId?: string,
) {
  const existingExpense = await getExpense(groupId, expenseId)
  if (!existingExpense) {
    throw new Error('Expense not found.')
  }
  if (actingUserId !== undefined && existingExpense.isReimbursement) {
    const group = await getGroup(groupId)
    const existingInvolved = [
      existingExpense.paidById,
      ...existingExpense.payers.map((p) => p.participantId),
      ...existingExpense.paidFor.map((p) => p.participantId),
    ]
    await assertSettlementPermission(
      group,
      actingUserId,
      existingInvolved,
      'delete',
    )
  }
  await Promise.all([
    prisma.expense.delete({
      where: { id: existingExpense.id },
      include: { paidFor: true, paidBy: true },
    }),
    logActivity(groupId, ActivityType.DELETE_EXPENSE, {
      participantId,
      expenseId,
      data: existingExpense.title,
    }),
    invalidateGroupBalanceCache(groupId),
  ])
  clearRecurringCooldown(groupId)
}

// Instead of deleting a group and all its data right away, it is scheduled for
// deletion, and can be restored during this grace period. Once it is over, the
// group is purged by src/lib/group-deletion.ts.
const GROUP_DELETION_GRACE_PERIOD_MS = 30 * 24 * 60 * 60 * 1000

export async function scheduleGroupDeletion(
  groupId: string,
  groupName: string,
  participantId?: string,
  actingUserId?: string,
) {
  const existing = await getGroup(groupId)
  if (!existing) throw new Error('Invalid group ID')
  if (
    actingUserId !== undefined &&
    !isGroupAdmin(existing, actingUserId)
  ) {
    throw new Error('Only the group admin can delete this group.')
  }

  // A single conditional update, so that two concurrent requests cannot both
  // succeed, nor push the deletion date back.
  const { count } = await prisma.group.updateMany({
    where: { id: groupId, name: groupName, deleteAt: null },
    data: { deleteAt: new Date(Date.now() + GROUP_DELETION_GRACE_PERIOD_MS) },
  })
  if (count === 0) {
    const group = await getGroup(groupId)
    if (!group) throw new Error('Invalid group ID')
    if (group.deleteAt)
      throw new Error('Group is already scheduled for deletion')
    throw new Error('Group name does not match')
  }

  await logActivity(groupId, ActivityType.SCHEDULE_GROUP_DELETION, {
    participantId,
  })
}

export async function restoreGroup(
  groupId: string,
  participantId?: string,
  actingUserId?: string,
) {
  const existing = await getGroup(groupId)
  if (!existing) throw new Error('Invalid group ID')
  if (
    actingUserId !== undefined &&
    !isGroupAdmin(existing, actingUserId)
  ) {
    throw new Error('Only the group admin can restore this group.')
  }

  // Once its deletion date has passed, the group may be being purged: it can
  // no longer be restored.
  const { count } = await prisma.group.updateMany({
    where: { id: groupId, deleteAt: { gt: new Date() } },
    data: { deleteAt: null },
  })
  if (count === 0)
    throw new Error(
      'Group is not scheduled for deletion, or can no longer be restored',
    )

  await logActivity(groupId, ActivityType.RESTORE_GROUP, { participantId })
}

export async function getGroupExpensesParticipants(groupId: string) {
  const [payers, paidFor] = await Promise.all([
    prisma.expense.findMany({
      where: { groupId },
      distinct: ['paidById'],
      select: { paidById: true },
    }),
    prisma.expensePaidFor.findMany({
      where: { expense: { groupId } },
      distinct: ['participantId'],
      select: { participantId: true },
    }),
  ])

  return Array.from(
    new Set([
      ...payers.map((expense) => expense.paidById),
      ...paidFor.map((row) => row.participantId),
    ]),
  )
}

export async function getGroups(groupIds: string[]) {
  return (
    await prisma.group.findMany({
      where: { id: { in: groupIds } },
      include: { _count: { select: { participants: true } } },
    })
  ).map((group) => ({
    ...stripGroupSecrets(group),
    createdAt: group.createdAt.toISOString(),
  }))
}

export async function getGroupsWithParticipants(groupIds: string[]) {
  if (groupIds.length === 0) return []
  const groups = await prisma.group.findMany({
    where: { id: { in: groupIds } },
    include: { participants: true },
  })
  return groups.map((group) => stripGroupSecrets(group))
}

export async function getGroupStatsExpenses(groupId: string) {
  return prisma.expense.findMany({
    where: { groupId },
    select: {
      id: true,
      title: true,
      amount: true,
      expenseDate: true,
      categoryId: true,
      category: true,
      isReimbursement: true,
      splitMode: true,
      paidBy: { select: { id: true, name: true } },
      payers: {
        select: {
          participantId: true,
          amount: true,
          participant: { select: { id: true, name: true } },
        },
      },
      paidFor: {
        select: {
          participant: { select: { id: true, name: true } },
          shares: true,
        },
      },
    },
  })
}

export async function updateExpense(
  groupId: string,
  expenseId: string,
  expenseFormValues: ExpenseFormValues,
  participantId?: string,
  actingUserId?: string,
) {
  const group = await getGroup(groupId)
  if (!group) throw new Error(`Invalid group ID: ${groupId}`)

  const existingExpense = await getExpense(groupId, expenseId)
  if (!existingExpense) throw new Error(`Invalid expense ID: ${expenseId}`)

  const newInvolved = [
    expenseFormValues.paidBy,
    ...expenseFormValues.paidFor.map((p) => p.participant),
    ...(expenseFormValues.payers?.map((p) => p.participant) ?? []),
  ]
  for (const participant of newInvolved) {
    if (!group.participants.some((p) => p.id === participant))
      throw new Error(`Invalid participant ID: ${participant}`)
  }

  if (
    actingUserId !== undefined &&
    (existingExpense.isReimbursement || expenseFormValues.isReimbursement)
  ) {
    if (existingExpense.isReimbursement) {
      const existingInvolved = [
        existingExpense.paidById,
        ...(existingExpense.payers?.map((p) => p.participantId) ?? []),
        ...existingExpense.paidFor.map((p) => p.participantId),
      ]
      await assertSettlementPermission(
        group,
        actingUserId,
        existingInvolved,
        'update',
      )
    }
    if (expenseFormValues.isReimbursement) {
      await assertSettlementPermission(group, actingUserId, newInvolved, 'update')
    }
  }

  await logActivity(groupId, ActivityType.UPDATE_EXPENSE, {
    participantId,
    expenseId,
    data: expenseFormValues.title,
  })

  const isDeleteRecurrenceExpenseLink =
    existingExpense.recurrenceRule !== RecurrenceRule.NONE &&
    expenseFormValues.recurrenceRule === RecurrenceRule.NONE &&
    // Delete the existing RecurrenceExpenseLink only if it has not been acted upon yet
    existingExpense.recurringExpenseLink?.nextExpenseCreatedAt === null

  const expenseDateChanged =
    existingExpense.expenseDate.getUTCFullYear() !==
      expenseFormValues.expenseDate.getUTCFullYear() ||
    existingExpense.expenseDate.getUTCMonth() !==
      expenseFormValues.expenseDate.getUTCMonth() ||
    existingExpense.expenseDate.getUTCDate() !==
      expenseFormValues.expenseDate.getUTCDate()
  const isUpdateRecurrenceExpenseLink =
    existingExpense.recurringExpenseLink?.nextExpenseCreatedAt === null &&
    expenseFormValues.recurrenceRule !== RecurrenceRule.NONE &&
    (existingExpense.recurrenceRule !== expenseFormValues.recurrenceRule ||
      expenseDateChanged)
  const isCreateRecurrenceExpenseLink =
    existingExpense.recurrenceRule === RecurrenceRule.NONE &&
    expenseFormValues.recurrenceRule !== RecurrenceRule.NONE &&
    // Create a new RecurrenceExpenseLink only if one does not already exist for the expense
    existingExpense.recurringExpenseLink === null

  const newRecurringExpenseLink = createPayloadForNewRecurringExpenseLink(
    expenseFormValues.recurrenceRule as RecurrenceRule,
    expenseFormValues.expenseDate,
    groupId,
  )

  const updatedAnchorDay = usesAnchorDay(expenseFormValues.recurrenceRule)
    ? expenseFormValues.expenseDate.getUTCDate()
    : null
  const updatedRecurrenceExpenseLinkNextExpenseDate = nextRecurringDate(
    expenseFormValues.recurrenceRule,
    expenseFormValues.expenseDate,
    updatedAnchorDay,
  )

  const updatedExpense = await prisma.expense.update({
    where: { id: expenseId },
    data: {
      expenseDate: expenseFormValues.expenseDate,
      amount: expenseFormValues.amount,
      originalAmount: expenseFormValues.originalAmount,
      originalCurrency: expenseFormValues.originalCurrency,
      conversionRate: expenseFormValues.conversionRate,
      title: expenseFormValues.title,
      categoryId: expenseFormValues.category,
      paidById: expenseFormValues.paidBy,
      splitMode: expenseFormValues.splitMode,
      recurrenceRule: expenseFormValues.recurrenceRule,
      paidFor: {
        create: expenseFormValues.paidFor
          .filter(
            (p) =>
              !existingExpense.paidFor.some(
                (pp) => pp.participantId === p.participant,
              ),
          )
          .map((paidFor) => ({
            participantId: paidFor.participant,
            shares: paidFor.shares,
          })),
        update: expenseFormValues.paidFor.map((paidFor) => ({
          where: {
            expenseId_participantId: {
              expenseId,
              participantId: paidFor.participant,
            },
          },
          data: {
            shares: paidFor.shares,
          },
        })),
        deleteMany: existingExpense.paidFor.filter(
          (paidFor) =>
            !expenseFormValues.paidFor.some(
              (pf) => pf.participant === paidFor.participantId,
            ),
        ),
      },
      recurringExpenseLink: {
        ...(isCreateRecurrenceExpenseLink
          ? {
              create: newRecurringExpenseLink,
            }
          : {}),
        ...(isUpdateRecurrenceExpenseLink
          ? {
              update: {
                nextExpenseDate: updatedRecurrenceExpenseLinkNextExpenseDate,
                anchorDay: updatedAnchorDay,
              },
            }
          : {}),
        delete: isDeleteRecurrenceExpenseLink,
      },
      isReimbursement: expenseFormValues.isReimbursement,
      documents: {
        connectOrCreate: expenseFormValues.documents.map((doc) => ({
          create: doc,
          where: { id: doc.id },
        })),
        deleteMany: existingExpense.documents
          .filter(
            (existingDoc) =>
              !expenseFormValues.documents.some(
                (doc) => doc.id === existingDoc.id,
              ),
          )
          .map((doc) => ({
            id: doc.id,
          })),
      },
      notes: expenseFormValues.notes,
      ...(expenseFormValues.items !== undefined
        ? { items: expenseFormValues.items as Prisma.InputJsonValue }
        : {}),
      ...(expenseFormValues.payers !== undefined
        ? {
            payers: {
              deleteMany: {},
              createMany: {
                data: expenseFormValues.payers.map((payer) => ({
                  participantId: payer.participant,
                  amount: Number(payer.amount),
                })),
              },
            },
          }
        : {}),
    },
  })
  clearRecurringCooldown(groupId)
  await invalidateGroupBalanceCache(groupId)
  return updatedExpense
}

export async function updateGroup(
  groupId: string,
  groupFormValues: GroupFormValues,
  participantId?: string,
  actingUser?: {
    userId: string
    email?: string | null
    fullName?: string | null
    baseUrl?: string
  },
) {
  const existingGroup = await getGroup(groupId)
  if (!existingGroup) throw new Error('Invalid group ID')

  if (
    actingUser !== undefined &&
    !isGroupAdmin(existingGroup, actingUser.userId)
  ) {
    throw new Error(
      'Only the group admin can update group settings or manage members.',
    )
  }

  const protectedIds = new Set(await getGroupExpensesParticipants(groupId))
  const removedParticipants = existingGroup.participants.filter(
    (p) => !groupFormValues.participants.some((p2) => p2.id === p.id),
  )
  if (removedParticipants.some((p) => protectedIds.has(p.id))) {
    throw new Error(
      'Cannot remove a member who is already part of an expense.',
    )
  }

  const existingById = new Map(
    existingGroup.participants.map((p) => [p.id, p]),
  )
  const ownerFriendsByName = await getOwnerFriendsByName(actingUser?.userId)

  const resolvedParticipants = await Promise.all(
    groupFormValues.participants.map(async (participant) => {
      const existing = participant.id
        ? existingById.get(participant.id)
        : undefined
      const isOwner = Boolean(
        actingUser &&
          (existing?.userId === actingUser.userId ||
            participant.userId === actingUser.userId),
      )

      const { cleanEmail, resolvedUserId } = await resolveParticipantIdentity({
        name: participant.name,
        email: participant.email,
        isOwner,
        owner: actingUser,
        ownerFriendsByName,
        existing: existing
          ? { email: existing.email, userId: existing.userId }
          : undefined,
      })

      const emailWasAddedOrChanged =
        Boolean(cleanEmail) &&
        (!existing || existing.email?.toLowerCase() !== cleanEmail)

      return {
        ...participant,
        cleanEmail,
        resolvedUserId,
        shouldInvite: Boolean(cleanEmail && !resolvedUserId && emailWasAddedOrChanged),
      }
    }),
  )

  await logActivity(groupId, ActivityType.UPDATE_GROUP, { participantId })

  const updated = await prisma.group.update({
    where: { id: groupId },
    data: {
      name: groupFormValues.name,
      information: groupFormValues.information,
      currency: groupFormValues.currency,
      currencyCode: groupFormValues.currencyCode,
      ...(groupFormValues.groupType !== undefined
        ? { groupType: groupFormValues.groupType }
        : {}),
      ...(groupFormValues.simplifyDebts !== undefined
        ? { simplifyDebts: groupFormValues.simplifyDebts }
        : {}),
      participants: {
        deleteMany: removedParticipants.map((p) => ({ id: p.id })),
        updateMany: resolvedParticipants
          .filter((participant) => participant.id !== undefined)
          .map((participant) => ({
            where: { id: participant.id },
            data: {
              name: participant.name,
              email: participant.cleanEmail,
              userId: participant.resolvedUserId,
            },
          })),
        createMany: {
          data: resolvedParticipants
            .filter((participant) => participant.id === undefined)
            .map((participant) => ({
              id: randomId(),
              name: participant.name,
              email: participant.cleanEmail,
              userId: participant.resolvedUserId,
            })),
        },
      },
    },
    include: { participants: true },
  })

  // Revoke group access immediately for any linked user whose participant row was removed.
  const remainingUserIds = new Set(
    updated.participants
      .map((p) => p.userId)
      .filter((id): id is string => Boolean(id)),
  )
  const removedUserIds = Array.from(
    new Set(
      removedParticipants
        .map((p) => p.userId)
        .filter((uid): uid is string => Boolean(uid))
        .filter(
          (uid) =>
            uid !== updated.createdByUserId && !remainingUserIds.has(uid),
        ),
    ),
  )
  if (removedUserIds.length > 0) {
    await prisma.userGroup.deleteMany({
      where: {
        groupId,
        userId: { in: removedUserIds },
      },
    })
  }

  // Ensure all linked user accounts see the group on their dashboard
  const linkedUserIds = Array.from(remainingUserIds)
  await Promise.allSettled(
    linkedUserIds.map((uid) => ensureUserGroup(uid, groupId)),
  )

  // Send invite emails to newly added/emailed unlinked members
  if (actingUser) {
    const inviterName =
      actingUser.fullName || actingUser.email?.split('@')[0] || 'Someone'
    const toInvite = resolvedParticipants.filter((p) => p.shouldInvite)
    await Promise.allSettled(
      toInvite.map((p) =>
        sendGroupInviteEmail({
          to: p.cleanEmail!,
          participantName: p.name,
          groupName: updated.name,
          groupId: updated.id,
          inviterName,
          inviterEmail: actingUser.email,
          baseUrl: actingUser.baseUrl,
        }),
      ),
    )
  }

  await invalidateGroupBalanceCache(groupId)
  return stripGroupSecrets(updated)
}

export async function getGroup(groupId: string) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: { participants: true },
  })
  return group ? stripGroupSecrets(group) : null
}

export async function getCategories() {
  if (!IS_TEST_ENV && categoriesCache && categoriesCache.expiresAtMs > Date.now()) {
    return categoriesCache.value
  }
  const categories = await prisma.category.findMany()
  if (!IS_TEST_ENV) {
    categoriesCache = {
      value: categories,
      expiresAtMs: Date.now() + CATEGORIES_CACHE_TTL_MS,
    }
  }
  return categories
}

export async function getGroupExpenses(
  groupId: string,
  options?: {
    offset?: number
    length?: number
    filter?: string
    categoryId?: number
    participantId?: string
    type?: 'all' | 'expenses' | 'reimbursements' | 'recurring'
    sort?: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'
  },
) {
  await createRecurringExpenses([groupId])

  const where: Prisma.ExpenseWhereInput = {
    groupId,
    // Search matches the title or the notes (#601).
    OR: options?.filter
      ? [
          { title: { contains: options.filter, mode: 'insensitive' } },
          { notes: { contains: options.filter, mode: 'insensitive' } },
        ]
      : undefined,
    ...(options?.categoryId !== undefined
      ? { categoryId: options.categoryId }
      : {}),
    ...(options?.type === 'expenses' ? { isReimbursement: false } : {}),
    ...(options?.type === 'reimbursements' ? { isReimbursement: true } : {}),
    ...(options?.type === 'recurring'
      ? { recurrenceRule: { not: RecurrenceRule.NONE } }
      : {}),
    ...(options?.participantId
      ? {
          AND: [
            {
              OR: [
                { paidById: options.participantId },
                { payers: { some: { participantId: options.participantId } } },
                { paidFor: { some: { participantId: options.participantId } } },
              ],
            },
          ],
        }
      : {}),
  }

  const orderBy: Prisma.ExpenseOrderByWithRelationInput[] =
    options?.sort === 'date_asc'
      ? [{ expenseDate: 'asc' }, { createdAt: 'asc' }]
      : options?.sort === 'amount_desc'
        ? [{ amount: 'desc' }, { expenseDate: 'desc' }]
        : options?.sort === 'amount_asc'
          ? [{ amount: 'asc' }, { expenseDate: 'desc' }]
          : [{ expenseDate: 'desc' }, { createdAt: 'desc' }]

  return prisma.expense.findMany({
    select: {
      amount: true,
      category: true,
      createdAt: true,
      expenseDate: true,
      id: true,
      isReimbursement: true,
      originalAmount: true,
      originalCurrency: true,
      items: true,
      notes: true,
      paidBy: { select: { id: true, name: true } },
      payers: {
        select: {
          participantId: true,
          amount: true,
          participant: { select: { id: true, name: true } },
        },
      },
      paidFor: {
        select: {
          participant: { select: { id: true, name: true } },
          shares: true,
        },
      },
      splitMode: true,
      recurrenceRule: true,
      title: true,
      _count: { select: { documents: true, comments: true } },
    },
    where,
    orderBy,
    skip: options && options.offset,
    take: options && options.length,
  })
}

export async function getGroupExpenseCount(groupId: string) {
  return prisma.expense.count({ where: { groupId } })
}

/**
 * Returns the currently active recurring expenses of a group: the latest frame
 * of every ongoing recurring series. Each materialized frame keeps its own
 * `recurringExpenseLink`, but only the current frame's link is still "open"
 * (`nextExpenseCreatedAt` is null) — past frames have it set once their
 * successor is created (see `createRecurringExpenses`). Filtering on the open
 * link ensures a single subscription is counted only once. Used for recurring
 * stats (#508).
 */
export async function getActiveRecurringExpenses(groupId: string) {
  await createRecurringExpenses([groupId])

  return prisma.expense.findMany({
    select: {
      id: true,
      title: true,
      amount: true,
      category: true,
      recurrenceRule: true,
      isReimbursement: true,
    },
    where: {
      groupId,
      isReimbursement: false,
      recurrenceRule: { not: RecurrenceRule.NONE },
      recurringExpenseLink: { is: { nextExpenseCreatedAt: null } },
    },
    orderBy: { amount: 'desc' },
  })
}

export async function getExpense(groupId: string, expenseId: string) {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    include: {
      paidBy: true,
      payers: {
        include: { participant: true },
      },
      paidFor: true,
      category: true,
      documents: true,
      comments: {
        orderBy: { createdAt: 'asc' },
      },
      recurringExpenseLink: true,
    },
  })
  if (!expense || expense.groupId !== groupId) {
    return null
  }
  return expense
}

export async function getActivities(
  groupId: string,
  options?: { offset?: number; length?: number },
) {
  const activities = await prisma.activity.findMany({
    where: { groupId },
    orderBy: [{ time: 'desc' }],
    skip: options?.offset,
    take: options?.length,
  })

  const expenseIds = activities
    .map((activity) => activity.expenseId)
    .filter((id): id is string => Boolean(id))
  const expenses =
    expenseIds.length > 0
      ? await prisma.expense.findMany({
          where: {
            groupId,
            id: { in: expenseIds },
          },
          select: {
            id: true,
            title: true,
            amount: true,
          },
        })
      : []

  return activities.map((activity) => ({
    ...activity,
    expense:
      activity.expenseId !== null
        ? expenses.find((expense) => expense.id === activity.expenseId)
        : undefined,
  }))
}

export async function logActivity(
  groupId: string,
  activityType: ActivityType,
  extra?: { participantId?: string; expenseId?: string; data?: string },
) {
  return prisma.activity.create({
    data: {
      id: randomId(),
      groupId,
      activityType,
      ...extra,
    },
  })
}

export async function processDueRecurringExpenses() {
  return createRecurringExpenses(undefined, { force: true })
}

async function createRecurringExpenses(
  groupIds?: string[],
  options?: { force?: boolean },
): Promise<number> {
  if (groupIds && groupIds.length === 0) return 0

  const nowMs = Date.now()
  let targetGroupIds = groupIds
  if (!IS_TEST_ENV && !options?.force && groupIds && groupIds.length > 0) {
    targetGroupIds = groupIds.filter((id) => {
      const lastChecked = recurringCheckCooldown.get(id)
      return !lastChecked || nowMs - lastChecked > RECURRING_CHECK_COOLDOWN_MS
    })
    if (targetGroupIds.length === 0) return 0
  }

  const localDate = new Date() // Current local date
  const utcDateFromLocal = new Date(
    Date.UTC(
      localDate.getUTCFullYear(),
      localDate.getUTCMonth(),
      localDate.getUTCDate(),
      // More precision beyond date is required to ensure that recurring Expenses are created within <most precises unit> of when expected
      localDate.getUTCHours(),
      localDate.getUTCMinutes(),
    ),
  )

  const recurringExpenseLinksWithExpensesToCreate =
    await prisma.recurringExpenseLink.findMany({
      where: {
        ...(targetGroupIds && targetGroupIds.length > 0
          ? { groupId: { in: targetGroupIds } }
          : {}),
        nextExpenseCreatedAt: null,
        nextExpenseDate: {
          lte: utcDateFromLocal,
        },
      },
      include: {
        currentFrameExpense: {
          include: {
            paidBy: true,
            paidFor: true,
            category: true,
            documents: true,
          },
        },
      },
    })

  if (!IS_TEST_ENV && targetGroupIds && targetGroupIds.length > 0) {
    for (const id of targetGroupIds) {
      recurringCheckCooldown.set(id, nowMs)
    }
    if (recurringCheckCooldown.size > 5000) {
      recurringCheckCooldown.clear()
    }
  }

  let createdCount = 0
  const touchedGroupIds = new Set<string>()

  for (const recurringExpenseLink of recurringExpenseLinksWithExpensesToCreate) {
    let newExpenseDate = recurringExpenseLink.nextExpenseDate

    let currentExpenseRecord = recurringExpenseLink.currentFrameExpense
    let currentReccuringExpenseLinkId = recurringExpenseLink.id
    const anchorDay =
      recurringExpenseLink.anchorDay ??
      (usesAnchorDay(currentExpenseRecord.recurrenceRule)
        ? currentExpenseRecord.expenseDate.getUTCDate()
        : null)

    while (newExpenseDate < utcDateFromLocal) {
      const recurrenceRule = currentExpenseRecord.recurrenceRule

      if (recurrenceRule === null || recurrenceRule === RecurrenceRule.NONE)
        break

      const newExpenseId = randomId()
      const newRecurringExpenseLinkId = randomId()

      const newRecurringExpenseNextExpenseDate = nextRecurringDate(
        recurrenceRule,
        newExpenseDate,
        anchorDay,
      )

      const {
        category,
        paidBy,
        paidFor,
        documents,
        payers,
        comments,
        items,
        ...destructeredCurrentExpenseRecord
      } = currentExpenseRecord as typeof currentExpenseRecord & {
        payers?: { participantId: string; amount: number }[]
        comments?: unknown[]
        items?: Prisma.InputJsonValue | null
      }

      // Use a transacton to ensure that the only one expense is created for the RecurringExpenseLink
      // just in case two clients are processing the same RecurringExpenseLink at the same time
      const newExpense = await prisma
        .$transaction(async (transaction) => {
          const newExpense = await transaction.expense.create({
            data: {
              ...destructeredCurrentExpenseRecord,
              ...(items !== null && items !== undefined ? { items } : {}),
              categoryId: currentExpenseRecord.categoryId,
              paidById: currentExpenseRecord.paidById,
              ...(payers && payers.length > 0
                ? {
                    payers: {
                      createMany: {
                        data: payers.map((payer) => ({
                          participantId: payer.participantId,
                          amount: payer.amount,
                        })),
                      },
                    },
                  }
                : {}),
              paidFor: {
                createMany: {
                  data: currentExpenseRecord.paidFor.map((paidFor) => ({
                    participantId: paidFor.participantId,
                    shares: paidFor.shares,
                  })),
                },
              },
              documents: {
                createMany: {
                  data: currentExpenseRecord.documents.map(
                    (documentRecord) => ({
                      id: randomId(),
                      url: documentRecord.url,
                      width: documentRecord.width,
                      height: documentRecord.height,
                    }),
                  ),
                },
              },
              id: newExpenseId,
              expenseDate: newExpenseDate,
              recurringExpenseLink: {
                create: {
                  groupId: currentExpenseRecord.groupId,
                  id: newRecurringExpenseLinkId,
                  nextExpenseDate: newRecurringExpenseNextExpenseDate,
                  anchorDay,
                },
              },
            },
            // Ensure that the same information is available on the returned record that was created
            include: {
              paidFor: true,
              documents: true,
              category: true,
              paidBy: true,
            },
          })

          // Mark the RecurringExpenseLink as being "completed" since the new Expense was created
          // if an expense hasn't been created for this RecurringExpenseLink yet
          await transaction.recurringExpenseLink.update({
            where: {
              id: currentReccuringExpenseLinkId,
              nextExpenseCreatedAt: null,
            },
            data: {
              nextExpenseCreatedAt: newExpense.createdAt,
              anchorDay,
            },
          })

          return newExpense
        })
        .catch(() => {
          console.error(
            'Failed to created recurringExpense for expenseId: %s',
            currentExpenseRecord.id,
          )
          return null
        })

      // If the new expense failed to be created, break out of the while-loop
      if (newExpense === null) break

      createdCount += 1
      touchedGroupIds.add(currentExpenseRecord.groupId)
      // Set the values for the next iteration of the for-loop in case multiple recurring Expenses need to be created
      currentExpenseRecord = newExpense
      currentReccuringExpenseLinkId = newRecurringExpenseLinkId
      newExpenseDate = newRecurringExpenseNextExpenseDate
    }
  }

  if (touchedGroupIds.size > 0) {
    await Promise.allSettled(
      Array.from(touchedGroupIds).map((gid) => invalidateGroupBalanceCache(gid)),
    )
  }

  return createdCount
}

function createPayloadForNewRecurringExpenseLink(
  recurrenceRule: RecurrenceRule,
  priorDateToNextRecurrence: Date,
  groupId: String,
): RecurringExpenseLink {
  const anchorDay = usesAnchorDay(recurrenceRule)
    ? priorDateToNextRecurrence.getUTCDate()
    : null
  const nextExpenseDate = nextRecurringDate(
    recurrenceRule,
    priorDateToNextRecurrence,
    anchorDay,
  )

  const recurringExpenseLinkId = randomId()
  const recurringExpenseLinkPayload = {
    id: recurringExpenseLinkId,
    groupId: groupId,
    nextExpenseDate: nextExpenseDate,
    anchorDay,
  }

  return recurringExpenseLinkPayload as RecurringExpenseLink
}

export async function hasGroupAccess(
  userId: string,
  groupId: string,
): Promise<{ exists: boolean; allowed: boolean }> {
  const res = await checkGroupAccess(userId, groupId)
  return { exists: res.exists, allowed: res.allowed }
}

export async function getOrCreateGroupInviteToken(
  groupId: string,
  actingUserId: string,
): Promise<string> {
  await assertGroupAccess(actingUserId, groupId, {
    requireAdmin: true,
    forbidDirect: true,
  })
  const existing = await prisma.group.findUnique({
    where: { id: groupId },
    select: { inviteToken: true },
  })
  if (existing?.inviteToken) {
    return existing.inviteToken
  }
  const token = generateOpaqueInviteToken()
  const updated = await prisma.group.update({
    where: { id: groupId },
    data: { inviteToken: token, inviteTokenRotatedAt: new Date() },
    select: { inviteToken: true },
  })
  return updated.inviteToken ?? token
}

export async function rotateGroupInviteToken(
  groupId: string,
  actingUserId: string,
): Promise<string> {
  await assertGroupAccess(actingUserId, groupId, {
    requireAdmin: true,
    forbidDirect: true,
  })
  const token = generateOpaqueInviteToken()
  const updated = await prisma.group.update({
    where: { id: groupId },
    data: { inviteToken: token, inviteTokenRotatedAt: new Date() },
    select: { inviteToken: true },
  })
  return updated.inviteToken ?? token
}

export async function joinGroupByInviteToken(
  userId: string,
  token: string,
): Promise<{ groupId: string; groupName: string }> {
  const cleanToken = token.trim()
  if (!cleanToken) {
    throw new GroupAccessError('NOT_FOUND', 'Invite link is invalid or revoked.')
  }
  const group = await prisma.group.findFirst({
    where: { inviteToken: cleanToken, isDirect: false, deleteAt: null },
    select: { id: true, name: true },
  })
  if (!group) {
    throw new GroupAccessError('NOT_FOUND', 'Invite link is invalid or revoked.')
  }
  await prisma.userGroup.upsert({
    where: { userId_groupId: { userId, groupId: group.id } },
    create: {
      id: randomId(),
      userId,
      groupId: group.id,
      isStarred: false,
      isArchived: false,
    },
    update: {},
  })
  return { groupId: group.id, groupName: group.name }
}

export async function ensureUserGroup(
  userId: string,
  groupId: string,
  options?: { isStarred?: boolean; isArchived?: boolean },
) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true, isDirect: true },
  })
  if (!group || group.isDirect) return null

  return prisma.userGroup.upsert({
    where: { userId_groupId: { userId, groupId } },
    create: {
      id: randomId(),
      userId,
      groupId,
      isStarred: options?.isStarred ?? false,
      isArchived: options?.isArchived ?? false,
    },
    update: {
      ...(options?.isStarred !== undefined
        ? { isStarred: options.isStarred }
        : {}),
      ...(options?.isArchived !== undefined
        ? { isArchived: options.isArchived }
        : {}),
    },
  })
}

export async function removeUserGroup(userId: string, groupId: string) {
  await prisma.userGroup.deleteMany({
    where: { userId, groupId },
  })
}

export type UnlinkedGroupMember = {
  userId: string
  fullName: string | null
  avatarUrl: string | null
  joinedAt: string
}

export async function listUnlinkedGroupMembers(
  groupId: string,
  actingUserId: string,
): Promise<UnlinkedGroupMember[]> {
  const access = await assertGroupAccess(actingUserId, groupId, {
    requireAdmin: true,
    forbidDirect: true,
  })
  const participantUserIds = new Set(
    access.participants
      .map((p) => p.userId)
      .filter((id): id is string => Boolean(id)),
  )
  const rows = await prisma.userGroup.findMany({
    where: { groupId },
    select: { userId: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  })
  const unlinkedRows = rows.filter(
    (row) =>
      row.userId !== access.createdByUserId &&
      !participantUserIds.has(row.userId),
  )
  if (unlinkedRows.length === 0) return []

  const profiles = await getProfilesByUserIds(unlinkedRows.map((r) => r.userId))
  return unlinkedRows.map((row) => {
    const profile = profiles.get(row.userId)
    return {
      userId: row.userId,
      fullName: profile?.fullName ?? null,
      avatarUrl: profile?.avatarUrl ?? null,
      joinedAt: row.createdAt.toISOString(),
    }
  })
}

export async function removeUnlinkedGroupMember(
  groupId: string,
  actingUserId: string,
  targetUserId: string,
): Promise<{ ok: true; removedCount: number }> {
  const access = await assertGroupAccess(actingUserId, groupId, {
    requireAdmin: true,
    forbidDirect: true,
  })
  if (access.createdByUserId && targetUserId === access.createdByUserId) {
    throw new GroupAccessError(
      'FORBIDDEN',
      'Cannot remove the group creator.',
    )
  }
  const hasParticipantSlot = access.participants.some(
    (p) => p.userId === targetUserId,
  )
  if (hasParticipantSlot) {
    throw new GroupAccessError(
      'BAD_REQUEST',
      'This member has a participant slot. Remove them from the group members list instead.',
    )
  }
  const res = await prisma.userGroup.deleteMany({
    where: { groupId, userId: targetUserId },
  })
  if (res.count === 0) {
    throw new GroupAccessError(
      'NOT_FOUND',
      'Member without a participant slot was not found in this group.',
    )
  }
  return { ok: true, removedCount: res.count }
}

export async function claimGroupParticipant(
  userId: string,
  groupId: string,
  participantId: string | null,
  email?: string | null,
) {
  const access = await assertGroupAccess(userId, groupId)
  const cleanEmail = email?.trim().toLowerCase() || null

  await prisma.$transaction(async (tx) => {
    if (participantId) {
      const target = await tx.participant.findFirst({
        where: { id: participantId, groupId },
        select: { id: true, userId: true, email: true },
      })
      if (!target) {
        throw new GroupAccessError('NOT_FOUND', 'Member not found in this group.')
      }
      if (target.userId && target.userId !== userId) {
        throw new GroupAccessError(
          'FORBIDDEN',
          'This member is already linked to another Splitsy account.',
        )
      }
      if (
        !target.userId &&
        target.email &&
        (!cleanEmail || target.email.trim().toLowerCase() !== cleanEmail)
      ) {
        throw new GroupAccessError(
          'FORBIDDEN',
          'This member slot is reserved for a different email address.',
        )
      }
    }

    await tx.participant.updateMany({
      where: { groupId, userId },
      data: { userId: null },
    })

    if (participantId) {
      await tx.participant.updateMany({
        where: {
          id: participantId,
          groupId,
          OR: [{ userId: null }, { userId }],
        },
        data: {
          userId,
          ...(cleanEmail ? { email: cleanEmail } : {}),
        },
      })
    }
  })

  if (!access.isDirect) {
    await ensureUserGroup(userId, groupId)
  }
}

export async function updateGroupSimplifyDebts(
  groupId: string,
  simplifyDebts: boolean,
  participantId?: string,
  actingUserId?: string,
) {
  if (actingUserId !== undefined) {
    const existing = await getGroup(groupId)
    if (!existing) throw new Error('Invalid group ID')
    if (!isGroupAdmin(existing, actingUserId)) {
      throw new Error('Only the group admin can change debt simplification.')
    }
  }

  const group = await prisma.group.update({
    where: { id: groupId },
    data: { simplifyDebts },
  })
  await logActivity(groupId, ActivityType.UPDATE_GROUP, { participantId })
  return stripGroupSecrets(group)
}

export async function sendGroupParticipantInvite(
  groupId: string,
  actingUserId: string,
  inviterName: string,
  inviterEmail: string | null,
  participantId: string,
  baseUrl?: string,
) {
  const group = await getGroup(groupId)
  if (!group) {
    return { sent: false, reason: 'Group not found.' }
  }
  if (!isGroupAdmin(group, actingUserId)) {
    throw new Error('Only the group admin can send member invites.')
  }

  const participant = group.participants.find((p) => p.id === participantId)
  if (!participant) {
    return { sent: false, reason: 'Member not found in this group.' }
  }
  if (!participant.email) {
    return {
      sent: false,
      reason: `${participant.name} does not have an email address. Edit the group to add their email.`,
    }
  }

  if (participant.userId) {
    await ensureUserGroup(participant.userId, groupId)
    return {
      sent: false,
      alreadyJoined: true,
      reason: `${participant.name} is already linked on Splitsy.`,
    }
  }

  const matchedProfile = await lookupProfileByEmail(participant.email)
  if (matchedProfile) {
    const alreadyInGroup = group.participants.some(
      (p) => p.userId === matchedProfile.id,
    )
    if (!alreadyInGroup) {
      await prisma.participant.update({
        where: { id: participant.id },
        data: { userId: matchedProfile.id },
      })
    }
    await ensureUserGroup(matchedProfile.id, groupId)
    return {
      sent: false,
      alreadyJoined: true,
      reason: `${participant.name} already has a Splitsy account and is now linked!`,
    }
  }

  return sendGroupInviteEmail({
    to: participant.email,
    participantName: participant.name,
    groupName: group.name,
    groupId: group.id,
    inviterName,
    inviterEmail,
    baseUrl,
  })
}

async function getExpensesForGroupsBatched(groupIds: string[]) {
  const map = new Map<
    string,
    NonNullable<Awaited<ReturnType<typeof getGroupExpenses>>>
  >()
  if (groupIds.length === 0) return map

  await createRecurringExpenses(groupIds)

  const expenses = await prisma.expense.findMany({
    select: {
      id: true,
      groupId: true,
      amount: true,
      isReimbursement: true,
      splitMode: true,
      paidBy: { select: { id: true, name: true } },
      payers: {
        select: {
          participantId: true,
          amount: true,
          participant: { select: { id: true, name: true } },
        },
      },
      paidFor: {
        select: {
          participant: { select: { id: true, name: true } },
          shares: true,
        },
      },
    },
    where: { groupId: { in: groupIds } },
  })

  for (const exp of expenses) {
    const list = map.get(exp.groupId) ?? []
    list.push(exp as unknown as NonNullable<Awaited<ReturnType<typeof getGroupExpenses>>>[number])
    map.set(exp.groupId, list)
  }
  return map
}

export async function getUserDashboardGroups(
  userId: string,
  _extraGroupIds: string[] = [],
) {
  const userGroupRows = await prisma.userGroup.findMany({
    where: { userId },
  })
  const userGroupMap = new Map(userGroupRows.map((ug) => [ug.groupId, ug]))

  // Never include caller-supplied extraGroupIds — only groups the user is
  // actually a member or creator of.
  const groups = await prisma.group.findMany({
    where: {
      isDirect: false,
      OR: [
        { userGroups: { some: { userId } } },
        { participants: { some: { userId } } },
        { createdByUserId: userId },
      ],
    },
    include: {
      participants: true,
      _count: { select: { participants: true, expenses: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  // Auto-sync any groups discovered via verified participant/creator rows into UserGroup
  const missingIds = groups
    .map((g) => g.id)
    .filter((id) => !userGroupMap.has(id))
  if (missingIds.length > 0) {
    await prisma.userGroup.createMany({
      data: missingIds.map((groupId) => ({
        id: randomId(),
        userId,
        groupId,
      })),
      skipDuplicates: true,
    })
  }

  const linkedGroupIds = groups
    .filter((g) => g.participants.some((p) => p.userId === userId))
    .map((g) => g.id)
  const balanceSnapshots =
    await getGroupBalanceSnapshotsBatched(linkedGroupIds)

  return groups.map((group) => {
    const ug = userGroupMap.get(group.id)
    const myParticipant = group.participants.find((p) => p.userId === userId)
    let myBalance: number | null = null
    if (myParticipant) {
      const balances = balanceSnapshots.get(group.id)?.balances ?? {}
      myBalance = balances[myParticipant.id]?.total ?? 0
    }
    return {
      id: group.id,
      name: group.name,
      currency: group.currency,
      currencyCode: group.currencyCode,
      groupType: group.groupType,
      simplifyDebts: group.simplifyDebts,
      createdAt: group.createdAt.toISOString(),
      deleteAt: group.deleteAt ? group.deleteAt.toISOString() : null,
      participantCount: group._count.participants,
      expenseCount: group._count.expenses,
      participants: group.participants,
      isStarred: ug?.isStarred ?? false,
      isArchived: ug?.isArchived ?? false,
      isAdmin: isGroupAdmin(group, userId),
      myParticipantId: myParticipant?.id ?? null,
      myBalance,
    }
  })
}

export async function getExpenseGroupId(
  expenseId: string,
): Promise<string | null> {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    select: { groupId: true },
  })
  return expense?.groupId ?? null
}

export async function listExpenseComments(expenseId: string) {
  return prisma.expenseComment.findMany({
    where: { expenseId },
    orderBy: { createdAt: 'asc' },
  })
}

export async function createExpenseComment(
  groupId: string,
  expenseId: string,
  input: {
    userId?: string | null
    participantId?: string | null
    authorName: string
    content: string
  },
) {
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, groupId },
    select: { id: true, title: true },
  })
  if (!expense) throw new Error('Expense not found')

  const comment = await prisma.expenseComment.create({
    data: {
      id: randomId(),
      expenseId,
      userId: input.userId ?? null,
      participantId: input.participantId ?? null,
      authorName: input.authorName,
      content: input.content,
    },
  })

  await logActivity(groupId, ActivityType.COMMENT_EXPENSE, {
    participantId: input.participantId ?? undefined,
    expenseId,
    data: expense.title,
  })

  return comment
}

export async function deleteExpenseComment(
  commentId: string,
  userId: string,
  scope?: { groupId?: string; expenseId?: string },
) {
  const comment = await prisma.expenseComment.findUnique({
    where: { id: commentId },
    include: {
      expense: {
        select: {
          groupId: true,
          group: {
            select: {
              createdByUserId: true,
              isDirect: true,
              participants: { select: { userId: true } },
            },
          },
        },
      },
    },
  })
  if (!comment) throw new Error('Comment not found')
  if (
    (scope?.expenseId && comment.expenseId !== scope.expenseId) ||
    (scope?.groupId && comment.expense?.groupId !== scope.groupId)
  ) {
    throw new Error('Comment not found')
  }
  const isAuthor = Boolean(comment.userId && comment.userId === userId)
  const isAdmin = isGroupAdmin(comment.expense?.group, userId)
  if (!isAuthor && !isAdmin) {
    throw new Error('Not authorized to delete this comment')
  }
  await prisma.expenseComment.delete({ where: { id: commentId } })
}

export type UserProfileSummary = {
  id: string
  fullName: string | null
  avatarUrl: string | null
  upiId: string | null
  phoneNumber: string | null
}

export async function getProfilesByUserIds(
  userIds: (string | null | undefined)[],
): Promise<Map<string, UserProfileSummary>> {
  const uniqueIds = Array.from(
    new Set(
      userIds.filter((id): id is string => Boolean(id && id.trim().length > 0)),
    ),
  )
  const map = new Map<string, UserProfileSummary>()
  if (uniqueIds.length === 0) return map

  try {
    const rows = await prisma.$queryRaw<
      {
        id: string
        full_name: string | null
        avatar_url: string | null
        upi_id: string | null
        phone_number: string | null
      }[]
    >`
      SELECT id::text, full_name, avatar_url, upi_id, phone_number
      FROM public.profiles
      WHERE id::text = ANY(${uniqueIds})
    `
    for (const row of rows) {
      map.set(row.id, {
        id: row.id,
        fullName: row.full_name,
        avatarUrl: row.avatar_url,
        upiId: row.upi_id,
        phoneNumber: row.phone_number,
      })
    }
  } catch {
    // Profiles table may not exist in test/isolated environments.
  }
  return map
}

export function buildParticipantProfileMap(
  participants: { id: string; userId: string | null }[],
  profileMap: Map<string, UserProfileSummary>,
): Record<
  string,
  {
    userId: string | null
    fullName: string | null
    avatarUrl: string | null
    upiId: string | null
  }
> {
  const result: Record<
    string,
    {
      userId: string | null
      fullName: string | null
      avatarUrl: string | null
      upiId: string | null
    }
  > = {}
  for (const p of participants) {
    const profile = p.userId ? profileMap.get(p.userId) : undefined
    result[p.id] = {
      userId: p.userId ?? null,
      fullName: profile?.fullName ?? null,
      avatarUrl: profile?.avatarUrl ?? null,
      upiId: profile?.upiId ?? null,
    }
  }
  return result
}

async function isEmailConfirmedForUser(
  userId: string,
  email: string,
): Promise<boolean> {
  try {
    const rows = await prisma.$queryRaw<{ confirmed: boolean }[]>`
      SELECT (email_confirmed_at IS NOT NULL) AS confirmed
      FROM auth.users
      WHERE id = ${userId}::uuid
        AND lower(email) = lower(${email})
      LIMIT 1
    `
    return Boolean(rows[0]?.confirmed)
  } catch {
    return false
  }
}

async function lookupProfileByEmail(email: string): Promise<{
  id: string
  full_name: string | null
} | null> {
  try {
    // Only auto-resolve accounts whose email is confirmed in auth.users.
    const rows = await prisma.$queryRaw<{ id: string; full_name: string | null }[]>`
      SELECT p.id::text, p.full_name
      FROM public.profiles p
      INNER JOIN auth.users au ON au.id = p.id
      WHERE lower(p.email) = lower(${email})
        AND au.email_confirmed_at IS NOT NULL
      LIMIT 1
    `
    return rows[0] ?? null
  } catch {
    return null
  }
}

async function lookupProfileById(userId: string): Promise<{
  id: string
  email: string | null
  full_name: string | null
} | null> {
  try {
    const rows = await prisma.$queryRaw<
      { id: string; email: string | null; full_name: string | null }[]
    >`
      SELECT id::text, email, full_name FROM public.profiles WHERE id::text = ${userId} LIMIT 1
    `
    return rows[0] ?? null
  } catch {
    return null
  }
}

/**
 * Ensures `targetUserId` has a reciprocal Friend record pointing back to
 * `sourceUserId` sharing the same `directGroupId`, so both friends see each
 * other and their 1-on-1 / shared balances symmetrically.
 */
async function ensureReciprocalFriend(params: {
  sourceUserId: string
  targetUserId: string
  directGroupId: string | null
  sourceFallbackName?: string | null
  sourceFallbackEmail?: string | null
}) {
  if (params.sourceUserId === params.targetUserId) return

  const sourceProfile = await lookupProfileById(params.sourceUserId)
  const sourceEmail =
    sourceProfile?.email?.trim().toLowerCase() ??
    params.sourceFallbackEmail?.trim().toLowerCase() ??
    null
  const sourceName =
    sourceProfile?.full_name?.trim() ||
    params.sourceFallbackName?.trim() ||
    sourceEmail?.split('@')[0] ||
    'Friend'

  const existing = await prisma.friend.findFirst({
    where: {
      userId: params.targetUserId,
      OR: [
        { friendUserId: params.sourceUserId },
        ...(sourceEmail
          ? [{ email: { equals: sourceEmail, mode: 'insensitive' as const } }]
          : []),
      ],
    },
  })

  if (existing) {
    if (!existing.friendUserId || (!existing.directGroupId && params.directGroupId)) {
      await prisma.friend.update({
        where: { id: existing.id },
        data: {
          friendUserId: params.sourceUserId,
          ...(!existing.directGroupId && params.directGroupId
            ? { directGroupId: params.directGroupId }
            : {}),
        },
      })
    }
    return
  }

  await prisma.friend.create({
    data: {
      id: randomId(),
      userId: params.targetUserId,
      friendUserId: params.sourceUserId,
      name: sourceName,
      email: sourceEmail,
      directGroupId: params.directGroupId,
    },
  })
}

export async function addFriend(
  userId: string,
  userFullName: string,
  userEmail: string | null,
  input: FriendFormValues,
) {
  const requestedFriendUserId = input.friendUserId?.trim() || null
  let cleanEmail = input.email?.trim().toLowerCase() || null
  let matchedProfile: {
    id: string
    email?: string | null
    full_name: string | null
  } | null = null

  if (requestedFriendUserId && requestedFriendUserId !== userId) {
    matchedProfile = await lookupProfileById(requestedFriendUserId)
    if (matchedProfile?.email && !cleanEmail) {
      cleanEmail = matchedProfile.email.trim().toLowerCase()
    }
  } else if (cleanEmail) {
    matchedProfile = await lookupProfileByEmail(cleanEmail)
  }

  const friendUserId =
    matchedProfile && matchedProfile.id !== userId ? matchedProfile.id : null

  const existing = await prisma.friend.findFirst({
    where: {
      userId,
      OR: [
        ...(friendUserId ? [{ friendUserId }] : []),
        ...(cleanEmail ? [{ email: { equals: cleanEmail, mode: 'insensitive' as const } }] : []),
      ],
    },
  })
  if (existing) {
    if (friendUserId) {
      await ensureReciprocalFriend({
        sourceUserId: userId,
        targetUserId: friendUserId,
        directGroupId: existing.directGroupId,
        sourceFallbackName: userFullName,
        sourceFallbackEmail: userEmail,
      }).catch(() => {})
    }
    return existing
  }

  // Reuse an existing directGroupId if the other user already added us first.
  let directGroupId: string | null = null
  if (friendUserId) {
    const reverseExisting = await prisma.friend.findFirst({
      where: { userId: friendUserId, friendUserId: userId },
      select: { directGroupId: true },
    })
    directGroupId = reverseExisting?.directGroupId ?? null
  }

  if (!directGroupId) {
    directGroupId = randomId()
    const myParticipantId = randomId()
    const friendParticipantId = randomId()

    await prisma.group.create({
      data: {
        id: directGroupId,
        name: `${userFullName} & ${input.name}`,
        currency: '₹',
        currencyCode: 'INR',
        groupType: 'friends',
        isDirect: true,
        simplifyDebts: true,
        createdByUserId: userId,
        participants: {
          createMany: {
            data: [
              {
                id: myParticipantId,
                name: userFullName,
                userId,
                email: userEmail?.trim().toLowerCase() ?? null,
              },
              {
                id: friendParticipantId,
                name: input.name,
                userId: friendUserId,
                email: cleanEmail,
              },
            ],
          },
        },
      },
    })
  }

  const created = await prisma.friend.create({
    data: {
      id: randomId(),
      userId,
      friendUserId,
      name: input.name,
      email: cleanEmail,
      directGroupId,
    },
  })

  if (friendUserId) {
    await ensureReciprocalFriend({
      sourceUserId: userId,
      targetUserId: friendUserId,
      directGroupId,
      sourceFallbackName: userFullName,
      sourceFallbackEmail: userEmail,
    }).catch(() => {})
  }

  return created
}

function findMatchingFriendParticipant<
  T extends { id: string; userId: string | null; email: string | null; name: string },
>(
  participants: T[],
  myParticipantId: string,
  friend: { friendUserId: string | null; email: string | null; name: string },
): T | undefined {
  return participants.find(
    (p) =>
      p.id !== myParticipantId &&
      ((friend.friendUserId && p.userId === friend.friendUserId) ||
        (friend.email &&
          p.email &&
          p.email.toLowerCase() === friend.email.toLowerCase()) ||
        p.name.toLowerCase() === friend.name.toLowerCase()),
  )
}

function getBilateralFromPairwise(
  pairwise: ReturnType<typeof getPairwiseReimbursements>,
  myParticipantId: string,
  friendParticipantId: string,
): number {
  let bilateral = 0
  for (const edge of pairwise) {
    if (edge.from === friendParticipantId && edge.to === myParticipantId) {
      bilateral += edge.amount
    } else if (
      edge.from === myParticipantId &&
      edge.to === friendParticipantId
    ) {
      bilateral -= edge.amount
    }
  }
  return bilateral
}

export async function listFriends(userId: string) {
  const [incomingLinks, initialFriends, sharedGroups] = await Promise.all([
    prisma.friend.findMany({
      where: { friendUserId: userId },
      select: { userId: true, directGroupId: true },
    }),
    prisma.friend.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
    }),
    prisma.group.findMany({
      where: {
        isDirect: false,
        participants: { some: { userId } },
      },
      include: { participants: true },
    }),
  ])

  let friends = initialFriends
  const existingFriendUserIds = new Set(
    friends.map((f) => f.friendUserId).filter((id): id is string => Boolean(id)),
  )
  const missingIncoming = incomingLinks.filter(
    (inc) => inc.userId !== userId && !existingFriendUserIds.has(inc.userId),
  )
  if (missingIncoming.length > 0) {
    await Promise.allSettled(
      missingIncoming.map((inc) =>
        ensureReciprocalFriend({
          sourceUserId: inc.userId,
          targetUserId: userId,
          directGroupId: inc.directGroupId,
        }),
      ),
    )
    friends = await prisma.friend.findMany({
      where: { userId },
      orderBy: { name: 'asc' },
    })
  }

  const directGroupIds = friends
    .map((f) => f.directGroupId)
    .filter((id): id is string => Boolean(id))

  const [directGroups, balanceSnapshots, friendProfiles] = await Promise.all([
    directGroupIds.length > 0
      ? prisma.group.findMany({
          where: { id: { in: directGroupIds } },
          include: { participants: true },
        })
      : Promise.resolve([]),
    getGroupBalanceSnapshotsBatched([
      ...directGroupIds,
      ...sharedGroups.map((g) => g.id),
    ]),
    getProfilesByUserIds(friends.map((f) => f.friendUserId)),
  ])

  const directGroupMap = new Map(directGroups.map((g) => [g.id, g]))

  const sharedGroupPairs = new Map<
    string,
    {
      group: (typeof sharedGroups)[number]
      myParticipantId: string
      pairwise: ReturnType<typeof getPairwiseReimbursements>
    }
  >()

  for (const group of sharedGroups) {
    const me = group.participants.find((p) => p.userId === userId)
    if (!me) continue
    sharedGroupPairs.set(group.id, {
      group,
      myParticipantId: me.id,
      pairwise: balanceSnapshots.get(group.id)?.pairwise ?? [],
    })
  }

  return friends.map((friend) => {
    const currencyBuckets = new Map<
      string,
      { currency: string; currencyCode: string | null; amount: number }
    >()
    const directBuckets = new Map<
      string,
      { currency: string; currencyCode: string | null; amount: number }
    >()

    const addBucket = (
      target: Map<
        string,
        { currency: string; currencyCode: string | null; amount: number }
      >,
      currency: string,
      currencyCode: string | null,
      amount: number,
    ) => {
      if (amount === 0) return
      const key = currencyCode || `custom:${currency}`
      const existing = target.get(key)
      if (existing) {
        existing.amount += amount
      } else {
        target.set(key, { currency, currencyCode, amount })
      }
    }

    if (friend.directGroupId) {
      const directGroup = directGroupMap.get(friend.directGroupId)
      if (directGroup) {
        const me = directGroup.participants.find((p) => p.userId === userId)
        if (me) {
          const balances = balanceSnapshots.get(directGroup.id)?.balances ?? {}
          const net = balances[me.id]?.total ?? 0
          addBucket(
            directBuckets,
            directGroup.currency,
            directGroup.currencyCode,
            net,
          )
          addBucket(
            currencyBuckets,
            directGroup.currency,
            directGroup.currencyCode,
            net,
          )
        }
      }
    }

    // Check shared groups where friend appears by friendUserId, email, or exact name
    for (const {
      group,
      myParticipantId,
      pairwise,
    } of sharedGroupPairs.values()) {
      const friendParticipant = findMatchingFriendParticipant(
        group.participants,
        myParticipantId,
        friend,
      )
      if (friendParticipant) {
        const bilateral = getBilateralFromPairwise(
          pairwise,
          myParticipantId,
          friendParticipant.id,
        )
        addBucket(currencyBuckets, group.currency, group.currencyCode, bilateral)
      }
    }

    const profile = friend.friendUserId
      ? friendProfiles.get(friend.friendUserId)
      : undefined

    return {
      ...friend,
      avatarUrl: profile?.avatarUrl ?? null,
      upiId: profile?.upiId ?? null,
      directBalances: [...directBuckets.values()],
      balances: [...currencyBuckets.values()],
    }
  })
}

export async function getFriendDetails(userId: string, friendId: string) {
  const friend = await prisma.friend.findFirst({
    where: { id: friendId, userId },
  })
  if (!friend) return null

  const [directGroup, directExpenses, directSnapshot, sharedGroups] = await Promise.all([
    friend.directGroupId ? getGroup(friend.directGroupId) : Promise.resolve(null),
    friend.directGroupId
      ? getGroupExpenses(friend.directGroupId, { length: 100, sort: 'date_desc' })
      : Promise.resolve([]),
    friend.directGroupId
      ? getGroupBalanceSnapshotsBatched([friend.directGroupId])
      : Promise.resolve(new Map<string, GroupBalanceSnapshot>()),
    prisma.group.findMany({
      where: {
        isDirect: false,
        participants: { some: { userId } },
      },
      include: { participants: true },
      orderBy: { createdAt: 'desc' },
    }),
  ])

  const currencyBuckets = new Map<
    string,
    { currency: string; currencyCode: string | null; amount: number }
  >()
  const addBucket = (
    currency: string,
    currencyCode: string | null,
    amount: number,
  ) => {
    if (amount === 0) return
    const key = currencyCode || `custom:${currency}`
    const existing = currencyBuckets.get(key)
    if (existing) {
      existing.amount += amount
    } else {
      currencyBuckets.set(key, { currency, currencyCode, amount })
    }
  }

  let directBalance = 0
  if (directGroup) {
    const me = directGroup.participants.find((p) => p.userId === userId)
    if (me) {
      const balances = directSnapshot.get(directGroup.id)?.balances ?? {}
      directBalance = balances[me.id]?.total ?? 0
      addBucket(directGroup.currency, directGroup.currencyCode, directBalance)
    }
  }

  const matchingSharedGroups: {
    group: (typeof sharedGroups)[number]
    myParticipantId: string
    friendParticipantId: string
  }[] = []

  for (const group of sharedGroups) {
    const me = group.participants.find((p) => p.userId === userId)
    if (!me) continue
    const friendParticipant = findMatchingFriendParticipant(
      group.participants,
      me.id,
      friend,
    )
    if (friendParticipant) {
      matchingSharedGroups.push({
        group,
        myParticipantId: me.id,
        friendParticipantId: friendParticipant.id,
      })
    }
  }

  const sharedSnapshots = await getGroupBalanceSnapshotsBatched(
    matchingSharedGroups.map((m) => m.group.id),
  )
  // Also fetch recent metadata (title, expenseDate, category) for shared expenses involving both
  const sharedGroupSummaries = await Promise.all(
    matchingSharedGroups.map(
      async ({ group, myParticipantId, friendParticipantId }) => {
        const pairwise = sharedSnapshots.get(group.id)?.pairwise ?? []
        const netBalance = getBilateralFromPairwise(
          pairwise,
          myParticipantId,
          friendParticipantId,
        )
        addBucket(group.currency, group.currencyCode, netBalance)

        const fullExpenses = await getGroupExpenses(group.id, {
          length: 50,
          sort: 'date_desc',
        })
        const relevantExpenses = fullExpenses
          .map((exp) => {
            const singlePairwise = getPairwiseReimbursements([exp])
            const delta = getBilateralFromPairwise(
              singlePairwise,
              myParticipantId,
              friendParticipantId,
            )
            if (delta === 0) return null
            return {
              id: exp.id,
              groupId: group.id,
              groupName: group.name,
              currency: group.currency,
              currencyCode: group.currencyCode,
              title: exp.title,
              amount: exp.amount,
              expenseDate: exp.expenseDate,
              isReimbursement: exp.isReimbursement,
              paidByName: exp.paidBy.name,
              bilateralAmount: delta,
            }
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)

        return {
          groupId: group.id,
          groupName: group.name,
          groupType: group.groupType,
          currency: group.currency,
          currencyCode: group.currencyCode,
          netBalance,
          myParticipantId,
          friendParticipantId,
          expenses: relevantExpenses,
        }
      },
    ),
  )

  const profileUserIds = [
    friend.friendUserId,
    ...(directGroup?.participants.map((p) => p.userId) ?? []),
  ]
  const profileMap = await getProfilesByUserIds(profileUserIds)
  const friendProfile = friend.friendUserId
    ? profileMap.get(friend.friendUserId)
    : undefined
  const participantProfiles = directGroup
    ? buildParticipantProfileMap(directGroup.participants, profileMap)
    : {}

  return {
    friend: {
      ...friend,
      avatarUrl: friendProfile?.avatarUrl ?? null,
      upiId: friendProfile?.upiId ?? null,
    },
    directGroup,
    directExpenses,
    directBalance,
    totalBalances: [...currencyBuckets.values()],
    sharedGroups: sharedGroupSummaries,
    participantProfiles,
  }
}

export type ContactMatchInput = {
  id: string
  name: string
  phones: string[]
  emails: string[]
}

export type MatchedContactResult = {
  contactId: string
  splitsyUserId: string
  splitsyName: string | null
  email: string | null
  phoneNumber: string | null
  avatarUrl: string | null
  upiId: string | null
  alreadyFriend: boolean
  friendId: string | null
}

/**
 * Matches device contacts (phone numbers and emails) against registered
 * Splitsy profiles and indicates whether each matched person is already in the
 * caller's Friends list.
 */
export async function matchContactsOnSplitsy(
  userId: string,
  contacts: ContactMatchInput[],
): Promise<MatchedContactResult[]> {
  if (contacts.length === 0) return []

  const normalizedEntries = contacts.map((contact) => {
    const phones = Array.from(
      new Set(
        contact.phones
          .map((p) => normalizePhoneNumber(p))
          .filter((p): p is string => Boolean(p)),
      ),
    )
    const emails = Array.from(
      new Set(
        contact.emails
          .map((e) => e.trim().toLowerCase())
          .filter((e) => e.includes('@')),
      ),
    )
    return { id: contact.id, phones, emails }
  })

  const allPhones = Array.from(
    new Set(normalizedEntries.flatMap((entry) => entry.phones)),
  )
  const allEmails = Array.from(
    new Set(normalizedEntries.flatMap((entry) => entry.emails)),
  )

  if (allPhones.length === 0 && allEmails.length === 0) {
    return []
  }

  type MatchedProfileRow = {
    id: string
    email: string | null
    full_name: string | null
    avatar_url: string | null
    upi_id: string | null
    phone_number: string | null
  }

  const [profiles, existingFriends] = await Promise.all([
    prisma.$queryRaw<MatchedProfileRow[]>`
      SELECT id::text, email, full_name, avatar_url, upi_id, phone_number
      FROM public.profiles
      WHERE id::text <> ${userId}
        AND (
          (${allPhones.length > 0} AND phone_number = ANY(${allPhones}))
          OR (${allEmails.length > 0} AND lower(email) = ANY(${allEmails}))
        )
    `,
    prisma.friend.findMany({
      where: { userId },
      select: { id: true, friendUserId: true, email: true },
    }),
  ])

  const byPhone = new Map<string, MatchedProfileRow>()
  const byEmail = new Map<string, MatchedProfileRow>()
  for (const row of profiles) {
    if (row.phone_number) {
      byPhone.set(row.phone_number, row)
    }
    if (row.email) {
      byEmail.set(row.email.trim().toLowerCase(), row)
    }
  }

  const friendByUserId = new Map<string, string>()
  const friendByEmail = new Map<string, string>()
  for (const friend of existingFriends) {
    if (friend.friendUserId) {
      friendByUserId.set(friend.friendUserId, friend.id)
    }
    if (friend.email) {
      friendByEmail.set(friend.email.trim().toLowerCase(), friend.id)
    }
  }

  const matches: MatchedContactResult[] = []
  for (const entry of normalizedEntries) {
    let matched: MatchedProfileRow | undefined
    let matchedByEmail = false

    for (const phone of entry.phones) {
      const hit = byPhone.get(phone)
      if (hit) {
        matched = hit
        break
      }
    }

    if (!matched) {
      for (const email of entry.emails) {
        const hit = byEmail.get(email)
        if (hit) {
          matched = hit
          matchedByEmail = true
          break
        }
      }
    }

    if (!matched) continue

    const matchedEmailLower = matched.email?.trim().toLowerCase() ?? null
    const existingFriendId =
      friendByUserId.get(matched.id) ??
      (matchedEmailLower ? friendByEmail.get(matchedEmailLower) : undefined) ??
      null

    matches.push({
      contactId: entry.id,
      splitsyUserId: matched.id,
      splitsyName: matched.full_name,
      email:
        matchedByEmail || existingFriendId ? matched.email : null,
      phoneNumber: matched.phone_number,
      avatarUrl: matched.avatar_url,
      upiId: matched.upi_id,
      alreadyFriend: Boolean(existingFriendId),
      friendId: existingFriendId,
    })
  }

  return matches
}

export async function removeFriend(userId: string, friendId: string) {
  await prisma.friend.deleteMany({
    where: { id: friendId, userId },
  })
}

export async function sendFriendInvite(
  userId: string,
  inviterName: string,
  inviterEmail: string | null,
  friendId: string,
  baseUrl?: string,
) {
  const friend = await prisma.friend.findFirst({
    where: { id: friendId, userId },
  })
  if (!friend) {
    return { sent: false, reason: 'Friend not found.' }
  }
  if (!friend.email) {
    return { sent: false, reason: 'This friend does not have an email address.' }
  }

  // Check if they already created an account since being added
  if (!friend.friendUserId) {
    const matchedProfile = await lookupProfileByEmail(friend.email)
    if (matchedProfile && matchedProfile.id !== userId) {
      await linkUserInvitesByEmail(matchedProfile.id, friend.email)
      return {
        sent: false,
        alreadyJoined: true,
        reason: `${friend.name} already has a Splitsy account and is now linked!`,
      }
    }
  } else {
    return {
      sent: false,
      alreadyJoined: true,
      reason: `${friend.name} is already on Splitsy.`,
    }
  }

  return sendFriendInviteEmail({
    to: friend.email,
    friendName: friend.name,
    inviterName,
    inviterEmail,
    baseUrl,
  })
}

export async function linkUserInvitesByEmail(userId: string, email: string) {
  const cleanEmail = email.trim()
  if (!cleanEmail) {
    return { linkedFriends: 0, linkedParticipants: 0 }
  }

  // Never auto-link friends, participants, or groups for an unconfirmed email.
  const isConfirmed = await isEmailConfirmedForUser(userId, cleanEmail)
  if (!isConfirmed) {
    return { linkedFriends: 0, linkedParticipants: 0 }
  }

  const matchedFriends = await prisma.friend.findMany({
    where: {
      friendUserId: null,
      userId: { not: userId },
      email: { equals: cleanEmail, mode: 'insensitive' },
    },
    select: { id: true, userId: true, directGroupId: true },
  })

  if (matchedFriends.length > 0) {
    await prisma.friend.updateMany({
      where: {
        id: { in: matchedFriends.map((f) => f.id) },
      },
      data: { friendUserId: userId },
    })
  }

  const allIncomingFriends = await prisma.friend.findMany({
    where: { friendUserId: userId, userId: { not: userId } },
    select: { userId: true, directGroupId: true },
  })
  await Promise.allSettled(
    allIncomingFriends.map((f) =>
      ensureReciprocalFriend({
        sourceUserId: f.userId,
        targetUserId: userId,
        directGroupId: f.directGroupId,
      }),
    ),
  )

  const unlinkedParticipants = await prisma.participant.findMany({
    where: {
      userId: null,
      email: { equals: cleanEmail, mode: 'insensitive' },
    },
    select: { id: true, groupId: true },
  })

  let linkedParticipants = 0
  if (unlinkedParticipants.length > 0) {
    const groupIds = Array.from(
      new Set(unlinkedParticipants.map((p) => p.groupId)),
    )
    const existingMembership = await prisma.participant.findMany({
      where: {
        userId,
        groupId: { in: groupIds },
      },
      select: { groupId: true },
    })
    const alreadyInGroup = new Set(existingMembership.map((p) => p.groupId))
    const toLink = unlinkedParticipants.filter((p) => {
      if (alreadyInGroup.has(p.groupId)) return false
      alreadyInGroup.add(p.groupId)
      return true
    })

    if (toLink.length > 0) {
      await prisma.participant.updateMany({
        where: { id: { in: toLink.map((p) => p.id) }, userId: null },
        data: { userId },
      })
      await prisma.userGroup.createMany({
        data: toLink.map((p) => ({
          id: randomId(),
          userId,
          groupId: p.groupId,
        })),
        skipDuplicates: true,
      })
      linkedParticipants = toLink.length
    }
  }

  const directGroupIdsToEnsure = matchedFriends
    .map((f) => f.directGroupId)
    .filter((gid): gid is string => Boolean(gid))
  if (directGroupIdsToEnsure.length > 0) {
    await prisma.userGroup.createMany({
      data: directGroupIdsToEnsure.map((groupId) => ({
        id: randomId(),
        userId,
        groupId,
      })),
      skipDuplicates: true,
    })
  }

  return {
    linkedFriends: matchedFriends.length,
    linkedParticipants,
  }
}

export async function getAllUserActivities(
  userId: string,
  options?: { offset?: number; length?: number },
) {
  const groups = await prisma.group.findMany({
    where: {
      OR: [
        { userGroups: { some: { userId } } },
        { participants: { some: { userId } } },
        { createdByUserId: userId },
      ],
    },
    select: {
      id: true,
      name: true,
      isDirect: true,
      participants: { select: { id: true, name: true } },
    },
  })

  if (groups.length === 0) return []
  const groupIds = groups.map((g) => g.id)
  const groupMap = new Map(groups.map((g) => [g.id, g]))

  const activities = await prisma.activity.findMany({
    where: { groupId: { in: groupIds } },
    orderBy: [{ time: 'desc' }],
    skip: options?.offset,
    take: options?.length,
  })

  return activities.map((activity) => {
    const group = groupMap.get(activity.groupId)
    const participant = group?.participants.find(
      (p) => p.id === activity.participantId,
    )
    return {
      ...activity,
      groupName: group?.name ?? 'Group',
      isDirect: group?.isDirect ?? false,
      participantName: participant?.name ?? null,
    }
  })
}
