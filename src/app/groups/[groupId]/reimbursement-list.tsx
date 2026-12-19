'use client'

import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/use-toast'
import { Participant } from '@/generated/prisma/browser'
import { Reimbursement } from '@/lib/balances'
import { Currency } from '@/lib/currency'
import { formatCurrency } from '@/lib/utils'
import { Bell } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'

type Props = {
  reimbursements: Reimbursement[]
  participants: Participant[]
  currency: Currency
  groupId: string
  groupName?: string
  isAdmin?: boolean
  currentUserId?: string | null
}

export function ReimbursementList({
  reimbursements,
  participants,
  currency,
  groupId,
  groupName = 'group',
  isAdmin = false,
  currentUserId = null,
}: Props) {
  const locale = useLocale()
  const t = useTranslations('Balances.Reimbursements')
  const { toast } = useToast()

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
    const formatted = formatCurrency(currency, reimbursement.amount, locale)
    const shareUrl = `${window.location.origin}/groups/${groupId}/balances`
    const msg = `Hi ${fromName}, friendly reminder from Splitsy: you owe ${toName} ${formatted} in "${groupName}". View & settle up: ${shareUrl}`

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

  return (
    <div className="text-sm divide-y">
      {reimbursements.map((reimbursement, index) => (
        <div
          className="py-4 flex justify-between items-center gap-2"
          key={index}
          data-testid="reimbursement-row"
          data-from={getParticipant(reimbursement.from)?.name ?? ''}
          data-to={getParticipant(reimbursement.to)?.name ?? ''}
        >
          <div className="flex flex-col gap-1 items-start sm:flex-row sm:items-baseline sm:gap-3">
            <div>
              {t.rich('owes', {
                from: getParticipant(reimbursement.from)?.name ?? '',
                to: getParticipant(reimbursement.to)?.name ?? '',
                strong: (chunks) => <strong>{chunks}</strong>,
              })}
            </div>
            <div className="flex items-center gap-2">
              {canManageReimbursement(reimbursement) ? (
                <Button variant="link" asChild className="h-auto p-0">
                  <Link
                    href={`/groups/${groupId}/expenses/create?reimbursement=yes&from=${reimbursement.from}&to=${reimbursement.to}&amount=${reimbursement.amount}`}
                  >
                    {t('markAsPaid')}
                  </Link>
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Member / admin only
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={() => handleRemind(reimbursement)}
              >
                <Bell className="h-3 w-3 mr-1" />
                Remind
              </Button>
            </div>
          </div>
          <div className="font-semibold tabular-nums shrink-0">
            {formatCurrency(currency, reimbursement.amount, locale)}
          </div>
        </div>
      ))}
    </div>
  )
}
