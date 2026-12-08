import {
  claimGroupParticipant,
  ensureUserGroup,
  getAllUserActivities,
  getUserDashboardGroups,
  removeUserGroup,
  updateGroupSimplifyDebts,
} from '@/lib/api'
import { MAX_GROUPS_PER_QUERY } from '@/lib/group-query-limits'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const dashboardGroupsProcedure = protectedProcedure
  .input(
    z
      .object({
        extraGroupIds: z
          .array(z.string().min(1).max(64))
          .max(MAX_GROUPS_PER_QUERY)
          .optional(),
      })
      .optional(),
  )
  .query(async ({ ctx, input }) => {
    const groups = await getUserDashboardGroups(
      ctx.user.id,
      input?.extraGroupIds ?? [],
    )
    return { groups }
  })

export const syncUserGroupProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      isStarred: z.boolean().optional(),
      isArchived: z.boolean().optional(),
      remove: z.boolean().optional(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    if (input.remove) {
      await removeUserGroup(ctx.user.id, input.groupId)
      return { ok: true }
    }
    await ensureUserGroup(ctx.user.id, input.groupId, {
      isStarred: input.isStarred,
      isArchived: input.isArchived,
    })
    return { ok: true }
  })

export const claimParticipantProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      participantId: z.string().min(1).max(64).nullable(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    await claimGroupParticipant(
      ctx.user.id,
      input.groupId,
      input.participantId,
      ctx.user.email,
    )
    return { ok: true }
  })

export const toggleSimplifyDebtsProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      simplifyDebts: z.boolean(),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ input }) => {
    await updateGroupSimplifyDebts(
      input.groupId,
      input.simplifyDebts,
      input.participantId,
    )
    return { ok: true }
  })

export const allUserActivitiesProcedure = protectedProcedure
  .input(
    z
      .object({
        cursor: z.number().int().min(0).optional().default(0),
        limit: z.number().int().min(1).max(100).optional().default(20),
      })
      .optional(),
  )
  .query(async ({ ctx, input }) => {
    const cursor = input?.cursor ?? 0
    const limit = input?.limit ?? 20
    const activities = await getAllUserActivities(ctx.user.id, {
      offset: cursor,
      length: limit + 1,
    })
    return {
      activities: activities.slice(0, limit),
      hasMore: !!activities[limit],
      nextCursor: cursor + limit,
    }
  })
