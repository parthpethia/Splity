import { createGroup } from '@/lib/api'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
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
    const baseUrl = await resolveRequestBaseUrl()
    const group = await createGroup(groupFormValues, {
      userId: ctx.user.id,
      email: ctx.user.email,
      fullName: ctx.user.fullName,
      baseUrl,
    })
    return { groupId: group.id }
  })
