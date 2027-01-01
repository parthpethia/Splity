import { getGroup, getGroupExpensesParticipants } from '@/lib/api'
import { assertGroupAccess, toTRPCError } from '@/lib/authz'
import { protectedProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

export const getGroupDetailsProcedure = protectedProcedure
  .input(z.object({ groupId: z.string().min(1) }))
  .query(async ({ ctx, input: { groupId } }) => {
    try {
      await assertGroupAccess(ctx.user.id, groupId)
    } catch (err) {
      toTRPCError(err)
    }
    const group = await getGroup(groupId)
    if (!group) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'Group not found.',
      })
    }

    const participantsWithExpenses = await getGroupExpensesParticipants(groupId)
    return { group, participantsWithExpenses }
  })
