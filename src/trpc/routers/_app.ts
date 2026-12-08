import { categoriesRouter } from '@/trpc/routers/categories'
import { friendsRouter } from '@/trpc/routers/friends'
import { groupsRouter } from '@/trpc/routers/groups'
import { inferRouterOutputs } from '@trpc/server'
import { createTRPCRouter, protectedProcedure } from '../init'

export const appRouter = createTRPCRouter({
  groups: groupsRouter,
  categories: categoriesRouter,
  friends: friendsRouter,
  me: protectedProcedure.query(({ ctx }) => ({ user: ctx.user })),
})

export type AppRouter = typeof appRouter
export type AppRouterOutput = inferRouterOutputs<AppRouter>
