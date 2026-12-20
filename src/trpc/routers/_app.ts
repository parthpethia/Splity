import { getProfilesByUserIds } from '@/lib/api'
import { categoriesRouter } from '@/trpc/routers/categories'
import { friendsRouter } from '@/trpc/routers/friends'
import { groupsRouter } from '@/trpc/routers/groups'
import { inferRouterOutputs } from '@trpc/server'
import { createTRPCRouter, protectedProcedure } from '../init'

export const appRouter = createTRPCRouter({
  groups: groupsRouter,
  categories: categoriesRouter,
  friends: friendsRouter,
  me: protectedProcedure.query(async ({ ctx }) => {
    const profiles = await getProfilesByUserIds([ctx.user.id])
    const profile = profiles.get(ctx.user.id)
    return {
      user: {
        ...ctx.user,
        fullName: profile?.fullName ?? ctx.user.fullName,
        avatarUrl: profile?.avatarUrl ?? null,
        upiId: profile?.upiId ?? null,
        phoneNumber: profile?.phoneNumber ?? null,
      },
    }
  }),
})

export type AppRouter = typeof appRouter
export type AppRouterOutput = inferRouterOutputs<AppRouter>
