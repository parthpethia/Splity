import { addFriend, listFriends } from '@/lib/api'
import { sendFriendInviteEmail } from '@/lib/email'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { friendFormSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'

export async function GET() {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const friends = await listFriends(auth.user.id)
    return NextResponse.json({ friends })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Friends GET')
  }
}

export async function POST(request: Request) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const body = await request.json()
    const parsed = friendFormSchema.parse(body)
    const userFullName =
      auth.user.fullName || auth.user.email?.split('@')[0] || 'You'
    const friend = await addFriend(
      auth.user.id,
      userFullName,
      auth.user.email,
      parsed,
    )
    let inviteResult = null
    if (friend.email && !friend.friendUserId) {
      const baseUrl = await resolveRequestBaseUrl(request)
      inviteResult = await sendFriendInviteEmail({
        to: friend.email,
        friendName: friend.name,
        inviterName: userFullName,
        inviterEmail: auth.user.email,
        baseUrl,
      })
    }
    return NextResponse.json({ friend, inviteResult }, { status: 201 })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Friends POST')
  }
}
