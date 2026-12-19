import { updateGroup } from '@/lib/api'
import { groupFormSchema } from '@/lib/schemas'
import { protectedProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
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
      await updateGroup(groupId, groupFormValues, participantId, {
        userId: ctx.user.id,
        email: ctx.user.email,
        fullName: ctx.user.fullName,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update group.'
      if (msg.toLowerCase().includes('only the group admin')) {
        throw new TRPCError({ code: 'FORBIDDEN', message: msg })
      }
      throw new TRPCError({ code: 'BAD_REQUEST', message: msg })
    }
  })
