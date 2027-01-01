import { restoreGroup } from '@/lib/api'
import {
  assertGroupAccess,
  resolveVerifiedActorParticipantId,
  toTRPCError,
} from '@/lib/authz'
import { protectedProcedure } from '@/trpc/init'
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
      const access = await assertGroupAccess(ctx.user.id, groupId, {
        requireAdmin: true,
        forbidDirect: true,
      })
      const actorId = resolveVerifiedActorParticipantId(access, participantId)
      await restoreGroup(groupId, actorId, ctx.user.id)
    } catch (err) {
      toTRPCError(err)
    }
  })
