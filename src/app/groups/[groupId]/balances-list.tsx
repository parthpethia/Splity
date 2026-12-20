import { type ParticipantProfileMap } from '@/components/settle-up-dialog'
import { UserAvatar } from '@/components/user-avatar'
import { Participant } from '@/generated/prisma/browser'
import { Balances } from '@/lib/balances'
import { Currency } from '@/lib/currency'
import { cn, formatCurrency } from '@/lib/utils'
import { useLocale } from 'next-intl'

type Props = {
  balances: Balances
  participants: Participant[]
  currency: Currency
  participantProfiles?: ParticipantProfileMap
}

export function BalancesList({
  balances,
  participants,
  currency,
  participantProfiles = {},
}: Props) {
  const locale = useLocale()
  const maxBalance = Math.max(
    1,
    ...Object.values(balances).map((b) => Math.abs(b.total)),
  )

  return (
    <div className="text-sm">
      {participants.map((participant) => {
        const balance = balances[participant.id]?.total ?? 0
        const isLeft = balance >= 0
        const profile = participantProfiles[participant.id]
        return (
          <div
            key={participant.id}
            data-testid="balance-row"
            data-participant={participant.name}
            className={cn('flex items-center', isLeft || 'flex-row-reverse')}
          >
            <div
              className={cn(
                'w-1/2 p-2 flex items-center gap-2 min-w-0',
                isLeft ? 'justify-end text-right' : 'justify-start text-left',
              )}
            >
              {!isLeft && (
                <UserAvatar
                  name={participant.name}
                  avatarUrl={profile?.avatarUrl}
                  size="xs"
                />
              )}
              <span className="truncate font-medium">{participant.name}</span>
              {isLeft && (
                <UserAvatar
                  name={participant.name}
                  avatarUrl={profile?.avatarUrl}
                  size="xs"
                />
              )}
            </div>
            <div className={cn('w-1/2 relative h-9', isLeft || 'text-right')}>
              <div className="absolute inset-0 p-2 z-20 tabular-nums font-medium">
                {formatCurrency(currency, balance, locale)}
              </div>
              {balance !== 0 && (
                <div
                  className={cn(
                    'absolute top-1 h-7 z-10 transition-all duration-300',
                    isLeft
                      ? 'bg-teal-500/20 dark:bg-teal-500/30 left-0 rounded-r-lg border border-teal-500/35'
                      : 'bg-rose-500/20 dark:bg-rose-500/30 right-0 rounded-l-lg border border-rose-500/35',
                  )}
                  style={{
                    width: (Math.abs(balance) / maxBalance) * 100 + '%',
                  }}
                ></div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
