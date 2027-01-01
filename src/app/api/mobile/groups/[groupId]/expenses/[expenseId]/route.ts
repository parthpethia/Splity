import { deleteExpense, getExpense, updateExpense } from '@/lib/api'
import {
  assertGroupAccess,
  resolveVerifiedActorParticipantId,
} from '@/lib/authz'
import {
  mobileErrorResponse,
  requireMobileGroupAccess,
  requireMobileUser,
} from '@/lib/mobile-api'
import { expenseFormSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const updateExpenseBodySchema = z.object({
  participantId: z.string().optional(),
  expenseFormValues: expenseFormSchema,
})

export async function GET(
  _request: Request,
  context: { params: Promise<{ groupId: string; expenseId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId, expenseId } = await context.params
    const denied = await requireMobileGroupAccess(auth.user.id, groupId)
    if (denied) return denied

    const expense = await getExpense(groupId, expenseId)
    if (!expense) {
      return NextResponse.json({ error: 'Expense not found.' }, { status: 404 })
    }
    return NextResponse.json({ expense })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Expense GET')
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ groupId: string; expenseId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId, expenseId } = await context.params
    const access = await assertGroupAccess(auth.user.id, groupId)

    const body = await request.json()
    const parsed = updateExpenseBodySchema.parse(body)
    const actorId = resolveVerifiedActorParticipantId(
      access,
      parsed.participantId,
    )
    const expense = await updateExpense(
      groupId,
      expenseId,
      parsed.expenseFormValues,
      actorId,
      auth.user.id,
    )
    return NextResponse.json({ expenseId: expense.id })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Expense PATCH')
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ groupId: string; expenseId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId, expenseId } = await context.params
    const access = await assertGroupAccess(auth.user.id, groupId)

    const url = new URL(request.url)
    const actorId = resolveVerifiedActorParticipantId(
      access,
      url.searchParams.get('participantId'),
    )
    await deleteExpense(groupId, expenseId, actorId, auth.user.id)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Expense DELETE')
  }
}
