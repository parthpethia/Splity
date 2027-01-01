import { createExpenseComment, deleteExpenseComment } from '@/lib/api'
import {
  assertGroupAccess,
  resolveVerifiedActorParticipantId,
} from '@/lib/authz'
import {
  mobileErrorResponse,
  requireMobileGroupAccess,
  requireMobileUser,
} from '@/lib/mobile-api'
import { expenseCommentSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const commentBodySchema = z.object({
  participantId: z.string().max(64).optional(),
  content: expenseCommentSchema.shape.content,
})

export async function POST(
  request: Request,
  context: { params: Promise<{ groupId: string; expenseId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId, expenseId } = await context.params
    const access = await assertGroupAccess(auth.user.id, groupId)

    const body = await request.json()
    const parsed = commentBodySchema.parse(body)
    const actorId = resolveVerifiedActorParticipantId(
      access,
      parsed.participantId,
    )
    const authorName =
      auth.user.fullName || auth.user.email?.split('@')[0] || 'Splitsy User'
    const comment = await createExpenseComment(groupId, expenseId, {
      userId: auth.user.id,
      participantId: actorId,
      authorName,
      content: parsed.content,
    })
    return NextResponse.json({ comment }, { status: 201 })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Expense Comment POST')
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ groupId: string; expenseId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const denied = await requireMobileGroupAccess(auth.user.id, groupId)
    if (denied) return denied

    const url = new URL(request.url)
    const commentId = url.searchParams.get('commentId')
    if (!commentId) {
      return NextResponse.json(
        { error: 'commentId is required.' },
        { status: 400 },
      )
    }
    await deleteExpenseComment(commentId, auth.user.id, {
      groupId,
      expenseId: (await context.params).expenseId,
    })
    return NextResponse.json({ ok: true })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Expense Comment DELETE')
  }
}
