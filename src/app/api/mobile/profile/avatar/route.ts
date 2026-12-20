import { clearUserAvatar, processAndSaveUserAvatar } from '@/lib/avatar-storage'
import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { checkRateLimit } from '@/lib/rate-limit'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  const rate = await checkRateLimit({
    key: `avatar:${auth.user.id}`,
    limit: 20,
    windowSec: 60,
  })
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many avatar uploads. Please wait a moment.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSec) },
      },
    )
  }

  try {
    const formData = await request.formData()
    const file = formData.get('avatar')
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please select an image file to upload.' },
        { status: 400 },
      )
    }

    const avatarUrl = await processAndSaveUserAvatar({
      userId: auth.user.id,
      email: auth.user.email,
      fullName: auth.user.fullName,
      file,
    })

    revalidatePath('/', 'layout')
    return NextResponse.json({ avatarUrl })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Avatar POST')
  }
}

export async function DELETE() {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    await clearUserAvatar(auth.user.id)
    revalidatePath('/', 'layout')
    return NextResponse.json({ avatarUrl: null })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Avatar DELETE')
  }
}
