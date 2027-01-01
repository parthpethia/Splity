import { updateGroup } from '@/lib/api'
import {
  assertGroupAccess,
  resolveVerifiedActorParticipantId,
  toTRPCError,
} from '@/lib/authz'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { groupFormSchema } from '@/lib/schemas'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const updateGroupProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      groupFormValues: groupFormSchema,
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ ctx, input: { groupId, groupFormValues, participantId } }) => {
    try {
      const access = await assertGroupAccess(ctx.user.id, groupId, {
        requireAdmin: true,
      })
      const actorId = resolveVerifiedActorParticipantId(access, participantId)
      const baseUrl = await resolveRequestBaseUrl()
      await updateGroup(groupId, groupFormValues, actorId, {
        userId: ctx.user.id,
        email: ctx.user.email,
        fullName: ctx.user.fullName,
        baseUrl,
      })
    } catch (err) {
      toTRPCError(err)
    }
  })
