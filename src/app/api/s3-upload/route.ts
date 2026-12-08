import { randomId } from '@/lib/api'
import { env } from '@/lib/env'
import { getAuthenticatedUser } from '@/lib/supabase/server'
import { POST as route } from 'next-s3-upload/route'
import { NextRequest, NextResponse } from 'next/server'

const uploadHandler = route.configure({
  key(req, filename) {
    const [, extension] = filename.match(/(\.[^\.]*)$/) ?? [null, '']
    const timestamp = new Date().toISOString()
    const random = randomId()
    return `document-${timestamp}-${random}${extension.toLowerCase()}`
  },
  endpoint: env.S3_UPLOAD_ENDPOINT,
  // forcing path style is only necessary for providers other than AWS
  forcePathStyle: !!env.S3_UPLOAD_ENDPOINT,
})

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return uploadHandler(req)
}
