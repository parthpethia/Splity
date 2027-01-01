import { updateExpense } from '@/lib/api'
import {
  assertGroupAccess,
  resolveVerifiedActorParticipantId,
  toTRPCError,
} from '@/lib/authz'
import { expenseFormSchema } from '@/lib/schemas'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const updateGroupExpenseProcedure = protectedProcedure
  .input(
    z.object({
      expenseId: z.string().min(1),
      groupId: z.string().min(1),
      expenseFormValues: expenseFormSchema,
      participantId: z.string().optional(),
    }),
  )
  .mutation(
    async ({
      ctx,
      input: { expenseId, groupId, expenseFormValues, participantId },
    }) => {
      try {
        const access = await assertGroupAccess(ctx.user.id, groupId)
        const actorId = resolveVerifiedActorParticipantId(access, participantId)
        const expense = await updateExpense(
          groupId,
          expenseId,
          expenseFormValues,
          actorId,
          ctx.user.id,
        )
        return { expenseId: expense.id }
      } catch (err) {
        toTRPCError(err)
      }
    },
  )
