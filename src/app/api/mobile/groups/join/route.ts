import { joinGroupByInviteToken } from '@/lib/api'
import { GroupAccessError } from '@/lib/authz'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const joinBodySchema = z.object({
  token: z.string().trim().min(16).max(128),
})

export async function POST(request: Request) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const body = await request.json()
    const parsed = joinBodySchema.parse(body)
    const joined = await joinGroupByInviteToken(auth.user.id, parsed.token)
    return NextResponse.json(joined, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch (err) {
    if (err instanceof GroupAccessError) {
      const status =
        err.code === 'NOT_FOUND' ? 404 : err.code === 'FORBIDDEN' ? 403 : 400
      return NextResponse.json({ error: err.message }, { status })
    }
    return mobileErrorResponse(err, 'Mobile Join Group POST')
  }
}
