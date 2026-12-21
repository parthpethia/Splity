import { sanitizeNextPath } from '@/lib/supabase/redirect'
import { getAuthenticatedUser } from '@/lib/supabase/server'
import type { Metadata } from 'next'
import { ResetPasswordForm } from './reset-password-form'

export const metadata: Metadata = {
  title: 'Set new password',
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const user = await getAuthenticatedUser()
  const { next } = await searchParams
  const nextPath = sanitizeNextPath(next)

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12">
      <ResetPasswordForm
        hasInitialSession={Boolean(user)}
        initialEmail={user?.email ?? null}
        nextPath={nextPath}
      />
    </main>
  )
}
