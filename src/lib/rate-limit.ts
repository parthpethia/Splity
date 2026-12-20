/**
 * Lightweight sliding-window rate limiter for API & auth endpoints.
 * Uses Upstash Redis REST when UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 * are configured, with an automatic bounded in-memory fallback per runtime instance.
 */

export type RateLimitResult = {
  allowed: boolean
  remaining: number
  retryAfterSec: number
}

type MemoryBucket = {
  count: number
  resetAtMs: number
}

const MAX_MEMORY_BUCKETS = 10_000
const memoryBuckets = new Map<string, MemoryBucket>()

function evictIfNeeded(nowMs: number) {
  if (memoryBuckets.size < MAX_MEMORY_BUCKETS) return
  for (const [key, bucket] of memoryBuckets) {
    if (bucket.resetAtMs <= nowMs) {
      memoryBuckets.delete(key)
    }
    if (memoryBuckets.size < MAX_MEMORY_BUCKETS * 0.8) return
  }
  const oldestKeys = Array.from(memoryBuckets.keys()).slice(
    0,
    Math.floor(MAX_MEMORY_BUCKETS * 0.25),
  )
  for (const key of oldestKeys) {
    memoryBuckets.delete(key)
  }
}

function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowSec: number,
): RateLimitResult {
  const now = Date.now()
  const windowMs = windowSec * 1000
  const existing = memoryBuckets.get(key)

  if (!existing || existing.resetAtMs <= now) {
    evictIfNeeded(now)
    memoryBuckets.set(key, { count: 1, resetAtMs: now + windowMs })
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSec: windowSec,
    }
  }

  existing.count += 1
  const retryAfterSec = Math.max(
    1,
    Math.ceil((existing.resetAtMs - now) / 1000),
  )
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSec,
  }
}

export async function checkRateLimit(params: {
  key: string
  limit: number
  windowSec: number
}): Promise<RateLimitResult> {
  const { key, limit, windowSec } = params
  const upstashUrl = process.env['UPSTASH_REDIS_REST_URL']?.trim()
  const upstashToken = process.env['UPSTASH_REDIS_REST_TOKEN']?.trim()

  if (upstashUrl && upstashToken) {
    try {
      const redisKey = `rl:${key}`
      const res = await fetch(`${upstashUrl.replace(/\/+$/, '')}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', redisKey],
          ['EXPIRE', redisKey, windowSec, 'NX'],
          ['TTL', redisKey],
        ]),
        cache: 'no-store',
      })
      if (res.ok) {
        const data = (await res.json()) as { result?: number }[]
        const count = Number(data?.[0]?.result ?? 1)
        const ttl = Number(data?.[2]?.result ?? windowSec)
        const retryAfterSec = ttl > 0 ? ttl : windowSec
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
          retryAfterSec,
        }
      }
    } catch {
      // Fall back to bounded in-memory bucket if Upstash is temporarily unreachable.
    }
  }

  return checkMemoryRateLimit(key, limit, windowSec)
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return 'unknown'
}
