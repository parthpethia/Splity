import { cached } from '@/app/cached-functions'
import { hasGroupAccess } from '@/lib/api'
import { getAuthenticatedUser } from '@/lib/supabase/server'
import { Metadata } from 'next'
import { PropsWithChildren } from 'react'
import { GroupLayoutClient } from './layout.client'

type Props = {
  params: Promise<{
    groupId: string
  }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { groupId } = await params
  const user = await getAuthenticatedUser()
  if (!user) {
    return { title: 'Group · Splitsy' }
  }
  const access = await hasGroupAccess(user.id, groupId)
  if (!access.allowed) {
    return { title: 'Group · Splitsy' }
  }
  const group = await cached.getGroup(groupId)

  return {
    title: {
      default: group?.name ?? '',
      template: `%s · ${group?.name} · Splitsy`,
    },
  }
}

export default async function GroupLayout({
  children,
  params,
}: PropsWithChildren<Props>) {
  const { groupId } = await params
  return <GroupLayoutClient groupId={groupId}>{children}</GroupLayoutClient>
}
