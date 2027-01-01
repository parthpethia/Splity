'use client'

import { GroupForm } from '@/components/group-form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { UserAvatar } from '@/components/user-avatar'
import { RuntimeFeatureFlags } from '@/lib/featureFlags'
import { getGroupAdminUserId, isGroupAdmin } from '@/lib/group-admin'
import { formatDate } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { Loader2, RefreshCw, ShieldCheck, UserMinus } from 'lucide-react'
import { useLocale } from 'next-intl'
import { useState } from 'react'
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
    <div className="space-y-6">
      <GroupForm
        group={group}
        onSubmit={async (groupFormValues, participantId) => {
          await mutateAsync({ groupId, participantId, groupFormValues })
          await utils.groups.invalidate()
        }}
        protectedParticipantIds={data?.participantsWithExpenses}
        enableGroupDeletion={runtimeFeatureFlags.enableGroupDeletion}
      />
      {!group.isDirect && <UnlinkedMembersCard groupId={groupId} />}
    </div>
  )
}

function UnlinkedMembersCard({ groupId }: { groupId: string }) {
  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const [removingUserId, setRemovingUserId] = useState<string | null>(null)
  const [removedMemberName, setRemovedMemberName] = useState<string | null>(
    null,
  )

  const { data, isLoading } = trpc.groups.listUnlinkedMembers.useQuery({
    groupId,
  })
  const removeMember = trpc.groups.removeUnlinkedMember.useMutation()
  const rotateInviteLink = trpc.groups.rotateInviteLink.useMutation()

  const members = data?.members ?? []
  if (isLoading || (members.length === 0 && !removedMemberName)) {
    return null
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Joined via link (no participant slot)
        </CardTitle>
        <CardDescription>
          These users can view this group because they opened the invite link,
          but have not claimed a member slot. Removing them revokes access
          immediately.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {removedMemberName && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
            <p>
              Removed <strong>{removedMemberName}</strong>. Reset the invite
              link so they cannot rejoin with the old link?
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={rotateInviteLink.isPending}
                onClick={async () => {
                  try {
                    await rotateInviteLink.mutateAsync({ groupId })
                    setRemovedMemberName(null)
                    toast({
                      title: 'Invite link reset',
                      description: 'The previous invite link has been revoked.',
                    })
                  } catch (err) {
                    toast({
                      title: 'Could not reset invite link',
                      description:
                        err instanceof Error
                          ? err.message
                          : 'Please try again.',
                      variant: 'destructive',
                    })
                  }
                }}
              >
                {rotateInviteLink.isPending ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                )}
                Reset invite link
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setRemovedMemberName(null)}
              >
                Dismiss
              </Button>
            </div>
          </div>
        )}

        {members.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {members.map((member) => {
              const displayName = member.fullName || 'Splitsy member'
              const isRemoving = removingUserId === member.userId
              return (
                <li
                  key={member.userId}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                      name={displayName}
                      avatarUrl={member.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{displayName}</p>
                      <p className="text-xs text-muted-foreground">
                        Joined{' '}
                        {formatDate(new Date(member.joinedAt), locale, {
                          dateStyle: 'medium',
                        })}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isRemoving}
                    className="gap-1.5 text-destructive hover:text-destructive shrink-0"
                    onClick={async () => {
                      setRemovingUserId(member.userId)
                      try {
                        await removeMember.mutateAsync({
                          groupId,
                          userId: member.userId,
                        })
                        setRemovedMemberName(displayName)
                        await utils.groups.listUnlinkedMembers.invalidate({
                          groupId,
                        })
                        toast({
                          title: 'Member removed',
                          description: `${displayName} no longer has access to this group.`,
                        })
                      } catch (err) {
                        toast({
                          title: 'Could not remove member',
                          description:
                            err instanceof Error
                              ? err.message
                              : 'Please try again.',
                          variant: 'destructive',
                        })
                      } finally {
                        setRemovingUserId(null)
                      }
                    }}
                  >
                    {isRemoving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserMinus className="h-3.5 w-3.5" />
                    )}
                    Remove
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
