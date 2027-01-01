import { getExpense } from '@/lib/api'
import { assertGroupAccess, toTRPCError } from '@/lib/authz'
import { protectedProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

export const getGroupExpenseProcedure = protectedProcedure
  .input(z.object({ groupId: z.string().min(1), expenseId: z.string().min(1) }))
  .query(async ({ ctx, input: { groupId, expenseId } }) => {
    try {
      await assertGroupAccess(ctx.user.id, groupId)
    } catch (err) {
      toTRPCError(err)
    }
    const expense = await getExpense(groupId, expenseId)
    if (!expense) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Expense not found',
      })
    }
    return { expense }
  })
