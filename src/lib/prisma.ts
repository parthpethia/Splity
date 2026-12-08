import { PrismaClient } from '@/generated/prisma/client'
import {
  PERF_INSTRUMENTATION_ENABLED,
  recordQuery,
} from '@/lib/perf-instrumentation'
import { PrismaPg } from '@prisma/adapter-pg'
import service from '../service.mjs'

// The database connection arrives through the Composer service declaration
// (src/service.mjs), on Prisma Compute and under `prisma dev` alike: there is
// no DATABASE_URL to read. `service.load()` caches its result, and the client
// is created lazily on first use, because Next.js imports route modules at
// build time, where the runtime environment does not exist yet.

const globalForPrisma = globalThis as unknown as {
  __splityPrismaClient?: PrismaClient
}

function createPrismaClient(connectionString: string | undefined) {
  const isSupabaseHost =
    connectionString?.includes('supabase.co') ||
    connectionString?.includes('supabase.com')
  const adapter = new PrismaPg({
    connectionString,
    ...(isSupabaseHost ? { ssl: { rejectUnauthorized: false } } : {}),
  })
  const client = new PrismaClient({
    adapter,
    // log: [{ emit: 'stdout', level: 'query' }],
  })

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

function getClient(): PrismaClient {
  if (!globalForPrisma.__splityPrismaClient) {
    const { db } = service.load()
    globalForPrisma.__splityPrismaClient = createPrismaClient(db.url)
  }
  return globalForPrisma.__splityPrismaClient
}

type AnyClient = Record<string | symbol, any>

// A lazy stand-in for the client: the first property access creates the real
// PrismaClient, inside the request that needs it (one per process, cached on
// globalThis so Next.js hot reload reuses it). Tests replace this module
// wholesale, so they never construct one.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient() as unknown as AnyClient
    const value = client[prop]
    return typeof value === 'function' ? value.bind(client) : value
  },
  set(_target, prop, value) {
    ;(getClient() as unknown as AnyClient)[prop] = value
    return true
  },
  has(_target, prop) {
    return prop in (getClient() as unknown as AnyClient)
  },
})

export const p: PrismaClient = prisma
