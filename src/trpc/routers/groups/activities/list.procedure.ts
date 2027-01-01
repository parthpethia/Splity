import { getActivities } from '@/lib/api'
import { assertGroupAccess, toTRPCError } from '@/lib/authz'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const listGroupActivitiesProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      cursor: z.number().int().min(0).optional().default(0),
      limit: z.number().int().min(1).max(100).optional().default(5),
    }),
  )
  .query(async ({ ctx, input: { groupId, cursor, limit } }) => {
    try {
      await assertGroupAccess(ctx.user.id, groupId)
    } catch (err) {
      toTRPCError(err)
    }
    const activities = await getActivities(groupId, {
      offset: cursor,
      length: limit + 1,
    })
    return {
      activities: activities.slice(0, limit),
      hasMore: !!activities[limit],
      nextCursor: cursor + limit,
    }
  })
