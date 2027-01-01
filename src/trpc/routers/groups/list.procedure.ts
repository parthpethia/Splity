import { getGroups } from '@/lib/api'
import { filterAccessibleGroupIds } from '@/lib/authz'
import { MAX_GROUPS_PER_QUERY } from '@/lib/group-query-limits'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const listGroupsProcedure = protectedProcedure
  .input(
    z.object({
      groupIds: z.array(z.string().min(1).max(64)).max(MAX_GROUPS_PER_QUERY),
    }),
  )
  .query(async ({ ctx, input: { groupIds } }) => {
    const allowedIds = await filterAccessibleGroupIds(ctx.user.id, groupIds)
    const filtered = groupIds.filter((id) => allowedIds.has(id))
    if (filtered.length === 0) return { groups: [] }
    const groups = await getGroups(filtered)
    return { groups }
  })
