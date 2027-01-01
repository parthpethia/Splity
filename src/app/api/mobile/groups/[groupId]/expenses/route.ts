import {
  createExpense,
  getGroupExpenseCount,
  getGroupExpenses,
} from '@/lib/api'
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

export async function GET(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const denied = await requireMobileGroupAccess(auth.user.id, groupId)
    if (denied) return denied

    const url = new URL(request.url)
    const rawLimit = Number(url.searchParams.get('limit'))
    const rawOffset = Number(url.searchParams.get('offset'))
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.floor(rawLimit), 1), 100)
      : 40
    const offset =
      Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0

    const [expenses, totalExpenseCount] = await Promise.all([
      getGroupExpenses(groupId, { offset, length: limit }),
      getGroupExpenseCount(groupId),
    ])

    return NextResponse.json(
      {
        expenses,
        totalExpenseCount,
        hasMore: offset + expenses.length < totalExpenseCount,
        nextOffset: offset + expenses.length,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Expense List GET')
  }
}

const createExpenseBodySchema = z.object({
  participantId: z.string().optional(),
  expenseId: z
    .string()
    .regex(/^[A-Za-z0-9_-]{21}$/)
    .optional(),
  expenseFormValues: expenseFormSchema,
})

export async function POST(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const access = await assertGroupAccess(auth.user.id, groupId)

    const body = await request.json()
    const parsed = createExpenseBodySchema.parse(body)
    const actorId = resolveVerifiedActorParticipantId(
      access,
      parsed.participantId,
    )
    const expense = await createExpense(
      parsed.expenseFormValues,
      groupId,
      actorId,
      parsed.expenseId,
      auth.user.id,
    )
    return NextResponse.json({ expenseId: expense.id }, { status: 201 })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Expense POST')
  }
}
