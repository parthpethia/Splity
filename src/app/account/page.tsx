import { createClient, requireAuthenticatedUser } from '@/lib/supabase/server'
import type { Metadata } from 'next'
import { AccountForm } from './account-form'

export const metadata: Metadata = {
  title: 'Account',
}

export const dynamic = 'force-dynamic'

export default async function AccountPage() {
  const verifiedUser = await requireAuthenticatedUser('/account')
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  let fullName =
    (user?.user_metadata?.full_name as string | undefined) ??
    verifiedUser.fullName ??
    ''

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', verifiedUser.id)
    .maybeSingle()

  if (profile?.full_name) {
    fullName = profile.full_name
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12">
      <AccountForm
        email={user?.email ?? verifiedUser.email ?? ''}
        initialFullName={fullName}
      />
    </main>
  )
}
