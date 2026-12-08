import { sanitizeNextPath } from '@/lib/supabase/redirect'
import { getAuthenticatedUser } from '@/lib/supabase/server'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LoginForm } from './login-form'

export const metadata: Metadata = {
  title: 'Sign in',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const user = await getAuthenticatedUser()
  const { next } = await searchParams
  const nextPath = sanitizeNextPath(next)

  if (user) {
    redirect(nextPath)
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12">
      <LoginForm nextPath={nextPath} />
    </main>
  )
}
