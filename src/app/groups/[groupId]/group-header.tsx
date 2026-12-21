'use client'

import { GroupTabs } from '@/app/groups/[groupId]/group-tabs'
import { ShareButton } from '@/app/groups/[groupId]/share-button'
import { DeleteGroupButton } from '@/components/delete-group-button'
import { GroupTypeBadge } from '@/components/group-type-badge'
import { SettleUpDialog } from '@/components/settle-up-dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { isGroupAdmin } from '@/lib/group-admin'
import { useActiveUser } from '@/lib/hooks'
import { getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useCurrentGroup } from './current-group-context'

export const GroupHeader = () => {
  const { isLoading, groupId, group } = useCurrentGroup()
  const activeUserId = useActiveUser(groupId)
  const { data: meData } = trpc.me.useQuery()
  const { data: balancesData } = trpc.groups.balances.list.useQuery(
    { groupId },
    { enabled: Boolean(group) },
  )

  return (
    <div className="flex flex-col justify-between gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="font-bold text-2xl">
            <Link href={`/groups/${groupId}`}>
              {isLoading ? (
                <Skeleton className="mt-1.5 mb-1.5 h-5 w-32" />
              ) : (
                <span className="flex">{group.name}</span>
              )}
            </Link>
          </h1>
          {group && <GroupTypeBadge groupType={group.groupType} />}
        </div>

        {group && (
          <div className="flex items-center gap-2">
            <SettleUpDialog
              groupId={groupId}
              groupName={group.name}
              participants={group.participants}
              reimbursements={balancesData?.reimbursements ?? []}
              currency={getCurrencyFromGroup(group)}
              activeParticipantId={activeUserId}
              isAdmin={isGroupAdmin(group, meData?.user?.id)}
              currentUserId={meData?.user?.id}
              participantProfiles={balancesData?.participantProfiles}
              triggerVariant="outline"
            />
            <Button
              asChild
              size="sm"
              className="gap-1.5 rounded-full splitsy-btn-gradient border-0 text-white shadow-sm"
            >
              <Link href={`/groups/${groupId}/expenses/create`}>
                <Plus className="h-4 w-4" />
                Add expense
              </Link>
            </Button>
          </div>
        )}
      </div>

      <div className="flex gap-2 justify-between items-center">
        <GroupTabs groupId={groupId} />
        {group && (
          <div className="flex items-center gap-1.5 shrink-0">
            <ShareButton group={group} />
            {isGroupAdmin(group, meData?.user?.id) &&
              !group.deleteAt &&
              !group.isDirect && (
                <DeleteGroupButton group={group} variant="icon" />
              )}
          </div>
        )}
      </div>
    </div>
  )
}
