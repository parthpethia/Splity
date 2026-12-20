'use client'

import { BalancesList } from '@/app/groups/[groupId]/balances-list'
import { ReimbursementList } from '@/app/groups/[groupId]/reimbursement-list'
import { SettleUpDialog } from '@/components/settle-up-dialog'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { TrackPage } from '@/lib/analytics/track-page'
import { isGroupAdmin } from '@/lib/group-admin'
import { useActiveUser } from '@/lib/hooks'
import { getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { useTranslations } from 'next-intl'
import { Fragment, useEffect } from 'react'
import { match } from 'ts-pattern'
import { useCurrentGroup } from '../current-group-context'

export default function BalancesAndReimbursements() {
  const utils = trpc.useUtils()
  const { groupId, group } = useCurrentGroup()
  const activeUserId = useActiveUser(groupId)
  const { data: balancesData, isLoading: balancesAreLoading } =
    trpc.groups.balances.list.useQuery({
      groupId,
    })
  const { data: meData } = trpc.me.useQuery()
  const toggleSimplify = trpc.groups.toggleSimplifyDebts.useMutation()
  const t = useTranslations('Balances')

  useEffect(() => {
    // Until we use tRPC more widely and can invalidate the cache on expense
    // update, it's easier and safer to invalidate the cache on page load.
    utils.groups.balances.invalidate()
  }, [utils])

  const isLoading = balancesAreLoading || !balancesData || !group

  return (
    <>
      <TrackPage path={`/groups/${groupId}/balances`} />
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <BalancesLoading participantCount={group?.participants.length} />
          ) : (
            <BalancesList
              balances={balancesData.balances}
              participants={group?.participants}
              currency={getCurrencyFromGroup(group)}
              participantProfiles={balancesData.participantProfiles}
            />
          )}
        </CardContent>
      </Card>
      <Card className="mb-4">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>{t('Reimbursements.title')}</CardTitle>
            <CardDescription>{t('Reimbursements.description')}</CardDescription>
          </div>
          {!isLoading && (
            <SettleUpDialog
              groupId={groupId}
              groupName={group.name}
              participants={group.participants}
              reimbursements={balancesData.reimbursements}
              currency={getCurrencyFromGroup(group)}
              activeParticipantId={activeUserId}
              isAdmin={isGroupAdmin(group, meData?.user?.id)}
              currentUserId={meData?.user?.id}
              participantProfiles={balancesData.participantProfiles}
            />
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {!isLoading && (
            <div className="flex items-center space-x-2 rounded-lg bg-muted/50 px-3 py-2">
              <Checkbox
                id="simplify-debts-toggle"
                checked={balancesData.simplifyDebts}
                disabled={
                  toggleSimplify.isPending ||
                  !isGroupAdmin(group, meData?.user?.id)
                }
                onCheckedChange={async (checked) => {
                  await toggleSimplify.mutateAsync({
                    groupId,
                    simplifyDebts: Boolean(checked),
                    participantId: activeUserId ?? undefined,
                  })
                  await Promise.all([
                    utils.groups.balances.list.invalidate({ groupId }),
                    utils.groups.get.invalidate({ groupId }),
                  ])
                }}
              />
              <Label
                htmlFor="simplify-debts-toggle"
                className="text-xs sm:text-sm font-normal cursor-pointer"
              >
                Simplify group debts (fewer total transfers)
                {!isGroupAdmin(group, meData?.user?.id) && (
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    (admin only)
                  </span>
                )}
              </Label>
            </div>
          )}
          {isLoading ? (
            <ReimbursementsLoading
              participantCount={group?.participants.length}
            />
          ) : (
            <ReimbursementList
              reimbursements={balancesData.reimbursements}
              participants={group?.participants}
              currency={getCurrencyFromGroup(group)}
              groupId={groupId}
              groupName={group.name}
              isAdmin={isGroupAdmin(group, meData?.user?.id)}
              currentUserId={meData?.user?.id}
              activeParticipantId={activeUserId}
              participantProfiles={balancesData.participantProfiles}
            />
          )}
        </CardContent>
      </Card>
    </>
  )
}

const ReimbursementsLoading = ({
  participantCount = 3,
}: {
  participantCount?: number
}) => {
  return (
    <div className="flex flex-col">
      {Array(participantCount - 1)
        .fill(undefined)
        .map((_, index) => (
          <div key={index} className="flex justify-between py-5">
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
    </div>
  )
}

const BalancesLoading = ({
  participantCount = 3,
}: {
  participantCount?: number
}) => {
  const barWidth = (index: number) =>
    match(index % 3)
      .with(0, () => 'w-1/3')
      .with(1, () => 'w-2/3')
      .otherwise(() => 'w-full')

  return (
    <div className="grid grid-cols-2 py-1 gap-y-2">
      {Array(participantCount)
        .fill(undefined)
        .map((_, index) =>
          index % 2 === 0 ? (
            <Fragment key={index}>
              <div className="flex items-center justify-end pr-2">
                <Skeleton className="h-3 w-16" />
              </div>
              <div className="self-start">
                <Skeleton className={`h-7 ${barWidth(index)} rounded-l-none`} />
              </div>
            </Fragment>
          ) : (
            <Fragment key={index}>
              <div className="flex items-center justify-end">
                <Skeleton className={`h-7 ${barWidth(index)} rounded-r-none`} />
              </div>
              <div className="flex items-center pl-2">
                <Skeleton className="h-3 w-16" />
              </div>
            </Fragment>
          ),
        )}
    </div>
  )
}
