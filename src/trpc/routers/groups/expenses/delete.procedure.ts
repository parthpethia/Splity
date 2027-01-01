import { deleteExpense } from '@/lib/api'
import {
  assertGroupAccess,
  resolveVerifiedActorParticipantId,
  toTRPCError,
} from '@/lib/authz'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const deleteGroupExpenseProcedure = protectedProcedure
  .input(
    z.object({
      expenseId: z.string().min(1),
      groupId: z.string().min(1),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ ctx, input: { expenseId, groupId, participantId } }) => {
    try {
      const access = await assertGroupAccess(ctx.user.id, groupId)
      const actorId = resolveVerifiedActorParticipantId(access, participantId)
      await deleteExpense(groupId, expenseId, actorId, ctx.user.id)
      return {}
    } catch (err) {
      toTRPCError(err)
    }
  })
