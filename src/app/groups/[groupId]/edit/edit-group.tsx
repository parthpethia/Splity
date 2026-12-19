'use client'

import { GroupForm } from '@/components/group-form'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { RuntimeFeatureFlags } from '@/lib/featureFlags'
import { getGroupAdminUserId, isGroupAdmin } from '@/lib/group-admin'
import { trpc } from '@/trpc/client'
import { ShieldCheck } from 'lucide-react'
import { useCurrentGroup } from '../current-group-context'

export const EditGroup = ({
  runtimeFeatureFlags,
}: {
  runtimeFeatureFlags: RuntimeFeatureFlags
}) => {
  const { groupId } = useCurrentGroup()
  const { data, isLoading } = trpc.groups.getDetails.useQuery({ groupId })
  const { data: meData, isLoading: isLoadingMe } = trpc.me.useQuery()
  const { mutateAsync } = trpc.groups.update.useMutation()
  const utils = trpc.useUtils()

  if (isLoading || isLoadingMe || !data?.group) return <></>

  const group = data.group
  const canEdit = isGroupAdmin(group, meData?.user?.id)
  const adminUserId = getGroupAdminUserId(group)

  if (!canEdit) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Group Settings &amp; Members
            <Badge variant="outline" className="text-xs font-normal">
              Admin only
            </Badge>
          </CardTitle>
          <CardDescription>
            Only the group admin can add or remove members, change currency, or
            update group settings.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm rounded-lg border p-3 bg-muted/20">
            <div>
              <p className="text-xs text-muted-foreground">Group name</p>
              <p className="font-medium">{group.name}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Currency</p>
              <p className="font-medium">
                {group.currency} {group.currencyCode ?? ''}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Simplify debts</p>
              <p className="font-medium">
                {group.simplifyDebts ? 'Enabled' : 'Disabled'}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Type</p>
              <p className="font-medium capitalize">{group.groupType}</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">
              Members ({group.participants.length})
            </p>
            <ul className="divide-y rounded-lg border">
              {group.participants.map((p) => {
                const isAdmin = Boolean(adminUserId && p.userId === adminUserId)
                const isMe = Boolean(meData?.user?.id && p.userId === meData.user.id)
                return (
                  <li
                    key={p.id}
                    className="flex items-center justify-between px-3 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-medium">{p.name}</span>
                      {isMe && (
                        <span className="ml-1.5 text-xs text-muted-foreground">
                          (You)
                        </span>
                      )}
                      {p.email && (
                        <p className="text-xs text-muted-foreground">{p.email}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isAdmin && (
                        <Badge
                          variant="secondary"
                          className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          Admin
                        </Badge>
                      )}
                      {!isAdmin && (
                        <Badge variant="outline" className="text-xs">
                          {p.userId ? 'On Splitsy' : 'Invite pending'}
                        </Badge>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <GroupForm
      group={group}
      onSubmit={async (groupFormValues, participantId) => {
        await mutateAsync({ groupId, participantId, groupFormValues })
        await utils.groups.invalidate()
      }}
      protectedParticipantIds={data?.participantsWithExpenses}
      enableGroupDeletion={runtimeFeatureFlags.enableGroupDeletion}
    />
  )
}
