import {
  buildParticipantProfileMap,
  claimGroupParticipant,
  ensureUserGroup,
  getActivities,
  getCategories,
  getGroup,
  getGroupExpenses,
  getProfilesByUserIds,
  removeUserGroup,
  updateGroup,
  updateGroupSimplifyDebts,
} from '@/lib/api'
import {
  getBalances,
  getPairwiseReimbursements,
  getSuggestedReimbursements,
} from '@/lib/balances'
import { getGroupAdminUserId, isGroupAdmin } from '@/lib/group-admin'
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
  _request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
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

    await ensureUserGroup(auth.user.id, groupId).catch(() => {})

    const [expenses, activities, categories, profileMap] = await Promise.all([
      getGroupExpenses(groupId),
      getActivities(groupId, { offset: 0, length: 40 }),
      getCategories(),
      getProfilesByUserIds(group.participants.map((p) => p.userId)),
    ])
    const participantProfiles = buildParticipantProfileMap(
      group.participants,
      profileMap,
    )

    const balances = getBalances(expenses)
    const simplifiedReimbursements = getSuggestedReimbursements(balances)
    const pairwiseReimbursements = getPairwiseReimbursements(expenses)
    const reimbursements = group.simplifyDebts
      ? simplifiedReimbursements
      : pairwiseReimbursements

    const myParticipant = group.participants.find(
      (p) => p.userId === auth.user.id,
    )
    const myParticipantId = myParticipant?.id ?? null

    const stats = {
      totalGroupSpending: getTotalGroupSpending(expenses),
      myPaid: myParticipantId
        ? getTotalActiveUserPaidFor(myParticipantId, expenses)
        : 0,
      myShare: myParticipantId
        ? getTotalActiveUserShare(myParticipantId, expenses)
        : 0,
      summary: getSpendingSummary(expenses),
      byCategory: getSpendingByCategory(expenses),
      byParticipant: getSpendingByParticipant(group.participants, expenses),
    }

    return NextResponse.json({
      group,
      participantProfiles,
      isAdmin: isGroupAdmin(group, auth.user.id),
      adminUserId: getGroupAdminUserId(group),
      myParticipantId,
      expenses,
      balances,
      reimbursements,
      simplifiedReimbursements,
      pairwiseReimbursements,
      activities,
      categories,
      stats,
    })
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
  _request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    await removeUserGroup(auth.user.id, groupId)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Group Detail DELETE')
  }
}
