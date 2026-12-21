import { env } from '@/lib/env'
import { prisma } from '@/lib/prisma'
import { getUploadKeyFromUrl } from '@/lib/uploaded-image-url'
import type { S3Client } from '@aws-sdk/client-s3'

export type PurgeResult = {
  purgedGroupIds: string[]
  failedGroupIds: string[]
}

const S3_DELETE_CONCURRENCY = 10

let s3Client: S3Client | undefined

// Configured the same way next-s3-upload configures the client it uploads with
// (see src/app/api/s3-upload/route.ts).
async function getS3Client() {
  if (!s3Client) {
    const { S3Client } = await import('@aws-sdk/client-s3')
    s3Client = new S3Client({
      credentials: {
        accessKeyId: env.S3_UPLOAD_KEY ?? '',
        secretAccessKey: env.S3_UPLOAD_SECRET ?? '',
      },
      region: env.S3_UPLOAD_REGION,
      endpoint: env.S3_UPLOAD_ENDPOINT,
      forcePathStyle: !!env.S3_UPLOAD_ENDPOINT,
    })
  }
  return s3Client
}

/**
 * Permanently deletes every group whose deletion grace period has ended, with
 * all its data and uploaded documents. A group that fails is left in place, so
 * the next run retries it.
 */
export async function purgeScheduledGroups(
  now = new Date(),
): Promise<PurgeResult> {
  const groups = await prisma.group.findMany({
    where: { deleteAt: { lte: now } },
    select: { id: true },
  })

  const result: PurgeResult = { purgedGroupIds: [], failedGroupIds: [] }
  for (const { id } of groups) {
    try {
      await purgeGroup(id, now)
      result.purgedGroupIds.push(id)
    } catch (error) {
      console.error(`Failed to purge group ${id}`, error)
      result.failedGroupIds.push(id)
    }
  }
  return result
}

export async function deleteGroupImmediately(groupId: string) {
  await purgeGroup(groupId, null)
}

async function purgeGroup(groupId: string, now: Date | null) {
  const documents = await prisma.expenseDocument.findMany({
    where: { Expense: { groupId } },
    select: { id: true, url: true },
  })

  // Files go first: once the rows are gone, nothing points to them anymore.
  // URLs outside the configured bucket are not ours to delete. The group can
  // no longer be restored at this point (see restoreGroup), so this is final.
  // One DeleteObject per file rather than a DeleteObjects batch, which some
  // S3-compatible providers reject, but several at a time.
  const hasS3Config = Boolean(
    env.S3_UPLOAD_BUCKET &&
      env.S3_UPLOAD_KEY &&
      env.S3_UPLOAD_SECRET &&
      env.S3_UPLOAD_REGION,
  )
  if (hasS3Config) {
    const keys = documents
      .map(({ url }) => getUploadKeyFromUrl(url))
      .filter((key) => key !== null)
    if (keys.length > 0) {
      const [{ DeleteObjectCommand }, client] = await Promise.all([
        import('@aws-sdk/client-s3'),
        getS3Client(),
      ])
      for (let i = 0; i < keys.length; i += S3_DELETE_CONCURRENCY) {
        await Promise.all(
          keys.slice(i, i + S3_DELETE_CONCURRENCY).map((key) =>
            client
              .send(
                new DeleteObjectCommand({
                  Bucket: env.S3_UPLOAD_BUCKET,
                  Key: key,
                }),
              )
              .catch((err) => {
                if (now === null) {
                  console.error(`Failed to delete S3 object ${key}:`, err)
                  return
                }
                throw err
              }),
          ),
        )
      }
    }
  }

  // Deleting the group cascades to its participants, expenses and activities,
  // but documents are only detached from their expense, so they go explicitly.
  await prisma.$transaction([
    prisma.expenseDocument.deleteMany({
      where: { id: { in: documents.map((document) => document.id) } },
    }),
    prisma.group.delete({
      where: now ? { id: groupId, deleteAt: { lte: now } } : { id: groupId },
    }),
  ])
}
