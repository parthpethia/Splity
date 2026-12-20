'use client'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/components/ui/use-toast'
import { UpiPaymentCard } from '@/components/upi-payment-card'
import { UserAvatar } from '@/components/user-avatar'
import { Participant, RecurrenceRule, SplitMode } from '@/generated/prisma/browser'
import { Reimbursement } from '@/lib/balances'
import { Currency } from '@/lib/currency'
import { amountAsMinorUnits, formatAmountAsDecimal, formatCurrency } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  HandCoins,
  Loader2,
  QrCode,
} from 'lucide-react'
import { useLocale } from 'next-intl'
import { useState } from 'react'

export type ParticipantProfileMap = Record<
  string,
  { avatarUrl: string | null; upiId: string | null }
>

function getTodayUtcDate() {
  const now = new Date()
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
}

function canUserSettleBetween(
  participants: Participant[],
  currentUserId: string | null | undefined,
  isAdmin: boolean,
  from: string,
  to: string,
): boolean {
  if (isAdmin) return true
  if (!currentUserId) return false
  return participants.some(
    (p) => p.userId === currentUserId && (p.id === from || p.id === to),
  )
}

export function SettleUpDialog({
  groupId,
  groupName,
  participants,
  reimbursements,
  currency,
  activeParticipantId,
  isAdmin = false,
  currentUserId = null,
  participantProfiles = {},
  triggerLabel = 'Settle up',
  triggerVariant = 'default',
  triggerSize = 'sm',
}: {
  groupId: string
  groupName: string
  participants: Participant[]
  reimbursements: Reimbursement[]
  currency: Currency
  activeParticipantId?: string | null
  isAdmin?: boolean
  currentUserId?: string | null
  participantProfiles?: ParticipantProfileMap
  triggerLabel?: string
  triggerVariant?: 'default' | 'outline' | 'secondary'
  triggerSize?: 'sm' | 'default'
}) {
  const canSettleBetween = (from: string, to: string) =>
    canUserSettleBetween(participants, currentUserId, isAdmin, from, to)

  const defaultReimbursement =
    reimbursements.find((r) => canSettleBetween(r.from, r.to)) ??
    reimbursements[0]

  const firstMyParticipant = currentUserId
    ? participants.find((p) => p.userId === currentUserId)
    : undefined

  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'suggested' | 'custom'>('suggested')
  const [payingTarget, setPayingTarget] = useState<Reimbursement | null>(null)
  const [showCustomUpiQr, setShowCustomUpiQr] = useState(false)
  const [fromId, setFromId] = useState(
    defaultReimbursement?.from ??
      firstMyParticipant?.id ??
      participants[0]?.id ??
      '',
  )
  const [toId, setToId] = useState(
    defaultReimbursement?.to ??
      participants.find(
        (p) => p.id !== (firstMyParticipant?.id ?? participants[0]?.id),
      )?.id ??
      participants[0]?.id ??
      '',
  )
  const [amountStr, setAmountStr] = useState(
    defaultReimbursement
      ? formatAmountAsDecimal(defaultReimbursement.amount, currency)
      : '',
  )
  const [paymentNote, setPaymentNote] = useState('')
  const [recordingIndex, setRecordingIndex] = useState<number | null>(null)

  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const createExpense = trpc.groups.expenses.create.useMutation()

  const getParticipant = (id: string) => participants.find((p) => p.id === id)
  const getParticipantName = (id: string) => getParticipant(id)?.name ?? 'Someone'
  const getProfile = (id: string) => participantProfiles[id]

  const recordPayment = async (
    from: string,
    to: string,
    amountMinorUnits: number,
    note?: string,
    index?: number,
  ) => {
    if (from === to || amountMinorUnits <= 0) {
      toast({
        title: 'Invalid settlement',
        description: 'Select two different participants and a positive amount.',
        variant: 'destructive',
      })
      return
    }
    if (index !== undefined) setRecordingIndex(index)
    try {
      const todayUtc = getTodayUtcDate()
      await createExpense.mutateAsync({
        groupId,
        participantId: activeParticipantId ?? undefined,
        expenseFormValues: {
          title: 'Settlement payment',
          expenseDate: todayUtc,
          amount: amountMinorUnits,
          category: 1,
          paidBy: from,
          paidFor: [{ participant: to, shares: 1 }],
          splitMode: SplitMode.EVENLY,
          saveDefaultSplittingOptions: false,
          isReimbursement: true,
          documents: [],
          notes: note?.trim() || undefined,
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
        title: 'Payment recorded',
        description: `${getParticipantName(from)} paid ${getParticipantName(to)} ${formatCurrency(currency, amountMinorUnits, locale)}.`,
      })
      setPaymentNote('')
      setPayingTarget(null)
      setOpen(false)
    } catch (err) {
      toast({
        title: 'Could not record payment',
        description:
          err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      })
    } finally {
      setRecordingIndex(null)
    }
  }

  const sendReminder = async (r: Reimbursement) => {
    const formatted = formatCurrency(currency, r.amount, locale)
    const fromName = getParticipantName(r.from)
    const toName = getParticipantName(r.to)
    const toUpi = getProfile(r.to)?.upiId
    const shareUrl = `${window.location.origin}/groups/${groupId}/balances`
    const upiLine = toUpi ? ` UPI ID: ${toUpi}.` : ''
    const message = `Hi ${fromName}, friendly reminder from Splitsy: you owe ${toName} ${formatted} in "${groupName}".${upiLine} View & settle up here: ${shareUrl}`

    try {
      if (navigator.share) {
        await navigator.share({
          title: `Splitsy reminder · ${groupName}`,
          text: message,
          url: shareUrl,
        })
        return
      }
    } catch {
      // Fall back to clipboard if share sheet dismissed/unsupported
    }

    try {
      await navigator.clipboard.writeText(message)
      toast({
        title: 'Reminder copied',
        description: `Copied reminder for ${fromName} (${formatted}).`,
      })
    } catch {
      toast({
        title: 'Reminder message',
        description: message,
      })
    }
  }

  const customAmountMinor = amountAsMinorUnits(Number(amountStr) || 0, currency)
  const customRecipient = getParticipant(toId)
  const customRecipientProfile = getProfile(toId)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setPayingTarget(null)
          setShowCustomUpiQr(false)
        } else if (reimbursements.length === 0) {
          setMode('custom')
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant={triggerVariant}
          size={triggerSize}
          className="gap-1.5 rounded-full"
        >
          <HandCoins className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {payingTarget ? 'Pay via UPI & Mark as Paid' : 'Settle up'}
          </DialogTitle>
          <DialogDescription>
            {payingTarget
              ? 'Scan the QR code or copy the UPI ID to pay, then mark it as paid.'
              : `Record a payment in ${groupName} or send a friendly reminder.`}
          </DialogDescription>
        </DialogHeader>

        {payingTarget ? (
          <div className="space-y-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-2 h-8 gap-1 text-xs"
              onClick={() => setPayingTarget(null)}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to settlements
            </Button>
            <UpiPaymentCard
              recipientName={getParticipantName(payingTarget.to)}
              recipientAvatarUrl={getProfile(payingTarget.to)?.avatarUrl}
              recipientUpiId={getProfile(payingTarget.to)?.upiId}
              amountMinorUnits={payingTarget.amount}
              currency={currency}
              groupName={groupName}
              isCurrentUserRecipient={
                Boolean(currentUserId) &&
                getParticipant(payingTarget.to)?.userId === currentUserId
              }
              canMarkAsPaid={canSettleBetween(payingTarget.from, payingTarget.to)}
              isSubmitting={createExpense.isPending}
              onMarkAsPaid={(note) =>
                recordPayment(
                  payingTarget.from,
                  payingTarget.to,
                  payingTarget.amount,
                  note,
                )
              }
            />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted p-1">
              <Button
                type="button"
                size="sm"
                variant={mode === 'suggested' ? 'default' : 'ghost'}
                className="rounded-lg"
                onClick={() => setMode('suggested')}
              >
                Suggested ({reimbursements.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mode === 'custom' ? 'default' : 'ghost'}
                className="rounded-lg"
                onClick={() => setMode('custom')}
              >
                Custom payment
              </Button>
            </div>

            {mode === 'suggested' ? (
              reimbursements.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground space-y-2">
                  <Check className="h-8 w-8 text-teal-600 dark:text-teal-400 mx-auto" />
                  <p>Everyone in this group is all settled up!</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
                  {reimbursements.map((r, index) => {
                    const fromProfile = getProfile(r.from)
                    const toProfile = getProfile(r.to)
                    const hasUpi = Boolean(toProfile?.upiId)
                    return (
                      <div
                        key={`${r.from}-${r.to}-${index}`}
                        className="flex flex-col gap-3 rounded-2xl border p-3.5 bg-card/60"
                      >
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <div className="flex items-center gap-2 min-w-0">
                            <UserAvatar
                              name={getParticipantName(r.from)}
                              avatarUrl={fromProfile?.avatarUrl}
                              size="sm"
                            />
                            <span className="font-medium truncate">
                              {getParticipantName(r.from)}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <UserAvatar
                              name={getParticipantName(r.to)}
                              avatarUrl={toProfile?.avatarUrl}
                              size="sm"
                            />
                            <span className="font-medium truncate">
                              {getParticipantName(r.to)}
                            </span>
                          </div>
                          <div className="text-teal-600 dark:text-teal-400 font-bold tabular-nums shrink-0">
                            {formatCurrency(currency, r.amount, locale)}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-full text-xs"
                            onClick={() => sendReminder(r)}
                            title="Send reminder"
                          >
                            <Bell className="h-3.5 w-3.5 mr-1" />
                            Remind
                          </Button>
                          {canSettleBetween(r.from, r.to) ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                className="h-8 rounded-full text-xs gap-1"
                                onClick={() => setPayingTarget(r)}
                              >
                                <QrCode className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                                {hasUpi ? 'Pay UPI QR' : 'Pay / QR'}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                className="h-8 rounded-full text-xs"
                                disabled={createExpense.isPending}
                                onClick={() =>
                                  recordPayment(
                                    r.from,
                                    r.to,
                                    r.amount,
                                    undefined,
                                    index,
                                  )
                                }
                              >
                                {recordingIndex === index ? (
                                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5 mr-1" />
                                )}
                                Mark paid
                              </Button>
                            </>
                          ) : (
                            <span className="text-xs text-muted-foreground px-1">
                              Member / admin only
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            ) : (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  const minor = amountAsMinorUnits(
                    Number(amountStr) || 0,
                    currency,
                  )
                  void recordPayment(fromId, toId, minor, paymentNote)
                }}
              >
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Paid by</Label>
                    <Select value={fromId} onValueChange={setFromId}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {participants.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Paid to</Label>
                    <Select value={toId} onValueChange={setToId}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {participants.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="settle-amount">
                    Amount ({currency.symbol})
                  </Label>
                  <Input
                    id="settle-amount"
                    type="number"
                    step={10 ** -currency.decimal_digits}
                    min={0.01}
                    placeholder="0.00"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    required
                  />
                </div>

                {customRecipient && fromId !== toId && (
                  <div className="space-y-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full rounded-full gap-1.5 text-xs"
                      onClick={() => setShowCustomUpiQr((prev) => !prev)}
                    >
                      <QrCode className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                      {showCustomUpiQr
                        ? 'Hide UPI QR & Copy'
                        : customRecipientProfile?.upiId
                          ? `Show ${customRecipient.name}'s UPI QR & Copy ID`
                          : `Pay ${customRecipient.name} via UPI QR`}
                    </Button>
                    {showCustomUpiQr && (
                      <UpiPaymentCard
                        recipientName={customRecipient.name}
                        recipientAvatarUrl={customRecipientProfile?.avatarUrl}
                        recipientUpiId={customRecipientProfile?.upiId}
                        amountMinorUnits={customAmountMinor}
                        currency={currency}
                        groupName={groupName}
                        isCurrentUserRecipient={
                          Boolean(currentUserId) &&
                          customRecipient.userId === currentUserId
                        }
                      />
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="settle-note">Payment note (optional)</Label>
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {[
                      'UPI · GPay',
                      'UPI · PhonePe',
                      'UPI · Paytm',
                      'Cash',
                      'IMPS / Bank',
                    ].map((method) => (
                      <Button
                        key={method}
                        type="button"
                        size="sm"
                        variant={
                          paymentNote === `Paid via ${method}`
                            ? 'default'
                            : 'outline'
                        }
                        className="h-7 text-xs rounded-full"
                        onClick={() => setPaymentNote(`Paid via ${method}`)}
                      >
                        {method}
                      </Button>
                    ))}
                  </div>
                  <Input
                    id="settle-note"
                    placeholder="e.g. Paid via UPI (GPay / PhonePe), Cash, IMPS"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    maxLength={200}
                  />
                </div>

                {!isAdmin && !canSettleBetween(fromId, toId) && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    You can only record payments where you are the payer or
                    recipient. Group admins can record for any member.
                  </p>
                )}

                <Button
                  type="submit"
                  className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
                  disabled={
                    createExpense.isPending ||
                    fromId === toId ||
                    !canSettleBetween(fromId, toId)
                  }
                >
                  {createExpense.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Mark as Paid &amp; Save
                </Button>
              </form>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
