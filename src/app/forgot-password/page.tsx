import { sanitizeNextPath } from '@/lib/supabase/redirect'
import type { Metadata } from 'next'
import { ForgotPasswordForm } from './forgot-password-form'

export const metadata: Metadata = {
  title: 'Reset password',
}

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; identifier?: string }>
}) {
  const { next, identifier } = await searchParams
  const nextPath = sanitizeNextPath(next)

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12">
      <ForgotPasswordForm
        nextPath={nextPath}
        defaultIdentifier={identifier?.trim() ?? ''}
      />
    </main>
  )
}
