import { sendFriendInvite } from '@/lib/api'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { NextResponse } from 'next/server'

export async function POST(
  request: Request,
  context: { params: Promise<{ friendId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { friendId } = await context.params
    const userFullName =
      auth.user.fullName || auth.user.email?.split('@')[0] || 'You'
    const baseUrl = await resolveRequestBaseUrl(request)
    const inviteResult = await sendFriendInvite(
      auth.user.id,
      userFullName,
      auth.user.email,
      friendId,
      baseUrl,
    )
    return NextResponse.json({ inviteResult })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Friend Invite POST')
  }
}
