import {
  listUnlinkedGroupMembers,
  removeUnlinkedGroupMember,
} from '@/lib/api'
import { GroupAccessError } from '@/lib/authz'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const removeBodySchema = z.object({
  userId: z.string().trim().min(1).max(64),
})

function mapError(err: unknown) {
  if (err instanceof GroupAccessError) {
    const status =
      err.code === 'NOT_FOUND' ? 404 : err.code === 'FORBIDDEN' ? 403 : 400
    return NextResponse.json({ error: err.message }, { status })
  }
  return mobileErrorResponse(err, 'Mobile Group Unlinked Members')
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const members = await listUnlinkedGroupMembers(groupId, auth.user.id)
    return NextResponse.json(
      { members },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (err) {
    return mapError(err)
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const url = new URL(request.url)
    const queryUserId = url.searchParams.get('userId')?.trim()
    let targetUserId = queryUserId
    if (!targetUserId) {
      const body = await request.json().catch(() => ({}))
      targetUserId = removeBodySchema.parse(body).userId
    }
    const result = await removeUnlinkedGroupMember(
      groupId,
      auth.user.id,
      targetUserId,
    )
    return NextResponse.json(
      { ...result, suggestRotateInviteLink: true },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (err) {
    return mapError(err)
  }
}
