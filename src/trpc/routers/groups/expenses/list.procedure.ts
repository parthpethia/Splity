import { getGroupExpenses } from '@/lib/api'
import { assertGroupAccess, toTRPCError } from '@/lib/authz'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const listGroupExpensesProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      cursor: z.number().int().min(0).optional(),
      limit: z.number().int().min(1).max(100).optional(),
      filter: z.string().max(200).optional(),
      categoryId: z.number().int().optional(),
      participantId: z.string().max(64).optional(),
      type: z.enum(['all', 'expenses', 'reimbursements', 'recurring']).optional(),
      sort: z
        .enum(['date_desc', 'date_asc', 'amount_desc', 'amount_asc'])
        .optional(),
    }),
  )
  .query(
    async ({
      ctx,
      input: {
        groupId,
        cursor = 0,
        limit = 10,
        filter,
        categoryId,
        participantId,
        type,
        sort,
      },
    }) => {
      try {
        await assertGroupAccess(ctx.user.id, groupId)
      } catch (err) {
        toTRPCError(err)
      }
      const expenses = await getGroupExpenses(groupId, {
        offset: cursor,
        length: limit + 1,
        filter,
        categoryId,
        participantId,
        type,
        sort,
      })
    return {
      expenses: expenses.slice(0, limit).map((expense) => ({
        ...expense,
        createdAt: new Date(expense.createdAt),
        expenseDate: new Date(expense.expenseDate),
      })),
      hasMore: !!expenses[limit],
      nextCursor: cursor + limit,
    }
  })
