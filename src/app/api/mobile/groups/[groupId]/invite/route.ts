import { sendGroupParticipantInvite } from '@/lib/api'
import {
  mobileErrorResponse,
  requireMobileGroupAccess,
  requireMobileUser,
} from '@/lib/mobile-api'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const inviteBodySchema = z.object({
  participantId: z.string().min(1).max(64),
})

export async function POST(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { groupId } = await context.params
    const denied = await requireMobileGroupAccess(auth.user.id, groupId)
    if (denied) return denied

    const body = await request.json()
    const parsed = inviteBodySchema.parse(body)
    const inviterName =
      auth.user.fullName || auth.user.email?.split('@')[0] || 'Someone'
    const baseUrl = await resolveRequestBaseUrl(request)
    const inviteResult = await sendGroupParticipantInvite(
      groupId,
      auth.user.id,
      inviterName,
      auth.user.email,
      parsed.participantId,
      baseUrl,
    )
    return NextResponse.json({ inviteResult })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Group Invite POST')
  }
}
