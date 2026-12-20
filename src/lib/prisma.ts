import { PrismaClient } from '@/generated/prisma/client'
import {
  PERF_INSTRUMENTATION_ENABLED,
  recordQuery,
} from '@/lib/perf-instrumentation'
import { PrismaPg } from '@prisma/adapter-pg'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

function normalizeSupabaseUrl(rawUrl: string): {
  connectionString: string
  isSupabaseHost: boolean
} {
  const trimmed = rawUrl.trim()
  const isSupabaseHost =
    trimmed.includes('supabase.co') || trimmed.includes('supabase.com')
  if (!isSupabaseHost) {
    return { connectionString: trimmed, isSupabaseHost: false }
  }
  try {
    const parsed = new URL(trimmed)
    // Remove sslmode so `pg` does not override `ssl: { rejectUnauthorized: false }`
    // with `verify-full` on Supabase pooler certificates.
    parsed.searchParams.delete('sslmode')
    return { connectionString: parsed.toString(), isSupabaseHost: true }
  } catch {
    return { connectionString: trimmed, isSupabaseHost }
  }
}

// Prisma 7 ships a Rust-free client and requires an explicit driver adapter.
// We use the `pg` adapter with the pooled connection string.
function createPrismaClient() {
  const rawConnectionString =
    process.env['POSTGRES_PRISMA_URL'] ??
    process.env['POSTGRES_URL'] ??
    process.env['DATABASE_URL'] ??
    process.env['POSTGRES_URL_NON_POOLING']

  const normalized = rawConnectionString?.trim()
    ? normalizeSupabaseUrl(rawConnectionString)
    : { connectionString: undefined, isSupabaseHost: false }

  const isServerless = Boolean(
    process.env['VERCEL'] || process.env['AWS_LAMBDA_FUNCTION_NAME'],
  )
  const parsedPoolMax = Number(process.env['PG_POOL_MAX'])
  const poolMax =
    Number.isFinite(parsedPoolMax) && parsedPoolMax > 0
      ? Math.floor(parsedPoolMax)
      : isServerless
        ? 4
        : 10

  const adapter = new PrismaPg({
    connectionString: normalized.connectionString,
    max: poolMax,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 10_000,
    maxUses: 7500,
    allowExitOnIdle: isServerless,
    ...(normalized.isSupabaseHost
      ? { ssl: { rejectUnauthorized: false } }
      : {}),
  })
  const client = new PrismaClient({
    adapter,
    // log: [{ emit: 'stdout', level: 'query' }],
  })

  if (!normalized.connectionString) {
    return client.$extends({
      query: {
        async $allOperations() {
          throw new Error(
            'Database connection string is not configured. Set POSTGRES_PRISMA_URL (or POSTGRES_URL / DATABASE_URL) in environment variables.',
          )
        },
      },
    }) as unknown as PrismaClient
  }

  if (!PERF_INSTRUMENTATION_ENABLED) return client

  // Counts operations into whatever `withPerfCounters` scope is active, so
  // /api/trpc can report how much database work a request did. Only reached
  // when PERF_INSTRUMENTATION=1, i.e. under compose.perf.yaml.
  //
  // `$extends` returns a structurally different (narrower) type than
  // PrismaClient, so the cast is needed to keep one type for both branches.
  // Nothing is removed by the extension -- it only wraps each operation.
  return client.$extends({
    query: {
      async $allOperations({ args, query }) {
        const start = performance.now()
        try {
          return await query(args)
        } finally {
          recordQuery(performance.now() - start)
        }
      },
    },
  }) as unknown as PrismaClient
}

export let p: PrismaClient = undefined as any as PrismaClient

if (typeof window === 'undefined') {
  if (process.env['NODE_ENV'] === 'production') {
    p = createPrismaClient()
  } else {
    if (!globalForPrisma.prisma) {
      globalForPrisma.prisma = createPrismaClient()
    }
    p = globalForPrisma.prisma
  }
}

export const prisma = p
