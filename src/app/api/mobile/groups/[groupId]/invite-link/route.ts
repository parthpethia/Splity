import {
  getOrCreateGroupInviteToken,
  rotateGroupInviteToken,
} from '@/lib/api'
import { GroupAccessError } from '@/lib/authz'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { NextResponse } from 'next/server'

function mapError(err: unknown) {
  if (err instanceof GroupAccessError) {
    const status =
      err.code === 'NOT_FOUND' ? 404 : err.code === 'FORBIDDEN' ? 403 : 400
    return NextResponse.json({ error: err.message }, { status })
  }
  return mobileErrorResponse(err, 'Mobile Invite Link')
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const inviteToken = await getOrCreateGroupInviteToken(
      groupId,
      auth.user.id,
    )
    return NextResponse.json(
      { inviteToken, invitePath: `/groups/join/${inviteToken}` },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (err) {
    return mapError(err)
  }
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const inviteToken = await rotateGroupInviteToken(groupId, auth.user.id)
    return NextResponse.json(
      { inviteToken, invitePath: `/groups/join/${inviteToken}` },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (err) {
    return mapError(err)
  }
}
