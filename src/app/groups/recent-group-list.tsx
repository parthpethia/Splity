'use client'

import { AddGroupByUrlButton } from '@/app/groups/add-group-by-url-button'
import {
  getArchivedGroups,
  getRecentGroups,
  getStarredGroups,
  RecentGroups,
  saveRecentGroup,
} from '@/app/groups/recent-groups-helpers'
import { AddFriendDialog } from '@/components/add-friend-dialog'
import { QuickExpenseDialog } from '@/components/quick-expense-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MAX_GROUPS_PER_QUERY } from '@/lib/group-query-limits'
import { cn, formatCurrency, formatDate, getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { AppRouterOutput } from '@/trpc/routers/_app'
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  FolderPlus,
  Loader2,
  Scale,
  User,
  Users,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { RecentGroupListCard } from './recent-group-list-card'

type DashboardGroup = AppRouterOutput['groups']['dashboard']['groups'][number]

export function RecentGroupList() {
  const [localGroups, setLocalGroups] = useState<RecentGroups | null>(null)
  const [starredLocal, setStarredLocal] = useState<string[]>([])
  const [archivedLocal, setArchivedLocal] = useState<string[]>([])

  const loadLocal = useCallback(() => {
    setLocalGroups(getRecentGroups())
    setStarredLocal(getStarredGroups())
    setArchivedLocal(getArchivedGroups())
  }, [])

  useEffect(() => {
    loadLocal()
  }, [loadLocal])

  if (localGroups === null) return null

  return (
    <SplityDashboard
      localGroups={localGroups}
      starredLocal={starredLocal}
      archivedLocal={archivedLocal}
      refreshGroupsFromStorage={loadLocal}
    />
  )
}

function SplityDashboard({
  localGroups,
  starredLocal,
  archivedLocal,
  refreshGroupsFromStorage,
}: {
  localGroups: RecentGroups
  starredLocal: string[]
  archivedLocal: string[]
  refreshGroupsFromStorage: () => void
}) {
  const t = useTranslations('Groups')
  const locale = useLocale()
  const extraGroupIds = useMemo(
    () => localGroups.map((g) => g.id).slice(0, MAX_GROUPS_PER_QUERY),
    [localGroups],
  )

  const {
    data: dashboardData,
    isLoading,
    isError,
    refetch,
  } = trpc.groups.dashboard.useQuery({ extraGroupIds })

  const {
    data: friendsData,
    isLoading: friendsLoading,
    isError: friendsError,
    refetch: refetchFriends,
  } = trpc.friends.list.useQuery()

  const {
    data: activityData,
    isLoading: activityLoading,
    isError: activityError,
    refetch: refetchActivities,
  } = trpc.groups.allActivities.useQuery({ limit: 30 })

  const groups = useMemo(
    () => dashboardData?.groups ?? [],
    [dashboardData?.groups],
  )
  const friends = useMemo(
    () => friendsData?.friends ?? [],
    [friendsData?.friends],
  )

  // Sync discovered DB groups to localStorage for quick offline/legacy access
  useEffect(() => {
    for (const g of groups) {
      saveRecentGroup({ id: g.id, name: g.name })
      if (g.myParticipantId) {
        localStorage.setItem(`${g.id}-activeUser`, g.myParticipantId)
      }
    }
  }, [groups])

  // Aggregate total balances across groups + direct friend balances by currency
  const balanceSummary = useMemo(() => {
    const byCurrency = new Map<
      string,
      {
        currency: ReturnType<typeof getCurrencyFromGroup>
        owedToYou: number
        youOwe: number
        net: number
      }
    >()

    const addAmount = (
      currencySymbol: string,
      currencyCode: string | null,
      amount: number,
    ) => {
      if (amount === 0) return
      const currency = getCurrencyFromGroup({
        currency: currencySymbol,
        currencyCode,
      })
      const key = currency.code || `custom:${currency.symbol}`
      const bucket = byCurrency.get(key) ?? {
        currency,
        owedToYou: 0,
        youOwe: 0,
        net: 0,
      }
      if (amount > 0) bucket.owedToYou += amount
      else bucket.youOwe += Math.abs(amount)
      bucket.net += amount
      byCurrency.set(key, bucket)
    }

    for (const g of groups) {
      if (g.myBalance !== null) {
        addAmount(g.currency, g.currencyCode, g.myBalance)
      }
    }

    // Add direct 1-on-1 friend balances (shared group balances are already in groups above)
    for (const f of friends) {
      for (const b of f.balances) {
        if (f.directGroupId) {
          addAmount(b.currency, b.currencyCode, b.amount)
        }
      }
    }

    return [...byCurrency.values()]
  }, [groups, friends])

  const { starredGroups, activeGroups, archivedGroups } = useMemo(() => {
    const starred: DashboardGroup[] = []
    const active: DashboardGroup[] = []
    const archived: DashboardGroup[] = []
    for (const g of groups) {
      const isStarred = g.isStarred || starredLocal.includes(g.id)
      const isArchived = g.isArchived || archivedLocal.includes(g.id)
      if (isStarred) starred.push(g)
      else if (isArchived) archived.push(g)
      else active.push(g)
    }
    return {
      starredGroups: starred,
      activeGroups: active,
      archivedGroups: archived,
    }
  }, [groups, starredLocal, archivedLocal])

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-2xl tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Track shared bills, split equally with friends &amp; family, and
            settle up for free.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <QuickExpenseDialog groups={groups} friends={friends} />
          <AddFriendDialog />
          <Button
            asChild
            size="sm"
            variant="secondary"
            className="gap-1.5 rounded-full"
          >
            <Link href="/groups/create">
              <FolderPlus className="h-4 w-4" />
              New group
            </Link>
          </Button>
          <AddGroupByUrlButton reload={refreshGroupsFromStorage} />
        </div>
      </div>

      {/* Overall Balance Banner (Futuristic Splitwise-style 3-card summary) */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="rounded-2xl border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-card to-teal-500/5 shadow-sm">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Scale className="h-3.5 w-3.5 text-emerald-600" />
              Total balance
            </div>
            {isLoading ? (
              <Skeleton className="h-6 w-24" />
            ) : balanceSummary.length === 0 ? (
              <p className="text-lg font-bold text-muted-foreground">
                All settled up
              </p>
            ) : (
              <div className="space-y-0.5">
                {balanceSummary.map((b) => (
                  <p
                    key={b.currency.code || b.currency.symbol}
                    className={cn(
                      'text-xl font-extrabold tabular-nums',
                      b.net > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : b.net < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-muted-foreground',
                    )}
                  >
                    {b.net > 0 ? '+' : b.net < 0 ? '-' : ''}
                    {formatCurrency(b.currency, Math.abs(b.net), locale)}
                  </p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl bg-card/85 backdrop-blur-sm">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
              You are owed
            </div>
            {isLoading ? (
              <Skeleton className="h-6 w-24" />
            ) : balanceSummary.every((b) => b.owedToYou === 0) ? (
              <p className="text-xl font-bold text-muted-foreground">₹0</p>
            ) : (
              <div className="space-y-0.5">
                {balanceSummary
                  .filter((b) => b.owedToYou > 0)
                  .map((b) => (
                    <p
                      key={b.currency.code || b.currency.symbol}
                      className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums"
                    >
                      {formatCurrency(b.currency, b.owedToYou, locale)}
                    </p>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl bg-card/85 backdrop-blur-sm">
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <ArrowUpRight className="h-3.5 w-3.5 text-rose-600" />
              You owe
            </div>
            {isLoading ? (
              <Skeleton className="h-6 w-24" />
            ) : balanceSummary.every((b) => b.youOwe === 0) ? (
              <p className="text-xl font-bold text-muted-foreground">₹0</p>
            ) : (
              <div className="space-y-0.5">
                {balanceSummary
                  .filter((b) => b.youOwe > 0)
                  .map((b) => (
                    <p
                      key={b.currency.code || b.currency.symbol}
                      className="text-xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums"
                    >
                      {formatCurrency(b.currency, b.youOwe, locale)}
                    </p>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Dashboard Tabs: Groups | Friends | Recent Activity */}
      <Tabs defaultValue="groups" className="space-y-4">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="groups" className="gap-1.5">
            <Users className="h-4 w-4" />
            Groups ({groups.length})
          </TabsTrigger>
          <TabsTrigger value="friends" className="gap-1.5">
            <User className="h-4 w-4" />
            Friends ({friends.length})
          </TabsTrigger>
          <TabsTrigger value="activity" className="gap-1.5">
            <Activity className="h-4 w-4" />
            Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value="groups" className="space-y-4">
          {isError ? (
            <Card>
              <CardContent className="p-6 text-sm space-y-2">
                <p>{t('loadError')}</p>
                <Button variant="secondary" onClick={() => refetch()}>
                  {t('retry')}
                </Button>
              </CardContent>
            </Card>
          ) : isLoading ? (
            <div className="flex items-center text-sm text-muted-foreground py-6">
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t('loadingRecent')}
            </div>
          ) : groups.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm space-y-3">
                <p className="text-muted-foreground">
                  {t('NoRecent.description')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link href="/groups/create">{t('createGroup')}</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {starredGroups.length > 0 && (
                <div>
                  <h2 className="text-sm font-semibold text-muted-foreground mb-2">
                    {t('starred')}
                  </h2>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {starredGroups.map((group) => (
                      <RecentGroupListCard
                        key={group.id}
                        group={group}
                        isStarred
                        isArchived={false}
                        refreshGroupsFromStorage={refreshGroupsFromStorage}
                      />
                    ))}
                  </ul>
                </div>
              )}

              {activeGroups.length > 0 && (
                <div>
                  <h2 className="text-sm font-semibold text-muted-foreground mb-2">
                    Your groups
                  </h2>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {activeGroups.map((group) => (
                      <RecentGroupListCard
                        key={group.id}
                        group={group}
                        isStarred={false}
                        isArchived={false}
                        refreshGroupsFromStorage={refreshGroupsFromStorage}
                      />
                    ))}
                  </ul>
                </div>
              )}

              {archivedGroups.length > 0 && (
                <div className="opacity-65">
                  <h2 className="text-sm font-semibold text-muted-foreground mb-2">
                    {t('archived')}
                  </h2>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {archivedGroups.map((group) => (
                      <RecentGroupListCard
                        key={group.id}
                        group={group}
                        isStarred={false}
                        isArchived
                        refreshGroupsFromStorage={refreshGroupsFromStorage}
                      />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="friends" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Split 1-on-1 expenses with friends and family or view combined
              shared balances.
            </p>
            <Button asChild variant="link" size="sm">
              <Link href="/friends">Manage all friends</Link>
            </Button>
          </div>
          {friendsError ? (
            <Card>
              <CardContent className="p-6 text-sm space-y-2">
                <p>Could not load your friends list. Please try again.</p>
                <Button variant="secondary" onClick={() => refetchFriends()}>
                  {t('retry')}
                </Button>
              </CardContent>
            </Card>
          ) : friendsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : friends.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm space-y-3">
                <p className="text-muted-foreground">
                  You haven&apos;t added any friends yet. Add friends or family
                  to track 1-on-1 expenses outside of groups!
                </p>
                <AddFriendDialog triggerVariant="default" />
              </CardContent>
            </Card>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {friends.map((friend) => (
                <li key={friend.id}>
                  <Link
                    href={`/friends/${friend.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm hover:border-emerald-400/60 transition-all"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{friend.name}</p>
                      {friend.email && (
                        <p className="text-xs text-muted-foreground truncate">
                          {friend.email}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {friend.balances.length === 0 ? (
                        <span className="text-xs text-muted-foreground">
                          Settled up
                        </span>
                      ) : (
                        <div className="text-right">
                          {friend.balances.map((b) => {
                            const currency = getCurrencyFromGroup({
                              currency: b.currency,
                              currencyCode: b.currencyCode,
                            })
                            return (
                              <p
                                key={currency.code || currency.symbol}
                                className={cn(
                                  'text-sm font-semibold tabular-nums',
                                  b.amount > 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400',
                                )}
                              >
                                {b.amount > 0 ? 'owes you ' : 'you owe '}
                                {formatCurrency(
                                  currency,
                                  Math.abs(b.amount),
                                  locale,
                                )}
                              </p>
                            )
                          })}
                        </div>
                      )}
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="activity" className="space-y-3">
          {activityError ? (
            <Card>
              <CardContent className="p-6 text-sm space-y-2">
                <p>Could not load recent activity. Please try again.</p>
                <Button variant="secondary" onClick={() => refetchActivities()}>
                  {t('retry')}
                </Button>
              </CardContent>
            </Card>
          ) : activityLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>
          ) : !activityData?.activities.length ? (
            <Card>
              <CardContent className="p-6 text-sm text-muted-foreground">
                No recent activity across your groups yet.
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="divide-y p-0">
                {activityData.activities.map((act) => (
                  <Link
                    key={act.id}
                    href={
                      act.expenseId
                        ? `/groups/${act.groupId}/expenses/${act.expenseId}/edit`
                        : `/groups/${act.groupId}`
                    }
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-accent transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate">
                        <span className="font-medium">
                          {act.participantName ?? 'Someone'}
                        </span>{' '}
                        <span className="text-muted-foreground">
                          {act.activityType === 'CREATE_EXPENSE' && 'added'}
                          {act.activityType === 'UPDATE_EXPENSE' && 'updated'}
                          {act.activityType === 'DELETE_EXPENSE' && 'deleted'}
                          {act.activityType === 'COMMENT_EXPENSE' &&
                            'commented on'}
                          {act.activityType === 'UPDATE_GROUP' &&
                            'updated settings in'}
                          {act.activityType === 'SCHEDULE_GROUP_DELETION' &&
                            'scheduled deletion for'}
                          {act.activityType === 'RESTORE_GROUP' && 'restored'}
                        </span>{' '}
                        {act.data && (
                          <span className="font-medium">&ldquo;{act.data}&rdquo;</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {act.groupName} ·{' '}
                        {formatDate(act.time, locale, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
