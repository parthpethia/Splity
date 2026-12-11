import { sanitizeNextPath } from '@/lib/supabase/redirect'
import { getAuthenticatedUser } from '@/lib/supabase/server'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SignupForm } from './signup-form'

export const metadata: Metadata = {
  title: 'Create account',
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; email?: string }>
}) {
  const user = await getAuthenticatedUser()
  const { next, email } = await searchParams
  const nextPath = sanitizeNextPath(next)

  if (user) {
    redirect(nextPath)
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12">
      <SignupForm nextPath={nextPath} defaultEmail={email?.trim() ?? ''} />
    </main>
  )
}
