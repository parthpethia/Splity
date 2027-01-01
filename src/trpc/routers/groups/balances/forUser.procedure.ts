import {
  getGroupBalanceSnapshotsBatched,
  getGroupsWithParticipants,
} from '@/lib/api'
import { filterAccessibleGroupIds } from '@/lib/authz'
import { MAX_GROUPS_PER_QUERY } from '@/lib/group-query-limits'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

/**
 * Aggregates a user's net balance across several groups at once.
 *
 * Uses batched group metadata + cached `GroupBalanceCache` snapshots so loading
 * N dashboard groups runs O(1) queries instead of O(N) full expense scans.
 */
export const forUserBalancesProcedure = protectedProcedure
  .input(
    z.object({
      groups: z
        .array(
          z.object({
            groupId: z.string().min(1).max(64),
            participantId: z.string().min(1).max(64),
          }),
        )
        .max(MAX_GROUPS_PER_QUERY),
    }),
  )
  .query(async ({ ctx, input: { groups } }) => {
    if (groups.length === 0) return { balances: [] }

    const allowedIds = await filterAccessibleGroupIds(
      ctx.user.id,
      groups.map((g) => g.groupId),
    )
    const authorizedGroups = groups.filter((g) => allowedIds.has(g.groupId))
    if (authorizedGroups.length === 0) return { balances: [] }

    const groupIds = Array.from(new Set(authorizedGroups.map((g) => g.groupId)))
    const [groupRows, snapshots] = await Promise.all([
      getGroupsWithParticipants(groupIds),
      getGroupBalanceSnapshotsBatched(groupIds),
    ])
    const groupMap = new Map(groupRows.map((g) => [g.id, g]))

    const balances = authorizedGroups
      .map(({ groupId, participantId }) => {
        const group = groupMap.get(groupId)
        if (!group) return null

        const participant = group.participants.find(
          (p) => p.id === participantId,
        )
        if (!participant) return null

        const amount =
          snapshots.get(groupId)?.balances[participantId]?.total ?? 0

        return {
          groupId,
          groupName: group.name,
          currency: group.currency,
          currencyCode: group.currencyCode,
          participantId,
          participantName: participant.name,
          amount,
        }
      })
      .filter((balance): balance is NonNullable<typeof balance> => balance !== null)

    return { balances }
  })
