import {
  archiveGroup,
  deleteRecentGroup,
  starGroup,
  unarchiveGroup,
  unstarGroup,
} from '@/app/groups/recent-groups-helpers'
import { GroupTypeBadge } from '@/components/group-type-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useToast } from '@/components/ui/use-toast'
import { cn, formatCurrency, getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { AppRouterOutput } from '@/trpc/routers/_app'
import { StarFilledIcon } from '@radix-ui/react-icons'
import {
  Calendar,
  MoreHorizontal,
  Plus,
  Receipt,
  Star,
  Users,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type DashboardGroup = AppRouterOutput['groups']['dashboard']['groups'][number]

export function RecentGroupListCard({
  group,
  isStarred,
  isArchived,
  refreshGroupsFromStorage,
}: {
  group: DashboardGroup
  isStarred: boolean
  isArchived: boolean
  refreshGroupsFromStorage: () => void
}) {
  const router = useRouter()
  const locale = useLocale()
  const { toast } = useToast()
  const t = useTranslations('Groups')
  const utils = trpc.useUtils()
  const syncGroup = trpc.groups.sync.useMutation()

  const currency = getCurrencyFromGroup({
    currency: group.currency,
    currencyCode: group.currencyCode,
  })

  return (
    <li key={group.id}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => router.push(`/groups/${group.id}`)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            router.push(`/groups/${group.id}`)
          }
        }}
        className="splitsy-card-interactive w-full p-4 rounded-2xl border bg-card/90 backdrop-blur-sm shadow-sm hover:border-violet-500/45 cursor-pointer flex flex-col gap-3 text-left"
      >
        <div className="flex items-start gap-2 justify-between">
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Link
                href={`/groups/${group.id}`}
                onClick={(e) => e.stopPropagation()}
                className="font-semibold text-base truncate hover:underline"
              >
                {group.name}
              </Link>
              <GroupTypeBadge groupType={group.groupType} />
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              size="sm"
              variant="secondary"
              className="h-7 px-2.5 text-xs rounded-full gap-1 hover:bg-primary hover:text-primary-foreground transition-colors"
              asChild
              onClick={(e) => e.stopPropagation()}
            >
              <Link href={`/groups/${group.id}/expenses/create`}>
                <Plus className="w-3 h-3" />
                Split
              </Link>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title={isStarred ? 'Unstar group' : 'Star group'}
              onClick={async (event) => {
                event.stopPropagation()
                if (isStarred) {
                  unstarGroup(group.id)
                  await syncGroup
                    .mutateAsync({ groupId: group.id, isStarred: false })
                    .catch(() => {})
                } else {
                  starGroup(group.id)
                  unarchiveGroup(group.id)
                  await syncGroup
                    .mutateAsync({
                      groupId: group.id,
                      isStarred: true,
                      isArchived: false,
                    })
                    .catch(() => {})
                }
                await utils.groups.dashboard.invalidate()
                refreshGroupsFromStorage()
              }}
            >
              {isStarred ? (
                <StarFilledIcon className="w-4 h-4 text-orange-400" />
              ) : (
                <Star className="w-4 h-4 text-muted-foreground" />
              )}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                onClick={(e) => e.stopPropagation()}
              >
                <DropdownMenuItem
                  onClick={async () => {
                    if (isArchived) {
                      unarchiveGroup(group.id)
                      await syncGroup
                        .mutateAsync({ groupId: group.id, isArchived: false })
                        .catch(() => {})
                    } else {
                      archiveGroup(group.id)
                      unstarGroup(group.id)
                      await syncGroup
                        .mutateAsync({
                          groupId: group.id,
                          isArchived: true,
                          isStarred: false,
                        })
                        .catch(() => {})
                    }
                    await utils.groups.dashboard.invalidate()
                    refreshGroupsFromStorage()
                  }}
                >
                  {t(isArchived ? 'unarchive' : 'archive')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={async () => {
                    deleteRecentGroup({ id: group.id, name: group.name })
                    await syncGroup
                      .mutateAsync({ groupId: group.id, remove: true })
                      .catch(() => {})
                    await utils.groups.dashboard.invalidate()
                    refreshGroupsFromStorage()
                    toast({
                      title: t('RecentRemovedToast.title'),
                      description: t('RecentRemovedToast.description'),
                    })
                  }}
                >
                  {t('removeRecent')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground pt-1 border-t">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {group.participantCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <Receipt className="w-3.5 h-3.5" />
              {group.expenseCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {new Date(group.createdAt).toLocaleDateString(locale, {
                dateStyle: 'medium',
              })}
            </span>
          </div>

          <div>
            {group.myBalance === null ? (
              <Badge variant="outline" className="text-[11px] font-normal">
                Select yourself
              </Badge>
            ) : group.myBalance === 0 ? (
              <span className="text-muted-foreground font-medium">
                Settled up
              </span>
            ) : (
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  group.myBalance > 0
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-rose-600 dark:text-rose-400',
                )}
              >
                {group.myBalance > 0 ? 'you are owed ' : 'you owe '}
                {formatCurrency(currency, Math.abs(group.myBalance), locale)}
              </span>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}
