import { getFriendDetails, removeFriend } from '@/lib/api'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { NextResponse } from 'next/server'

export async function GET(
  _request: Request,
  context: { params: Promise<{ friendId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { friendId } = await context.params
    const details = await getFriendDetails(auth.user.id, friendId)
    if (!details) {
      return NextResponse.json({ error: 'Friend not found.' }, { status: 404 })
    }
    return NextResponse.json(
      { details },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Friend Detail GET')
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ friendId: string }> },
) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const { friendId } = await context.params
    await removeFriend(auth.user.id, friendId)
    return NextResponse.json({ ok: true })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Friend Detail DELETE')
  }
}
