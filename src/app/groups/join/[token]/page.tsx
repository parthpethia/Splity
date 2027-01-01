import { joinGroupByInviteToken } from '@/lib/api'
import { requireAuthenticatedUser } from '@/lib/supabase/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'

export default async function JoinGroupByInvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const user = await requireAuthenticatedUser(`/groups/join/${encodeURIComponent(token)}`)

  let groupId: string | null = null
  try {
    const joined = await joinGroupByInviteToken(user.id, token)
    groupId = joined.groupId
  } catch {
    groupId = null
  }

  if (groupId) {
    redirect(`/groups/${groupId}/expenses`)
  }

  return (
    <div className="mx-auto max-w-md py-16 px-4 text-center space-y-4">
      <h1 className="text-xl font-bold">Invite link is invalid or revoked</h1>
      <p className="text-sm text-muted-foreground">
        Ask the group admin to share a fresh invite link to join this group.
      </p>
      <Link
        href="/groups"
        className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Back to dashboard
      </Link>
    </div>
  )
}
