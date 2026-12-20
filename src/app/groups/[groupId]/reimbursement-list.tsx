'use client'

import { type ParticipantProfileMap } from '@/components/settle-up-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/components/ui/use-toast'
import { UpiPaymentCard } from '@/components/upi-payment-card'
import { UserAvatar } from '@/components/user-avatar'
import { Participant, RecurrenceRule, SplitMode } from '@/generated/prisma/browser'
import { Reimbursement } from '@/lib/balances'
import { Currency } from '@/lib/currency'
import { formatCurrency } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { Bell, QrCode } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useState } from 'react'

type Props = {
  reimbursements: Reimbursement[]
  participants: Participant[]
  currency: Currency
  groupId: string
  groupName?: string
  isAdmin?: boolean
  currentUserId?: string | null
  activeParticipantId?: string | null
  participantProfiles?: ParticipantProfileMap
}

function getTodayUtcDate() {
  const now = new Date()
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
}

export function ReimbursementList({
  reimbursements,
  participants,
  currency,
  groupId,
  groupName = 'group',
  isAdmin = false,
  currentUserId = null,
  activeParticipantId = null,
  participantProfiles = {},
}: Props) {
  const locale = useLocale()
  const t = useTranslations('Balances.Reimbursements')
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const createExpense = trpc.groups.expenses.create.useMutation()
  const [payDialogTarget, setPayDialogTarget] = useState<Reimbursement | null>(
    null,
  )

  if (reimbursements.length === 0) {
    return <p className="text-sm pb-6">{t('noImbursements')}</p>
  }

  const getParticipant = (id: string) => participants.find((p) => p.id === id)
  const canManageReimbursement = (r: Reimbursement) => {
    if (isAdmin) return true
    if (!currentUserId) return false
    return participants.some(
      (p) => p.userId === currentUserId && (p.id === r.from || p.id === r.to),
    )
  }

  const handleRemind = async (reimbursement: Reimbursement) => {
    const fromName = getParticipant(reimbursement.from)?.name ?? 'Friend'
    const toName = getParticipant(reimbursement.to)?.name ?? 'Friend'
    const toUpi = participantProfiles[reimbursement.to]?.upiId
    const formatted = formatCurrency(currency, reimbursement.amount, locale)
    const shareUrl = `${window.location.origin}/groups/${groupId}/balances`
    const upiLine = toUpi ? ` UPI ID: ${toUpi}.` : ''
    const msg = `Hi ${fromName}, friendly reminder from Splitsy: you owe ${toName} ${formatted} in "${groupName}".${upiLine} View & settle up: ${shareUrl}`

    try {
      if (navigator.share) {
        await navigator.share({
          title: `Splitsy reminder · ${groupName}`,
          text: msg,
          url: shareUrl,
        })
        return
      }
    } catch {
      // fallback to clipboard
    }

    try {
      await navigator.clipboard.writeText(msg)
      toast({
        title: 'Reminder copied',
        description: `Copied reminder for ${fromName} (${formatted}).`,
      })
    } catch {
      toast({ title: 'Reminder message', description: msg })
    }
  }

  const handleMarkAsPaid = async (
    reimbursement: Reimbursement,
    note: string,
  ) => {
    try {
      await createExpense.mutateAsync({
        groupId,
        participantId: activeParticipantId ?? undefined,
        expenseFormValues: {
          title: 'Settlement payment',
          expenseDate: getTodayUtcDate(),
          amount: reimbursement.amount,
          category: 1,
          paidBy: reimbursement.from,
          paidFor: [{ participant: reimbursement.to, shares: 1 }],
          splitMode: SplitMode.EVENLY,
          saveDefaultSplittingOptions: false,
          isReimbursement: true,
          documents: [],
          notes: note.trim() || undefined,
          recurrenceRule: RecurrenceRule.NONE,
        },
      })
      await Promise.all([
        utils.groups.balances.invalidate(),
        utils.groups.expenses.invalidate(),
        utils.groups.stats.invalidate(),
        utils.groups.activities.invalidate(),
        utils.groups.dashboard.invalidate(),
        utils.friends.invalidate(),
      ])
      toast({
        title: 'Marked as paid',
        description: `${getParticipant(reimbursement.from)?.name ?? 'Payer'} paid ${getParticipant(reimbursement.to)?.name ?? 'Recipient'} ${formatCurrency(currency, reimbursement.amount, locale)}.`,
      })
      setPayDialogTarget(null)
    } catch (err) {
      toast({
        title: 'Could not mark as paid',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    }
  }

  return (
    <>
      <div className="text-sm divide-y">
        {reimbursements.map((reimbursement, index) => {
          const fromParticipant = getParticipant(reimbursement.from)
          const toParticipant = getParticipant(reimbursement.to)
          const fromProfile = participantProfiles[reimbursement.from]
          const toProfile = participantProfiles[reimbursement.to]
          const canManage = canManageReimbursement(reimbursement)

          return (
            <div
              className="py-4 flex justify-between items-center gap-3"
              key={index}
              data-testid="reimbursement-row"
              data-from={fromParticipant?.name ?? ''}
              data-to={toParticipant?.name ?? ''}
            >
              <div className="flex flex-col gap-2 items-start min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <UserAvatar
                    name={fromParticipant?.name ?? 'Friend'}
                    avatarUrl={fromProfile?.avatarUrl}
                    size="xs"
                  />
                  <div>
                    {t.rich('owes', {
                      from: fromParticipant?.name ?? '',
                      to: toParticipant?.name ?? '',
                      strong: (chunks) => <strong>{chunks}</strong>,
                    })}
                  </div>
                  <UserAvatar
                    name={toParticipant?.name ?? 'Friend'}
                    avatarUrl={toProfile?.avatarUrl}
                    size="xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {canManage ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-7 px-2.5 text-xs rounded-full gap-1"
                        onClick={() => setPayDialogTarget(reimbursement)}
                      >
                        <QrCode className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                        {toProfile?.upiId ? 'Pay via UPI' : 'Pay / QR'}
                      </Button>
                      <Button variant="link" asChild className="h-auto p-0 text-xs">
                        <Link
                          href={`/groups/${groupId}/expenses/create?reimbursement=yes&from=${reimbursement.from}&to=${reimbursement.to}&amount=${reimbursement.amount}`}
                        >
                          {t('markAsPaid')}
                        </Link>
                      </Button>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Member / admin only
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground rounded-full"
                    onClick={() => handleRemind(reimbursement)}
                  >
                    <Bell className="h-3 w-3 mr-1" />
                    Remind
                  </Button>
                </div>
              </div>
              <div className="font-bold text-teal-600 dark:text-teal-400 tabular-nums shrink-0">
                {formatCurrency(currency, reimbursement.amount, locale)}
              </div>
            </div>
          )
        })}
      </div>

      <Dialog
        open={Boolean(payDialogTarget)}
        onOpenChange={(open) => {
          if (!open) setPayDialogTarget(null)
        }}
      >
        <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pay &amp; Mark as Paid</DialogTitle>
            <DialogDescription>
              Scan the UPI QR code or copy the UPI ID to send money, then confirm
              payment below.
            </DialogDescription>
          </DialogHeader>
          {payDialogTarget && (
            <UpiPaymentCard
              recipientName={getParticipant(payDialogTarget.to)?.name ?? 'Friend'}
              recipientAvatarUrl={participantProfiles[payDialogTarget.to]?.avatarUrl}
              recipientUpiId={participantProfiles[payDialogTarget.to]?.upiId}
              amountMinorUnits={payDialogTarget.amount}
              currency={currency}
              groupName={groupName}
              isCurrentUserRecipient={
                Boolean(currentUserId) &&
                getParticipant(payDialogTarget.to)?.userId === currentUserId
              }
              canMarkAsPaid={canManageReimbursement(payDialogTarget)}
              isSubmitting={createExpense.isPending}
              onMarkAsPaid={(note) => handleMarkAsPaid(payDialogTarget, note)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
