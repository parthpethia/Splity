import { matchContactsOnSplitsy } from '@/lib/api'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { checkRateLimit } from '@/lib/rate-limit'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const matchContactsSchema = z.object({
  contacts: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        name: z.string().trim().min(1).max(120),
        phones: z.array(z.string().max(40)).max(10).default([]),
        emails: z.array(z.string().max(160)).max(10).default([]),
      }),
    )
    .max(1500),
})

export async function POST(request: Request) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  const rate = await checkRateLimit({
    key: `contacts_match:${auth.user.id}`,
    limit: 30,
    windowSec: 60,
  })
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many contact sync requests. Please wait a moment.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      },
    )
  }

  try {
    const body = await request.json()
    const parsed = matchContactsSchema.parse(body)
    const matches = await matchContactsOnSplitsy(auth.user.id, parsed.contacts)
    return NextResponse.json({ matches })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Contacts Match POST')
  }
}
