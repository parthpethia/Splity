import { mobileErrorResponse, requireMobileUser } from '@/lib/mobile-api'
import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import sharp from 'sharp'

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB

export async function POST(request: Request) {
  const auth = await requireMobileUser()
  if (auth.response) return auth.response

  try {
    const formData = await request.formData()
    const file = formData.get('avatar')
    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: 'Please select an image file to upload.' },
        { status: 400 },
      )
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: 'Uploaded file is empty.' },
        { status: 400 },
      )
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Profile picture must be 5 MB or smaller.' },
        { status: 400 },
      )
    }

    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      return NextResponse.json(
        { error: 'Only PNG, JPEG, WebP, or GIF images are supported.' },
        { status: 400 },
      )
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer())
    const processed = await sharp(inputBuffer)
      .rotate()
      .resize(192, 192, { fit: 'cover', position: 'center' })
      .webp({ quality: 82 })
      .toBuffer()

    const avatarUrl = `data:image/webp;base64,${processed.toString('base64')}`

    await prisma.$executeRaw`
      INSERT INTO public.profiles (id, email, full_name, avatar_url, updated_at)
      VALUES (${auth.user.id}::uuid, ${auth.user.email}, ${auth.user.fullName}, ${avatarUrl}, now())
      ON CONFLICT (id) DO UPDATE
      SET
        email = COALESCE(public.profiles.email, EXCLUDED.email),
        avatar_url = EXCLUDED.avatar_url,
        updated_at = now()
    `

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
    await prisma.$executeRaw`
      UPDATE public.profiles
      SET avatar_url = NULL, updated_at = now()
      WHERE id = ${auth.user.id}::uuid
    `
    revalidatePath('/', 'layout')
    return NextResponse.json({ avatarUrl: null })
  } catch (err) {
    return mobileErrorResponse(err, 'Mobile Avatar DELETE')
  }
}
