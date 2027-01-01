import {
  claimGroupParticipant,
  ensureUserGroup,
  getAllUserActivities,
  getOrCreateGroupInviteToken,
  getUserDashboardGroups,
  joinGroupByInviteToken,
  listUnlinkedGroupMembers,
  removeUnlinkedGroupMember,
  removeUserGroup,
  rotateGroupInviteToken,
  sendGroupParticipantInvite,
  updateGroupSimplifyDebts,
} from '@/lib/api'
import {
  assertGroupAccess,
  resolveVerifiedActorParticipantId,
  toTRPCError,
} from '@/lib/authz'
import { MAX_GROUPS_PER_QUERY } from '@/lib/group-query-limits'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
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
  .query(async ({ ctx }) => {
    // Caller-supplied extraGroupIds are intentionally ignored to prevent
    // leaking or auto-joining arbitrary groups.
    const groups = await getUserDashboardGroups(ctx.user.id)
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
    try {
      await assertGroupAccess(ctx.user.id, input.groupId, {
        forbidDirect: true,
      })
      await ensureUserGroup(ctx.user.id, input.groupId, {
        isStarred: input.isStarred,
        isArchived: input.isArchived,
      })
      return { ok: true }
    } catch (err) {
      toTRPCError(err)
    }
  })

export const claimParticipantProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      participantId: z.string().min(1).max(64).nullable(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    try {
      await claimGroupParticipant(
        ctx.user.id,
        input.groupId,
        input.participantId,
        ctx.user.email,
      )
      return { ok: true }
    } catch (err) {
      toTRPCError(err)
    }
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
      const access = await assertGroupAccess(ctx.user.id, input.groupId, {
        requireAdmin: true,
      })
      const actorId = resolveVerifiedActorParticipantId(
        access,
        input.participantId,
      )
      await updateGroupSimplifyDebts(
        input.groupId,
        input.simplifyDebts,
        actorId,
        ctx.user.id,
      )
      return { ok: true }
    } catch (err) {
      toTRPCError(err)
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
      await assertGroupAccess(ctx.user.id, input.groupId, {
        requireAdmin: true,
      })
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
      toTRPCError(err)
    }
  })

export const getGroupInviteLinkProcedure = protectedProcedure
  .input(z.object({ groupId: z.string().min(1).max(64) }))
  .query(async ({ ctx, input }) => {
    try {
      const inviteToken = await getOrCreateGroupInviteToken(
        input.groupId,
        ctx.user.id,
      )
      return {
        inviteToken,
        invitePath: `/groups/join/${inviteToken}`,
      }
    } catch (err) {
      toTRPCError(err)
    }
  })

export const rotateGroupInviteLinkProcedure = protectedProcedure
  .input(z.object({ groupId: z.string().min(1).max(64) }))
  .mutation(async ({ ctx, input }) => {
    try {
      const inviteToken = await rotateGroupInviteToken(
        input.groupId,
        ctx.user.id,
      )
      return {
        inviteToken,
        invitePath: `/groups/join/${inviteToken}`,
      }
    } catch (err) {
      toTRPCError(err)
    }
  })

export const joinGroupByInviteProcedure = protectedProcedure
  .input(z.object({ token: z.string().min(16).max(128) }))
  .mutation(async ({ ctx, input }) => {
    try {
      return await joinGroupByInviteToken(ctx.user.id, input.token)
    } catch (err) {
      toTRPCError(err)
    }
  })

export const listUnlinkedGroupMembersProcedure = protectedProcedure
  .input(z.object({ groupId: z.string().min(1).max(64) }))
  .query(async ({ ctx, input }) => {
    try {
      const members = await listUnlinkedGroupMembers(
        input.groupId,
        ctx.user.id,
      )
      return { members }
    } catch (err) {
      toTRPCError(err)
    }
  })

export const removeUnlinkedGroupMemberProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      userId: z.string().min(1).max(64),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    try {
      return await removeUnlinkedGroupMember(
        input.groupId,
        ctx.user.id,
        input.userId,
      )
    } catch (err) {
      toTRPCError(err)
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
