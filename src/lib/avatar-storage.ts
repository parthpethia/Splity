import { env } from '@/lib/env'
import { prisma } from '@/lib/prisma'
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const MAX_AVATAR_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB

function buildPublicS3Url(key: string): string | null {
  const bucket = env.S3_UPLOAD_BUCKET?.trim()
  const region = env.S3_UPLOAD_REGION?.trim()
  if (!bucket || !region) return null

  const endpoint = env.S3_UPLOAD_ENDPOINT?.trim()
  if (endpoint) {
    const cleanEndpoint = endpoint.replace(/\/+$/, '')
    return `${cleanEndpoint}/${bucket}/${key}`
  }
  return `https://${bucket}.s3.${region}.amazonaws.com/${key}`
}

async function uploadAvatarToS3(
  userId: string,
  webpBuffer: Buffer,
): Promise<string | null> {
  const bucket = env.S3_UPLOAD_BUCKET?.trim()
  const region = env.S3_UPLOAD_REGION?.trim()
  const accessKeyId = env.S3_UPLOAD_KEY?.trim()
  const secretAccessKey = env.S3_UPLOAD_SECRET?.trim()
  if (!bucket || !region || !accessKeyId || !secretAccessKey) {
    return null
  }

  const hash = createHash('sha256')
    .update(webpBuffer)
    .digest('hex')
    .slice(0, 12)
  const key = `avatars/${userId}-${hash}.webp`
  const endpoint = env.S3_UPLOAD_ENDPOINT?.trim()

  const s3 = new S3Client({
    region,
    credentials: { accessKeyId, secretAccessKey },
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
  })

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: webpBuffer,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  )

  return buildPublicS3Url(key)
}

export async function processAndSaveUserAvatar(params: {
  userId: string
  email: string | null
  fullName: string | null
  file: File
}): Promise<string> {
  const { userId, email, fullName, file } = params

  if (file.size === 0) {
    throw new Error('Uploaded file is empty.')
  }
  if (file.size > MAX_AVATAR_UPLOAD_BYTES) {
    throw new Error('Profile picture must be 5 MB or smaller.')
  }
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new Error('Only PNG, JPEG, WebP, or GIF images are supported.')
  }

  const inputBuffer = Buffer.from(await file.arrayBuffer())
  const processed = await sharp(inputBuffer)
    .rotate()
    .resize(192, 192, { fit: 'cover', position: 'center' })
    .webp({ quality: 82 })
    .toBuffer()

  const s3Url = await uploadAvatarToS3(userId, processed).catch((err) => {
    console.error('[Avatar Storage] S3 upload failed, falling back to inline WebP:', err)
    return null
  })

  const avatarUrl =
    s3Url ?? `data:image/webp;base64,${processed.toString('base64')}`

  await prisma.$executeRaw`
    INSERT INTO public.profiles (id, email, full_name, avatar_url, updated_at)
    VALUES (${userId}::uuid, ${email}, ${fullName}, ${avatarUrl}, now())
    ON CONFLICT (id) DO UPDATE
    SET
      email = COALESCE(public.profiles.email, EXCLUDED.email),
      avatar_url = EXCLUDED.avatar_url,
      updated_at = now()
  `

  return avatarUrl
}

export async function clearUserAvatar(userId: string) {
  await prisma.$executeRaw`
    UPDATE public.profiles
    SET avatar_url = NULL, updated_at = now()
    WHERE id = ${userId}::uuid
  `
}
