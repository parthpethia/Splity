import { processDueRecurringExpenses } from '@/lib/api'
import { isValidCronAuthorization } from '@/lib/cron'
import { env } from '@/lib/env'

// Processes due recurring expenses on a schedule rather than solely during
// user reads, e.g.:
//   curl -H "Authorization: Bearer $CRON_SECRET" <base URL>/api/cron/process-recurring
export async function GET(request: Request) {
  if (!env.CRON_SECRET) return new Response(null, { status: 404 })
  const authorization = request.headers.get('authorization')
  if (!isValidCronAuthorization(authorization, env.CRON_SECRET)) {
    return new Response(null, { status: 401 })
  }

  const createdCount = await processDueRecurringExpenses()
  return Response.json(
    { createdCount },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    },
  )
}
