import {
  addFriend,
  getFriendDetails,
  listFriends,
  removeFriend,
  sendFriendInvite,
} from '@/lib/api'
import { sendFriendInviteEmail } from '@/lib/email'
import { friendFormSchema } from '@/lib/schemas'
import { createTRPCRouter, protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const friendsRouter = createTRPCRouter({
  list: protectedProcedure.query(async ({ ctx }) => {
    const friends = await listFriends(ctx.user.id)
    return { friends }
  }),
  add: protectedProcedure
    .input(friendFormSchema)
    .mutation(async ({ ctx, input }) => {
      const userFullName =
        ctx.user.fullName || ctx.user.email?.split('@')[0] || 'You'
      const friend = await addFriend(
        ctx.user.id,
        userFullName,
        ctx.user.email,
        input,
      )
      let inviteResult = null
      if (friend.email && !friend.friendUserId) {
        inviteResult = await sendFriendInviteEmail({
          to: friend.email,
          friendName: friend.name,
          inviterName: userFullName,
          inviterEmail: ctx.user.email,
        })
      }
      return { friend, inviteResult }
    }),
  sendInvite: protectedProcedure
    .input(z.object({ friendId: z.string().min(1).max(64) }))
    .mutation(async ({ ctx, input }) => {
      const userFullName =
        ctx.user.fullName || ctx.user.email?.split('@')[0] || 'You'
      const inviteResult = await sendFriendInvite(
        ctx.user.id,
        userFullName,
        ctx.user.email,
        input.friendId,
      )
      return { inviteResult }
    }),
  get: protectedProcedure
    .input(z.object({ friendId: z.string().min(1).max(64) }))
    .query(async ({ ctx, input }) => {
      const details = await getFriendDetails(ctx.user.id, input.friendId)
      return { details }
    }),
  remove: protectedProcedure
    .input(z.object({ friendId: z.string().min(1).max(64) }))
    .mutation(async ({ ctx, input }) => {
      await removeFriend(ctx.user.id, input.friendId)
      return { ok: true }
    }),
})
