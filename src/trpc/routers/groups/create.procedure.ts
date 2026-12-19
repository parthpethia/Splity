import { createGroup } from '@/lib/api'
import { groupFormSchema } from '@/lib/schemas'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const createGroupProcedure = protectedProcedure
  .input(
    z.object({
      groupFormValues: groupFormSchema,
    }),
  )
  .mutation(async ({ ctx, input: { groupFormValues } }) => {
    const group = await createGroup(groupFormValues, {
      userId: ctx.user.id,
      email: ctx.user.email,
      fullName: ctx.user.fullName,
    })
    return { groupId: group.id }
  })
