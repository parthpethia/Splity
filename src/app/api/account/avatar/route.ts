import { clearUserAvatar, processAndSaveUserAvatar } from '@/lib/avatar-storage'
import { checkRateLimit } from '@/lib/rate-limit'
import { getAuthenticatedUser } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const rate = await checkRateLimit({
    key: `avatar:${user.id}`,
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
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      file,
    })

    revalidatePath('/', 'layout')
    return NextResponse.json({ avatarUrl })
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to upload profile picture.'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}

export async function DELETE() {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    await clearUserAvatar(user.id)
    revalidatePath('/', 'layout')
    return NextResponse.json({ avatarUrl: null })
  } catch (err) {
    console.error('Failed to remove avatar:', err)
    return NextResponse.json(
      { error: 'Failed to remove profile picture.' },
      { status: 500 },
    )
  }
}
