import {
  claimGroupParticipant,
  ensureUserGroup,
  getAllUserActivities,
  getUserDashboardGroups,
  removeUserGroup,
  sendGroupParticipantInvite,
  updateGroupSimplifyDebts,
} from '@/lib/api'
import { MAX_GROUPS_PER_QUERY } from '@/lib/group-query-limits'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { protectedProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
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
  .mutation(async ({ ctx, input }) => {
    try {
      await updateGroupSimplifyDebts(
        input.groupId,
        input.simplifyDebts,
        input.participantId,
        ctx.user.id,
      )
      return { ok: true }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not update setting.'
      if (msg.toLowerCase().includes('only the group admin')) {
        throw new TRPCError({ code: 'FORBIDDEN', message: msg })
      }
      throw new TRPCError({ code: 'BAD_REQUEST', message: msg })
    }
  })

export const inviteGroupParticipantProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      participantId: z.string().min(1).max(64),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const inviterName =
      ctx.user.fullName || ctx.user.email?.split('@')[0] || 'Someone'
    try {
      const baseUrl = await resolveRequestBaseUrl()
      const inviteResult = await sendGroupParticipantInvite(
        input.groupId,
        ctx.user.id,
        inviterName,
        ctx.user.email,
        input.participantId,
        baseUrl,
      )
      return { inviteResult }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send invite.'
      if (msg.toLowerCase().includes('only the group admin')) {
        throw new TRPCError({ code: 'FORBIDDEN', message: msg })
      }
      throw new TRPCError({ code: 'BAD_REQUEST', message: msg })
    }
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
