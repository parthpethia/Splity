import { scheduleGroupDeletion } from '@/lib/api'
import { getRuntimeFeatureFlags } from '@/lib/featureFlags'
import { protectedProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

export const deleteGroupProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      groupName: z.string().min(1),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ ctx, input: { groupId, groupName, participantId } }) => {
    // Restoring stays available while the feature is disabled, so that groups
    // scheduled before it was turned off can still be saved.
    const { enableGroupDeletion } = await getRuntimeFeatureFlags()
    if (!enableGroupDeletion) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Group deletion is not enabled on this instance.',
      })
    }
    try {
      await scheduleGroupDeletion(groupId, groupName, participantId, ctx.user.id)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete group.'
      if (msg.toLowerCase().includes('only the group admin')) {
        throw new TRPCError({ code: 'FORBIDDEN', message: msg })
      }
      throw new TRPCError({ code: 'BAD_REQUEST', message: msg })
    }
  })
