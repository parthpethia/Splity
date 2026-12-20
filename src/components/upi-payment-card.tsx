'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { UserAvatar } from '@/components/user-avatar'
import { Currency } from '@/lib/currency'
import { buildUpiPayUri, isValidUpiId, normalizeUpiId } from '@/lib/upi'
import { cn, formatCurrency } from '@/lib/utils'
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  QrCode,
  Smartphone,
} from 'lucide-react'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'

const PAYMENT_METHODS = [
  'UPI · GPay',
  'UPI · PhonePe',
  'UPI · Paytm',
  'UPI · BHIM',
  'Cash',
]

export function UpiPaymentCard({
  recipientName,
  recipientAvatarUrl,
  recipientUpiId,
  amountMinorUnits,
  currency,
  groupName,
  isCurrentUserRecipient = false,
  canMarkAsPaid = false,
  isSubmitting = false,
  onMarkAsPaid,
}: {
  recipientName: string
  recipientAvatarUrl?: string | null
  recipientUpiId?: string | null
  amountMinorUnits: number
  currency: Currency
  groupName: string
  isCurrentUserRecipient?: boolean
  canMarkAsPaid?: boolean
  isSubmitting?: boolean
  onMarkAsPaid?: (note: string) => Promise<void> | void
}) {
  const locale = useLocale()
  const { toast } = useToast()
  const [manualUpiInput, setManualUpiInput] = useState('')
  const [showManualInput, setShowManualInput] = useState(false)
  const [copied, setCopied] = useState(false)
  const [selectedMethod, setSelectedMethod] = useState(
    recipientUpiId ? 'UPI · GPay' : 'Cash',
  )
  const [customNote, setCustomNote] = useState('')

  const savedUpi = normalizeUpiId(recipientUpiId)
  const manualUpi = normalizeUpiId(manualUpiInput)
  const activeUpiId =
    savedUpi ?? (manualUpi && isValidUpiId(manualUpi) ? manualUpi : null)

  const isInr = currency.code === 'INR' || currency.symbol === '₹'
  const formattedAmount = formatCurrency(
    currency,
    Math.abs(amountMinorUnits),
    locale,
  )

  const upiUri = activeUpiId
    ? buildUpiPayUri({
        upiId: activeUpiId,
        payeeName: recipientName,
        amountMinorUnits,
        currency,
        note: `Splitsy ${groupName}`,
      })
    : null

  const handleCopyUpi = async () => {
    if (!activeUpiId) return
    try {
      await navigator.clipboard.writeText(activeUpiId)
      setCopied(true)
      toast({
        title: 'UPI ID copied',
        description: `${activeUpiId} copied — paste it in your UPI app to pay ${formattedAmount}.`,
      })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({
        title: 'UPI ID',
        description: activeUpiId,
      })
    }
  }

  const resolvedNote =
    customNote.trim() ||
    (selectedMethod ? `Paid via ${selectedMethod}` : 'Paid via UPI')

  return (
    <div className="space-y-4">
      {/* Recipient + Amount Summary */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border bg-gradient-to-r from-violet-500/8 via-card to-teal-500/8 p-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <UserAvatar
            name={recipientName}
            avatarUrl={recipientAvatarUrl}
            size="md"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Pay to
            </p>
            <p className="font-bold text-sm truncate">{recipientName}</p>
          </div>
        </div>
        {amountMinorUnits > 0 && (
          <div className="text-right shrink-0">
            <p className="text-[11px] text-muted-foreground">Amount</p>
            <p className="text-lg font-extrabold text-teal-600 dark:text-teal-400 tabular-nums">
              {formattedAmount}
            </p>
          </div>
        )}
      </div>

      {/* UPI QR + Copy Section */}
      {activeUpiId && upiUri ? (
        <div className="rounded-2xl border border-violet-500/20 bg-muted/25 p-4 space-y-3">
          <div className="flex flex-col items-center gap-3">
            <div className="rounded-2xl bg-white p-3 shadow-sm border">
              <QRCodeSVG
                value={upiUri}
                size={168}
                level="M"
                marginSize={2}
                bgColor="#ffffff"
                fgColor="#0f172a"
              />
            </div>
            <div className="text-center space-y-0.5">
              <p className="text-xs font-semibold flex items-center justify-center gap-1.5 text-violet-700 dark:text-violet-300">
                <QrCode className="h-3.5 w-3.5" />
                Scan with GPay, PhonePe, Paytm, or BHIM
              </p>
              {!isInr && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Group currency is {currency.code || currency.symbol} — enter the
                  INR equivalent in your UPI app.
                </p>
              )}
            </div>
          </div>

          {/* Copy UPI ID Row */}
          <div className="flex items-center gap-2 rounded-xl border bg-background px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                UPI ID
              </p>
              <p className="font-mono text-xs sm:text-sm font-medium truncate">
                {activeUpiId}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-8 rounded-full gap-1.5 shrink-0"
              onClick={handleCopyUpi}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy ID
                </>
              )}
            </Button>
          </div>

          {/* Direct UPI App Intent Button */}
          <Button
            asChild
            variant="outline"
            className="w-full rounded-full gap-2 border-violet-500/30 hover:bg-violet-500/10"
          >
            <a href={upiUri}>
              <Smartphone className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              Open UPI App to Pay {amountMinorUnits > 0 ? formattedAmount : ''}
              <ExternalLink className="h-3.5 w-3.5 opacity-70" />
            </a>
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed bg-muted/25 p-4 space-y-2.5 text-sm">
          <p className="font-medium text-foreground">
            {isCurrentUserRecipient
              ? "You haven't added your UPI ID yet."
              : `${recipientName} hasn't added a UPI ID yet.`}
          </p>
          <p className="text-xs text-muted-foreground">
            {isCurrentUserRecipient
              ? 'Add your UPI ID in Account Settings so friends automatically get your QR code and copyable ID.'
              : 'You can still pay via cash/bank transfer, or paste their UPI ID below to generate a QR code right now.'}
          </p>
          {isCurrentUserRecipient ? (
            <Button asChild size="sm" variant="secondary" className="rounded-full">
              <Link href="/account">Set My UPI ID in Account</Link>
            </Button>
          ) : (
            <div className="space-y-2">
              {!showManualInput ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-full text-xs h-8"
                  onClick={() => setShowManualInput(true)}
                >
                  <QrCode className="h-3.5 w-3.5 mr-1.5" />
                  Enter {recipientName}&apos;s UPI ID manually
                </Button>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="manual-upi" className="text-xs">
                    Paste {recipientName}&apos;s UPI ID
                  </Label>
                  <Input
                    id="manual-upi"
                    placeholder="e.g. name@okicici"
                    value={manualUpiInput}
                    onChange={(e) => setManualUpiInput(e.target.value)}
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                  {manualUpi && !isValidUpiId(manualUpi) && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">
                      Enter a valid UPI ID format like name@okicici.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Mark as Paid */}
      {onMarkAsPaid && canMarkAsPaid && amountMinorUnits > 0 && (
        <div className="space-y-2.5 border-t pt-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Paid already? Mark as settled
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setSelectedMethod(method)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-xs font-medium border transition-all cursor-pointer',
                  selectedMethod === method
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                {method}
              </button>
            ))}
          </div>
          <Input
            placeholder="Optional note (e.g. UTR / ref or cash)"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            maxLength={200}
            className="h-9 text-xs"
          />
          <Button
            type="button"
            className="w-full rounded-full splitsy-btn-gradient border-0 text-white"
            disabled={isSubmitting}
            onClick={() => onMarkAsPaid(resolvedNote)}
          >
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Check className="mr-2 h-4 w-4" />
            )}
            I&apos;ve Paid {formattedAmount} — Mark as Paid
          </Button>
        </div>
      )}
    </div>
  )
}
