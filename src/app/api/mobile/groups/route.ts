import { createGroup, getUserDashboardGroups } from '@/lib/api'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { resolveRequestBaseUrl } from '@/lib/request-base-url'
import { groupFormSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'

export async function GET() {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const groups = await getUserDashboardGroups(auth.user.id)
    return NextResponse.json({ groups })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Groups GET')
  }
}

export async function POST(request: Request) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const body = await request.json()
    const parsed = groupFormSchema.parse(body)
    const baseUrl = await resolveRequestBaseUrl(request)
    const group = await createGroup(parsed, {
      userId: auth.user.id,
      email: auth.user.email,
      fullName: auth.user.fullName,
      baseUrl,
    })
    return NextResponse.json({ group }, { status: 201 })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Groups POST')
  }
}
