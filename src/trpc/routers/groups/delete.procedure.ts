import { getGroup, scheduleGroupDeletion } from '@/lib/api'
import { getRuntimeFeatureFlags } from '@/lib/featureFlags'
import { isGroupAdmin } from '@/lib/group-admin'
import { deleteGroupImmediately } from '@/lib/group-deletion'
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
    const existingGroup = await getGroup(groupId)
    if (!existingGroup) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Group not found.' })
    }
    if (existingGroup.isDirect) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Direct 1-on-1 groups cannot be deleted.',
      })
    }
    if (!isGroupAdmin(existingGroup, ctx.user.id)) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Only the group admin can delete this group.',
      })
    }
    if (existingGroup.name.trim() !== groupName.trim()) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Group name does not match.',
      })
    }

    const { enableGroupDeletion } = await getRuntimeFeatureFlags()
    if (enableGroupDeletion) {
      try {
        await scheduleGroupDeletion(
          groupId,
          existingGroup.name,
          participantId,
          ctx.user.id,
        )
        return { deleted: false, scheduled: true }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Could not delete group.'
        throw new TRPCError({ code: 'BAD_REQUEST', message: msg })
      }
    }

    await deleteGroupImmediately(groupId)
    return { deleted: true, scheduled: false }
  })
