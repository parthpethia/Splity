import {
  buildParticipantProfileMap,
  claimGroupParticipant,
  ensureUserGroup,
  getActivities,
  getCategories,
  getGroup,
  getGroupBalanceSnapshotsBatched,
  getGroupExpenseCount,
  getGroupExpenses,
  getGroupStatsExpenses,
  getProfilesByUserIds,
  removeUserGroup,
  updateGroup,
  updateGroupSimplifyDebts,
} from '@/lib/api'
import { getSuggestedReimbursements } from '@/lib/balances'
import { getGroupAdminUserId, isGroupAdmin } from '@/lib/group-admin'
import { deleteGroupImmediately } from '@/lib/group-deletion'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { groupFormSchema } from '@/lib/schemas'
import {
  getSpendingByCategory,
  getSpendingByParticipant,
  getSpendingSummary,
  getTotalActiveUserPaidFor,
  getTotalActiveUserShare,
  getTotalGroupSpending,
} from '@/lib/totals'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const patchSchema = z.object({
  isStarred: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  simplifyDebts: z.boolean().optional(),
  claimParticipantId: z.string().nullable().optional(),
  participantId: z.string().optional(),
  groupFormValues: groupFormSchema.optional(),
})

export async function GET(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const url = new URL(request.url)
    const rawLimit = Number(url.searchParams.get('limit'))
    const rawOffset = Number(url.searchParams.get('offset'))
    const hasExplicitLimit =
      url.searchParams.has('limit') && Number.isFinite(rawLimit)
    const limit = hasExplicitLimit
      ? Math.min(Math.max(Math.floor(rawLimit), 1), 200)
      : 60
    const offset =
      Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0

    const group = await getGroup(groupId)
    if (!group) {
      return NextResponse.json({ error: 'Group not found.' }, { status: 404 })
    }
    if (
      group.isDirect &&
      !group.participants.some((p) => p.userId === auth.user.id)
    ) {
      return NextResponse.json(
        { error: 'Not authorized to access this private group.' },
        { status: 403 },
      )
    }

    const [
      expenses,
      totalExpenseCount,
      snapshots,
      activities,
      categories,
      profileMap,
    ] = await Promise.all([
      getGroupExpenses(groupId, { offset, length: limit }),
      getGroupExpenseCount(groupId),
      getGroupBalanceSnapshotsBatched([groupId]),
      getActivities(groupId, { offset: 0, length: 40 }),
      getCategories(),
      getProfilesByUserIds(group.participants.map((p) => p.userId)),
      !group.isDirect
        ? ensureUserGroup(auth.user.id, groupId).catch(() => null)
        : Promise.resolve(null),
    ])
    const participantProfiles = buildParticipantProfileMap(
      group.participants,
      profileMap,
    )

    const snapshot = snapshots.get(groupId)
    const balances = snapshot?.balances ?? {}
    const simplifiedReimbursements = getSuggestedReimbursements(balances)
    const pairwiseReimbursements = snapshot?.pairwise ?? []
    const reimbursements = group.simplifyDebts
      ? simplifiedReimbursements
      : pairwiseReimbursements

    const myParticipant = group.participants.find(
      (p) => p.userId === auth.user.id,
    )
    const myParticipantId = myParticipant?.id ?? null

    // Reuse already-fetched expenses when the group fits in one page; otherwise
    // fetch lean stat rows (omitting notes, items JSON, and _count subqueries).
    const statsExpenses = (
      offset === 0 && expenses.length >= totalExpenseCount
        ? expenses
        : await getGroupStatsExpenses(groupId)
    ) as typeof expenses

    const stats = {
      totalGroupSpending: getTotalGroupSpending(statsExpenses),
      myPaid: myParticipantId
        ? getTotalActiveUserPaidFor(myParticipantId, statsExpenses)
        : 0,
      myShare: myParticipantId
        ? getTotalActiveUserShare(myParticipantId, statsExpenses)
        : 0,
      summary: getSpendingSummary(statsExpenses),
      byCategory: getSpendingByCategory(statsExpenses),
      byParticipant: getSpendingByParticipant(group.participants, statsExpenses),
    }

    const hasMore = offset + expenses.length < totalExpenseCount

    return NextResponse.json(
      {
        group,
        participantProfiles,
        isAdmin: isGroupAdmin(group, auth.user.id),
        adminUserId: getGroupAdminUserId(group),
        myParticipantId,
        expenses,
        totalExpenseCount,
        hasMore,
        nextOffset: offset + expenses.length,
        balances,
        reimbursements,
        simplifiedReimbursements,
        pairwiseReimbursements,
        activities,
        categories,
        stats,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Group Detail GET')
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const existingGroup = await getGroup(groupId)
    if (!existingGroup) {
      return NextResponse.json({ error: 'Group not found.' }, { status: 404 })
    }
    if (
      existingGroup.isDirect &&
      !existingGroup.participants.some((p) => p.userId === auth.user.id)
    ) {
      return NextResponse.json(
        { error: 'Not authorized to modify this private group.' },
        { status: 403 },
      )
    }
    const body = await request.json()
    const parsed = patchSchema.parse(body)

    if (
      parsed.isStarred !== undefined ||
      parsed.isArchived !== undefined
    ) {
      await ensureUserGroup(auth.user.id, groupId, {
        isStarred: parsed.isStarred,
        isArchived: parsed.isArchived,
      })
    }

    if (parsed.simplifyDebts !== undefined) {
      await updateGroupSimplifyDebts(
        groupId,
        parsed.simplifyDebts,
        parsed.participantId,
        auth.user.id,
      )
    }

    if (parsed.claimParticipantId !== undefined) {
      await claimGroupParticipant(
        auth.user.id,
        groupId,
        parsed.claimParticipantId,
        auth.user.email,
      )
    }

    if (parsed.groupFormValues) {
      const baseUrl = await resolveRequestBaseUrl(request)
      await updateGroup(groupId, parsed.groupFormValues, parsed.participantId, {
        userId: auth.user.id,
        email: auth.user.email,
        fullName: auth.user.fullName,
        baseUrl,
      })
    }

    const updated = await getGroup(groupId)
    return NextResponse.json({ group: updated })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Group Detail PATCH')
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const url = new URL(request.url)
    const mode = url.searchParams.get('mode')

    if (mode === 'delete') {
      const existingGroup = await getGroup(groupId)
      if (!existingGroup) {
        return NextResponse.json({ error: 'Group not found.' }, { status: 404 })
      }
      if (existingGroup.isDirect) {
        return NextResponse.json(
          { error: 'Direct 1-on-1 groups cannot be deleted.' },
          { status: 403 },
        )
      }
      if (!isGroupAdmin(existingGroup, auth.user.id)) {
        return NextResponse.json(
          { error: 'Only the group admin can delete this group.' },
          { status: 403 },
        )
      }
      await deleteGroupImmediately(groupId)
      return NextResponse.json({ ok: true, deleted: true })
    }

    await removeUserGroup(auth.user.id, groupId)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Group Detail DELETE')
  }
}
