import { restoreGroup } from '@/lib/api'
import { protectedProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

export const restoreGroupProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ ctx, input: { groupId, participantId } }) => {
    try {
      await restoreGroup(groupId, participantId, ctx.user.id)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not restore group.'
      if (msg.toLowerCase().includes('only the group admin')) {
        throw new TRPCError({ code: 'FORBIDDEN', message: msg })
      }
      throw new TRPCError({ code: 'BAD_REQUEST', message: msg })
    }
  })
