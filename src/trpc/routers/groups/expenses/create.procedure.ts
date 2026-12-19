import { createExpense } from '@/lib/api'
import { expenseFormSchema } from '@/lib/schemas'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const createGroupExpenseProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      expenseFormValues: expenseFormSchema,
      participantId: z.string().optional(),
      // Minted by the form with `randomId()` (a 21-character nanoid) so the
      // split it previews is the one the saved expense gets. Optional so
      // other callers keep getting a server-minted id.
      expenseId: z
        .string()
        .regex(/^[A-Za-z0-9_-]{21}$/)
        .optional(),
    }),
  )
  .mutation(
    async ({
      ctx,
      input: { groupId, expenseFormValues, participantId, expenseId },
    }) => {
      const expense = await createExpense(
        expenseFormValues,
        groupId,
        participantId,
        expenseId,
        ctx.user.id,
      )
      return { expenseId: expense.id }
    },
  )
