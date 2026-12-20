import { prisma } from '@/lib/prisma'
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
  let avatarUrl: string | null = null
  let upiId: string | null = null
  let phoneNumber: string | null =
    (user?.user_metadata?.phone_number as string | undefined) ?? null

  try {
    const rows = await prisma.$queryRaw<
      {
        full_name: string | null
        avatar_url: string | null
        upi_id: string | null
        phone_number: string | null
      }[]
    >`
      SELECT full_name, avatar_url, upi_id, phone_number
      FROM public.profiles
      WHERE id = ${verifiedUser.id}::uuid
      LIMIT 1
    `
    const profile = rows[0]
    if (profile?.full_name) fullName = profile.full_name
    if (profile?.avatar_url) avatarUrl = profile.avatar_url
    if (profile?.upi_id) upiId = profile.upi_id
    if (profile?.phone_number) phoneNumber = profile.phone_number
  } catch {
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, avatar_url')
      .eq('id', verifiedUser.id)
      .maybeSingle()
    if (profile?.full_name) fullName = profile.full_name
    if (profile?.avatar_url) avatarUrl = profile.avatar_url
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <AccountForm
        email={user?.email ?? verifiedUser.email ?? ''}
        initialFullName={fullName}
        initialAvatarUrl={avatarUrl}
        initialUpiId={upiId ?? ''}
        initialPhoneNumber={phoneNumber}
      />
    </main>
  )
}
