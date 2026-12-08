import { requireAuthenticatedUser } from '@/lib/supabase/server'
import { PropsWithChildren, Suspense } from 'react'

export default async function FriendsLayout({
  children,
}: PropsWithChildren<{}>) {
  await requireAuthenticatedUser('/friends')

  return (
    <Suspense>
      <main className="flex-1 max-w-screen-md w-full mx-auto px-4 py-6 flex flex-col gap-6">
        {children}
      </main>
    </Suspense>
  )
}
