'use client'

import { CurrentGroupProvider } from '@/app/groups/[groupId]/current-group-context'
import { ExpenseCard } from '@/app/groups/[groupId]/expenses/expense-card'
import { SettleUpDialog } from '@/components/settle-up-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/use-toast'
import { cn, formatCurrency, getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { ArrowLeft, Loader2, Mail, Plus } from 'lucide-react'
import { useLocale } from 'next-intl'
import Link from 'next/link'

export function FriendDetailClient({ friendId }: { friendId: string }) {
  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const { data, isLoading } = trpc.friends.get.useQuery({ friendId })
  const sendInvite = trpc.friends.sendInvite.useMutation()
  const details = data?.details
  const directGroup = details?.directGroup
  const directGroupId = directGroup?.id ?? ''

  const { data: balancesData } = trpc.groups.balances.list.useQuery(
    { groupId: directGroupId },
    { enabled: Boolean(directGroupId) },
  )

  const { data: meData } = trpc.me.useQuery()

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    )
  }

  if (!details || !directGroup) {
    return (
      <Card>
        <CardContent className="p-6 space-y-3">
          <p className="text-sm text-muted-foreground">Friend not found.</p>
          <Button asChild variant="secondary" size="sm">
            <Link href="/friends">Back to Friends</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const currency = getCurrencyFromGroup(directGroup)
  const myParticipant = directGroup.participants.find(
    (p) => p.userId === meData?.user?.id,
  )
  const myBalance = myParticipant
    ? (balancesData?.balances[myParticipant.id]?.total ?? 0)
    : 0

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/friends">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Friends
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-2xl">{details.friend.name}</CardTitle>
            {details.friend.email && (
              <p className="text-sm text-muted-foreground">
                {details.friend.email}
              </p>
            )}
            <p
              className={cn(
                'mt-2 text-sm font-semibold tabular-nums',
                myBalance > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : myBalance < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-muted-foreground',
              )}
            >
              {myBalance === 0
                ? '1-on-1 balance is settled up'
                : myBalance > 0
                  ? `${details.friend.name} owes you ${formatCurrency(currency, myBalance, locale)}`
                  : `You owe ${details.friend.name} ${formatCurrency(currency, Math.abs(myBalance), locale)}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {details.friend.email && !details.friend.friendUserId && (
              <Button
                size="sm"
                variant="outline"
                disabled={sendInvite.isPending}
                onClick={async () => {
                  const { inviteResult } = await sendInvite.mutateAsync({
                    friendId: details.friend.id,
                  })
                  if (inviteResult.sent) {
                    toast({
                      title: 'Invite sent',
                      description: `Sent an invite email to ${details.friend.email}.`,
                    })
                  } else if (
                    'alreadyJoined' in inviteResult &&
                    inviteResult.alreadyJoined
                  ) {
                    await utils.friends.get.invalidate({ friendId })
                    await utils.friends.list.invalidate()
                    toast({
                      title: 'Friend linked',
                      description: inviteResult.reason,
                    })
                  } else {
                    toast({
                      title: 'Could not send invite',
                      description: inviteResult.reason ?? 'Please try again.',
                      variant: 'destructive',
                    })
                  }
                }}
              >
                {sendInvite.isPending ? (
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                ) : (
                  <Mail className="h-4 w-4 mr-1.5" />
                )}
                Send invite
              </Button>
            )}
            <SettleUpDialog
              groupId={directGroup.id}
              groupName={details.friend.name}
              participants={directGroup.participants}
              reimbursements={balancesData?.reimbursements ?? []}
              currency={currency}
              activeParticipantId={myParticipant?.id}
              triggerVariant="outline"
            />
            <Button asChild size="sm">
              <Link href={`/groups/${directGroup.id}/expenses/create`}>
                <Plus className="h-4 w-4 mr-1.5" />
                Add 1-on-1 expense
              </Link>
            </Button>
          </div>
        </CardHeader>
      </Card>

      <CurrentGroupProvider
        isLoading={false}
        groupId={directGroup.id}
        group={directGroup}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1-on-1 Expenses</CardTitle>
          </CardHeader>
          <CardContent className="p-0 pb-4">
            {details.directExpenses.length === 0 ? (
              <p className="px-6 py-4 text-sm text-muted-foreground">
                No 1-on-1 expenses with {details.friend.name} yet. Click
                &ldquo;Add 1-on-1 expense&rdquo; to split a bill equally.
              </p>
            ) : (
              <div>
                {details.directExpenses.map((expense) => (
                  <ExpenseCard
                    key={expense.id}
                    expense={expense}
                    currency={currency}
                    groupId={directGroup.id}
                    participantCount={directGroup.participants.length}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </CurrentGroupProvider>
    </div>
  )
}
