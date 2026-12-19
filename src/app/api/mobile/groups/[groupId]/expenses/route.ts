import { createExpense } from '@/lib/api'
import {
  mobileErrorResponse,
  requireMobileGroupAccess,
  requireMobileUser,
} from '@/lib/mobile-api'
import { expenseFormSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'
import { z } from 'zod'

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
    const denied = await requireMobileGroupAccess(auth.user.id, groupId)
    if (denied) return denied

    const body = await request.json()
    const parsed = createExpenseBodySchema.parse(body)
    const expense = await createExpense(
      parsed.expenseFormValues,
      groupId,
      parsed.participantId,
      parsed.expenseId,
      auth.user.id,
    )
    return NextResponse.json({ expenseId: expense.id }, { status: 201 })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Expense POST')
  }
}
