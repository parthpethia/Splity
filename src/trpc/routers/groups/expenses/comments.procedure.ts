import {
  createExpenseComment,
  deleteExpenseComment,
  listExpenseComments,
} from '@/lib/api'
import { expenseCommentSchema } from '@/lib/schemas'
import { protectedProcedure } from '@/trpc/init'
import { z } from 'zod'

export const listExpenseCommentsProcedure = protectedProcedure
  .input(z.object({ expenseId: z.string().min(1).max(64) }))
  .query(async ({ input: { expenseId } }) => {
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
    const authorName =
      ctx.user.fullName || ctx.user.email?.split('@')[0] || 'Splitsy User'
    const comment = await createExpenseComment(input.groupId, input.expenseId, {
      userId: ctx.user.id,
      participantId: input.participantId,
      authorName,
      content: input.content,
    })
    return { comment }
  })

export const deleteExpenseCommentProcedure = protectedProcedure
  .input(z.object({ commentId: z.string().min(1).max(64) }))
  .mutation(async ({ ctx, input }) => {
    await deleteExpenseComment(input.commentId, ctx.user.id)
    return { ok: true }
  })
