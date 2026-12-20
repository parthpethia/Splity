import { prisma } from '@/lib/prisma'
import { getAuthenticatedUser } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { NextRequest, NextResponse } from 'next/server'
import sharp from 'sharp'

const MAX_AVATAR_BYTES = 5 * 1024 * 1024

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get('avatar')
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please select an image file.' },
        { status: 400 },
      )
    }

    if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: 'Image must be smaller than 5 MB.' },
        { status: 400 },
      )
    }

    if (
      !file.type.startsWith('image/') ||
      file.type === 'image/svg+xml'
    ) {
      return NextResponse.json(
        { error: 'Please upload a PNG, JPG, GIF, or WebP image.' },
        { status: 400 },
      )
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer())
    const outputBuffer = await sharp(inputBuffer)
      .rotate()
      .resize(192, 192, { fit: 'cover', position: 'center' })
      .webp({ quality: 82 })
      .toBuffer()

    const avatarUrl = `data:image/webp;base64,${outputBuffer.toString('base64')}`

    await prisma.$executeRaw`
      INSERT INTO public.profiles (id, email, full_name, avatar_url, updated_at)
      VALUES (${user.id}::uuid, ${user.email}, ${user.fullName}, ${avatarUrl}, now())
      ON CONFLICT (id) DO UPDATE
      SET
        avatar_url = EXCLUDED.avatar_url,
        email = COALESCE(public.profiles.email, EXCLUDED.email),
        full_name = COALESCE(public.profiles.full_name, EXCLUDED.full_name),
        updated_at = now()
    `

    revalidatePath('/', 'layout')
    return NextResponse.json({ avatarUrl })
  } catch (err) {
    console.error('Avatar upload error:', err)
    return NextResponse.json(
      { error: 'Could not process this image. Please try another photo.' },
      { status: 400 },
    )
  }
}

export async function DELETE() {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    await prisma.$executeRaw`
      UPDATE public.profiles
      SET avatar_url = NULL, updated_at = now()
      WHERE id = ${user.id}::uuid
    `
    revalidatePath('/', 'layout')
    return NextResponse.json({ avatarUrl: null })
  } catch (err) {
    console.error('Avatar delete error:', err)
    return NextResponse.json(
      { error: 'Could not remove profile photo.' },
      { status: 500 },
    )
  }
}
