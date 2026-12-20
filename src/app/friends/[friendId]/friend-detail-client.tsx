'use client'

import { CurrentGroupProvider } from '@/app/groups/[groupId]/current-group-context'
import { ExpenseCard } from '@/app/groups/[groupId]/expenses/expense-card'
import { GroupTypeBadge } from '@/components/group-type-badge'
import { SettleUpDialog } from '@/components/settle-up-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/use-toast'
import { UpiPaymentCard } from '@/components/upi-payment-card'
import { UserAvatar } from '@/components/user-avatar'
import { RecurrenceRule, SplitMode } from '@/generated/prisma/browser'
import {
  amountAsMinorUnits,
  cn,
  formatAmountAsDecimal,
  formatCurrency,
  formatDateOnly,
  getCurrencyFromGroup,
} from '@/lib/utils'
import { trpc } from '@/trpc/client'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  Loader2,
  Mail,
  Plus,
  QrCode,
} from 'lucide-react'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import { useState } from 'react'

function getTodayUtcDate() {
  const now = new Date()
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
}

export function FriendDetailClient({ friendId }: { friendId: string }) {
  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const { data, isLoading } = trpc.friends.get.useQuery({ friendId })
  const sendInvite = trpc.friends.sendInvite.useMutation()
  const createExpense = trpc.groups.expenses.create.useMutation()
  const [payOpen, setPayOpen] = useState(false)
  const [customAmountStr, setCustomAmountStr] = useState('')
  const [copiedUpi, setCopiedUpi] = useState(false)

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
  const friendParticipant = directGroup.participants.find(
    (p) => p.id !== myParticipant?.id,
  )
  const totalBalances = details.totalBalances ?? []
  const sharedGroups = details.sharedGroups ?? []
  const sharedTransactions = sharedGroups.flatMap((sg) => sg.expenses)

  // Amount I owe this friend directly (negative directBalance means I owe them)
  const directOwedMinor =
    details.directBalance < 0 ? Math.abs(details.directBalance) : 0
  const matchingCurrencyTotal = totalBalances.find(
    (b) =>
      (b.currencyCode && b.currencyCode === currency.code) ||
      b.currency === currency.symbol,
  )
  const suggestedPayMinor =
    directOwedMinor > 0
      ? directOwedMinor
      : matchingCurrencyTotal && matchingCurrencyTotal.amount < 0
        ? Math.abs(matchingCurrencyTotal.amount)
        : 0

  const payAmountMinor =
    customAmountStr.trim() !== ''
      ? amountAsMinorUnits(Number(customAmountStr) || 0, currency)
      : suggestedPayMinor

  const handleCopyFriendUpi = async () => {
    if (!details.friend.upiId) return
    try {
      await navigator.clipboard.writeText(details.friend.upiId)
      setCopiedUpi(true)
      toast({
        title: 'UPI ID copied',
        description: `${details.friend.upiId} copied to clipboard.`,
      })
      setTimeout(() => setCopiedUpi(false), 2000)
    } catch {
      toast({ title: 'UPI ID', description: details.friend.upiId })
    }
  }

  const handleMarkDirectPaid = async (note: string) => {
    if (!myParticipant || !friendParticipant || payAmountMinor <= 0) {
      toast({
        title: 'Enter an amount',
        description: 'Enter a valid amount greater than 0 to mark as paid.',
        variant: 'destructive',
      })
      return
    }
    try {
      await createExpense.mutateAsync({
        groupId: directGroup.id,
        participantId: myParticipant.id,
        expenseFormValues: {
          title: 'Settlement payment',
          expenseDate: getTodayUtcDate(),
          amount: payAmountMinor,
          category: 1,
          paidBy: myParticipant.id,
          paidFor: [{ participant: friendParticipant.id, shares: 1 }],
          splitMode: SplitMode.EVENLY,
          saveDefaultSplittingOptions: false,
          isReimbursement: true,
          documents: [],
          notes: note.trim() || undefined,
          recurrenceRule: RecurrenceRule.NONE,
        },
      })
      await Promise.all([
        utils.friends.get.invalidate({ friendId }),
        utils.friends.list.invalidate(),
        utils.groups.balances.invalidate(),
        utils.groups.dashboard.invalidate(),
      ])
      toast({
        title: 'Marked as paid',
        description: `Recorded ${formatCurrency(currency, payAmountMinor, locale)} paid to ${details.friend.name}.`,
      })
      setPayOpen(false)
    } catch (err) {
      toast({
        title: 'Could not mark as paid',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    }
  }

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

      <Card className="rounded-2xl overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <UserAvatar
              name={details.friend.name}
              avatarUrl={details.friend.avatarUrl}
              size="lg"
            />
            <div className="min-w-0 space-y-1">
              <CardTitle className="text-2xl truncate">
                {details.friend.name}
              </CardTitle>
              {details.friend.email && (
                <p className="text-sm text-muted-foreground truncate">
                  {details.friend.email}
                </p>
              )}
              {details.friend.upiId && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/25 bg-violet-500/8 px-2.5 py-0.5 text-xs">
                  <span className="font-mono text-violet-700 dark:text-violet-300">
                    {details.friend.upiId}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyFriendUpi}
                    className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
                    title="Copy UPI ID"
                  >
                    {copiedUpi ? (
                      <Check className="h-3 w-3 text-teal-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              )}
              <div className="pt-1 space-y-1">
                {totalBalances.length === 0 ? (
                  <p className="text-sm font-semibold text-muted-foreground">
                    All settled up across 1-on-1 and shared groups
                  </p>
                ) : (
                  totalBalances.map((b) => {
                    const bucketCurrency = getCurrencyFromGroup({
                      currency: b.currency,
                      currencyCode: b.currencyCode,
                    })
                    return (
                      <p
                        key={bucketCurrency.code || bucketCurrency.symbol}
                        className={cn(
                          'text-sm font-semibold tabular-nums',
                          b.amount > 0
                            ? 'text-teal-600 dark:text-teal-400'
                            : 'text-rose-600 dark:text-rose-400',
                        )}
                      >
                        {b.amount > 0
                          ? `${details.friend.name} owes you ${formatCurrency(bucketCurrency, b.amount, locale)}`
                          : `You owe ${details.friend.name} ${formatCurrency(bucketCurrency, Math.abs(b.amount), locale)}`}
                      </p>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {details.friend.email && !details.friend.friendUserId && (
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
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
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="rounded-full gap-1.5"
              onClick={() => {
                setCustomAmountStr(
                  suggestedPayMinor > 0
                    ? formatAmountAsDecimal(suggestedPayMinor, currency)
                    : '',
                )
                setPayOpen(true)
              }}
            >
              <QrCode className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              Pay via UPI
            </Button>
            <SettleUpDialog
              groupId={directGroup.id}
              groupName={details.friend.name}
              participants={directGroup.participants}
              reimbursements={balancesData?.reimbursements ?? []}
              currency={currency}
              activeParticipantId={myParticipant?.id}
              isAdmin={true}
              currentUserId={myParticipant?.userId}
              participantProfiles={
                balancesData?.participantProfiles ?? details.participantProfiles
              }
              triggerVariant="outline"
            />
            <Button
              asChild
              size="sm"
              className="rounded-full splitsy-btn-gradient border-0 text-white"
            >
              <Link href={`/groups/${directGroup.id}/expenses/create`}>
                <Plus className="h-4 w-4 mr-1.5" />
                Add 1-on-1 expense
              </Link>
            </Button>
          </div>
        </CardHeader>
      </Card>

      {sharedGroups.length > 0 && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">
              Shared Groups ({sharedGroups.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {sharedGroups.map((sg) => {
              const sgCurrency = getCurrencyFromGroup({
                currency: sg.currency,
                currencyCode: sg.currencyCode,
              })
              return (
                <Link
                  key={sg.groupId}
                  href={`/groups/${sg.groupId}/balances`}
                  className="flex items-center justify-between gap-3 rounded-xl border p-3 hover:border-violet-500/45 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium truncate">{sg.groupName}</span>
                    <GroupTypeBadge groupType={sg.groupType} />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant="outline"
                      className={cn(
                        'tabular-nums',
                        sg.netBalance > 0
                          ? 'text-teal-600 border-teal-500/30 dark:text-teal-400'
                          : sg.netBalance < 0
                            ? 'text-rose-600 border-rose-500/30 dark:text-rose-400'
                            : 'text-muted-foreground',
                      )}
                    >
                      {sg.netBalance === 0
                        ? 'Settled up'
                        : sg.netBalance > 0
                          ? `owes you ${formatCurrency(sgCurrency, sg.netBalance, locale)}`
                          : `you owe ${formatCurrency(sgCurrency, Math.abs(sg.netBalance), locale)}`}
                    </Badge>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              )
            })}
          </CardContent>
        </Card>
      )}

      {sharedTransactions.length > 0 && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-base">
              Shared Group Transactions ({sharedTransactions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {sharedTransactions.map((tx) => {
              const txCurrency = getCurrencyFromGroup({
                currency: tx.currency,
                currencyCode: tx.currencyCode,
              })
              return (
                <Link
                  key={`${tx.groupId}-${tx.id}`}
                  href={`/groups/${tx.groupId}/expenses`}
                  className="flex items-center justify-between gap-3 px-6 py-3 hover:bg-muted/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{tx.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {tx.groupName} · {tx.paidByName} paid ·{' '}
                      {formatDateOnly(new Date(tx.expenseDate), locale, {
                        dateStyle: 'medium',
                      })}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-medium tabular-nums">
                      {formatCurrency(txCurrency, tx.amount, locale)}
                    </p>
                    <p
                      className={cn(
                        'text-xs font-semibold tabular-nums',
                        tx.bilateralAmount > 0
                          ? 'text-teal-600 dark:text-teal-400'
                          : 'text-rose-600 dark:text-rose-400',
                      )}
                    >
                      {tx.bilateralAmount > 0
                        ? `lent ${formatCurrency(txCurrency, tx.bilateralAmount, locale)}`
                        : `owe ${formatCurrency(txCurrency, Math.abs(tx.bilateralAmount), locale)}`}
                    </p>
                  </div>
                </Link>
              )
            })}
          </CardContent>
        </Card>
      )}

      <CurrentGroupProvider
        isLoading={false}
        groupId={directGroup.id}
        group={directGroup}
      >
        <Card className="rounded-2xl">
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

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pay {details.friend.name} via UPI</DialogTitle>
            <DialogDescription>
              Scan the QR or copy their UPI ID, complete the transfer, and mark
              it as paid.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="friend-pay-amount">
                Payment amount ({currency.symbol})
              </Label>
              <Input
                id="friend-pay-amount"
                type="number"
                step={10 ** -currency.decimal_digits}
                min={0.01}
                placeholder="0.00"
                value={customAmountStr}
                onChange={(e) => setCustomAmountStr(e.target.value)}
              />
            </div>
            <UpiPaymentCard
              recipientName={details.friend.name}
              recipientAvatarUrl={details.friend.avatarUrl}
              recipientUpiId={details.friend.upiId}
              amountMinorUnits={payAmountMinor}
              currency={currency}
              groupName={details.friend.name}
              canMarkAsPaid={Boolean(myParticipant && friendParticipant)}
              isSubmitting={createExpense.isPending}
              onMarkAsPaid={handleMarkDirectPaid}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
