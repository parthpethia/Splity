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
import { Participant, RecurrenceRule, SplitMode } from '@/generated/prisma/browser'
import { Reimbursement } from '@/lib/balances'
import { Currency } from '@/lib/currency'
import { amountAsMinorUnits, formatAmountAsDecimal, formatCurrency } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { ArrowRight, Bell, Check, HandCoins, Loader2 } from 'lucide-react'
import { useLocale } from 'next-intl'
import { useState } from 'react'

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
  triggerLabel?: string
  triggerVariant?: 'default' | 'outline' | 'secondary'
  triggerSize?: 'sm' | 'default'
}) {
  const canSettleBetween = (from: string, to: string) =>
    canUserSettleBetween(participants, currentUserId, isAdmin, from, to)

  const defaultReimbursement =
    reimbursements.find((r) =>
      canUserSettleBetween(participants, currentUserId, isAdmin, r.from, r.to),
    ) ?? reimbursements[0]

  const firstMyParticipant = currentUserId
    ? participants.find((p) => p.userId === currentUserId)
    : undefined

  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'suggested' | 'custom'>('suggested')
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

  const getParticipantName = (id: string) =>
    participants.find((p) => p.id === id)?.name ?? 'Someone'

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
    const shareUrl = `${window.location.origin}/groups/${groupId}/balances`
    const message = `Hi ${fromName}, friendly reminder from Splitsy: you owe ${toName} ${formatted} in "${groupName}". View & settle up here: ${shareUrl}`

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

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next && reimbursements.length === 0) {
          setMode('custom')
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant={triggerVariant} size={triggerSize} className="gap-1.5">
          <HandCoins className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Settle up</DialogTitle>
          <DialogDescription>
            Record a payment in {groupName} or send a friendly reminder.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-muted p-1">
          <Button
            type="button"
            size="sm"
            variant={mode === 'suggested' ? 'default' : 'ghost'}
            onClick={() => setMode('suggested')}
          >
            Suggested ({reimbursements.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === 'custom' ? 'default' : 'ghost'}
            onClick={() => setMode('custom')}
          >
            Custom payment
          </Button>
        </div>

        {mode === 'suggested' ? (
          reimbursements.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground space-y-2">
              <Check className="h-8 w-8 text-emerald-600 mx-auto" />
              <p>Everyone in this group is all settled up!</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
              {reimbursements.map((r, index) => (
                <div
                  key={`${r.from}-${r.to}-${index}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="text-sm">
                    <div className="flex items-center gap-1.5 font-medium">
                      <span>{getParticipantName(r.from)}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{getParticipantName(r.to)}</span>
                    </div>
                    <div className="text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                      {formatCurrency(currency, r.amount, locale)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => sendReminder(r)}
                      title="Send reminder"
                    >
                      <Bell className="h-3.5 w-3.5 mr-1" />
                      Remind
                    </Button>
                    {canSettleBetween(r.from, r.to) ? (
                      <Button
                        type="button"
                        size="sm"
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
                        Record
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground px-1">
                        Member / admin only
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              const minor = amountAsMinorUnits(Number(amountStr) || 0, currency)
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

            <div className="space-y-1.5">
              <Label htmlFor="settle-note">Payment note (optional)</Label>
              <div className="flex flex-wrap gap-1.5 pb-1">
                {['UPI · GPay', 'UPI · PhonePe', 'UPI · Paytm', 'Cash', 'IMPS / Bank'].map(
                  (method) => (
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
                  ),
                )}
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
              className="w-full"
              disabled={
                createExpense.isPending ||
                fromId === toId ||
                !canSettleBetween(fromId, toId)
              }
            >
              {createExpense.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Save settlement
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
