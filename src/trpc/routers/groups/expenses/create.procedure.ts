import { createExpense } from '@/lib/api'
import {
  assertGroupAccess,
  resolveVerifiedActorParticipantId,
  toTRPCError,
} from '@/lib/authz'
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
      try {
        const access = await assertGroupAccess(ctx.user.id, groupId)
        const actorId = resolveVerifiedActorParticipantId(access, participantId)
        const expense = await createExpense(
          expenseFormValues,
          groupId,
          actorId,
          expenseId,
          ctx.user.id,
        )
        return { expenseId: expense.id }
      } catch (err) {
        toTRPCError(err)
      }
    },
  )
