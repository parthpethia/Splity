import {
  createExpenseComment,
  deleteExpenseComment,
  getExpenseGroupId,
  listExpenseComments,
} from '@/lib/api'
import {
  assertGroupAccess,
  resolveVerifiedActorParticipantId,
  toTRPCError,
} from '@/lib/authz'
import { expenseCommentSchema } from '@/lib/schemas'
import { protectedProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

export const listExpenseCommentsProcedure = protectedProcedure
  .input(z.object({ expenseId: z.string().min(1).max(64) }))
  .query(async ({ ctx, input: { expenseId } }) => {
    const groupId = await getExpenseGroupId(expenseId)
    if (!groupId) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Expense not found' })
    }
    try {
      await assertGroupAccess(ctx.user.id, groupId)
    } catch (err) {
      toTRPCError(err)
    }
    const comments = await listExpenseComments(expenseId)
    return { comments }
  })

export const createExpenseCommentProcedure = protectedProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      expenseId: z.string().min(1).max(64),
      participantId: z.string().max(64).optional(),
      content: expenseCommentSchema.shape.content,
    }),
  )
  .mutation(async ({ ctx, input }) => {
    try {
      const access = await assertGroupAccess(ctx.user.id, input.groupId)
      const actorId = resolveVerifiedActorParticipantId(
        access,
        input.participantId,
      )
      const authorName =
        ctx.user.fullName || ctx.user.email?.split('@')[0] || 'Splitsy User'
      const comment = await createExpenseComment(
        input.groupId,
        input.expenseId,
        {
          userId: ctx.user.id,
          participantId: actorId,
          authorName,
          content: input.content,
        },
      )
      return { comment }
    } catch (err) {
      toTRPCError(err)
    }
  })

export const deleteExpenseCommentProcedure = protectedProcedure
  .input(z.object({ commentId: z.string().min(1).max(64) }))
  .mutation(async ({ ctx, input }) => {
    try {
      await deleteExpenseComment(input.commentId, ctx.user.id)
      return { ok: true }
    } catch (err) {
      toTRPCError(err)
    }
  })
