import { getCurrencyFromGroup } from '@/lib/utils'
import { z } from 'zod'

export const recentGroupsSchema = z.array(
  z.object({
    id: z.string().min(1),
    name: z.string(),
  }),
)

export const starredGroupsSchema = z.array(z.string())
export const archivedGroupsSchema = z.array(z.string())

export type RecentGroups = z.infer<typeof recentGroupsSchema>
export type RecentGroup = RecentGroups[number]

const STORAGE_KEY = 'recentGroups'
const STARRED_GROUPS_STORAGE_KEY = 'starredGroups'
const ARCHIVED_GROUPS_STORAGE_KEY = 'archivedGroups'

export function getRecentGroups() {
  const groupsInStorageJson = localStorage.getItem(STORAGE_KEY)
  const groupsInStorageRaw = groupsInStorageJson
    ? JSON.parse(groupsInStorageJson)
    : []
  const parseResult = recentGroupsSchema.safeParse(groupsInStorageRaw)
  return parseResult.success ? parseResult.data : []
}

export function saveRecentGroup(group: RecentGroup) {
  const recentGroups = getRecentGroups()
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([group, ...recentGroups.filter((rg) => rg.id !== group.id)]),
  )
}

export function deleteRecentGroup(group: RecentGroup) {
  const recentGroups = getRecentGroups()
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(recentGroups.filter((rg) => rg.id !== group.id)),
  )
}

/** Forgets groups that no longer exist, including their starred and archived flags. */
export function forgetGroups(groupIds: string[]) {
  const forgotten = new Set(groupIds)
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(getRecentGroups().filter((rg) => !forgotten.has(rg.id))),
  )
  localStorage.setItem(
    STARRED_GROUPS_STORAGE_KEY,
    JSON.stringify(getStarredGroups().filter((id) => !forgotten.has(id))),
  )
  localStorage.setItem(
    ARCHIVED_GROUPS_STORAGE_KEY,
    JSON.stringify(getArchivedGroups().filter((id) => !forgotten.has(id))),
  )
}

export function getStarredGroups() {
  const starredGroupsJson = localStorage.getItem(STARRED_GROUPS_STORAGE_KEY)
  const starredGroupsRaw = starredGroupsJson
    ? JSON.parse(starredGroupsJson)
    : []
  const parseResult = starredGroupsSchema.safeParse(starredGroupsRaw)
  return parseResult.success ? parseResult.data : []
}

export function starGroup(groupId: string) {
  const starredGroups = getStarredGroups()
  localStorage.setItem(
    STARRED_GROUPS_STORAGE_KEY,
    JSON.stringify([...starredGroups, groupId]),
  )
}

export function unstarGroup(groupId: string) {
  const starredGroups = getStarredGroups()
  localStorage.setItem(
    STARRED_GROUPS_STORAGE_KEY,
    JSON.stringify(starredGroups.filter((g) => g !== groupId)),
  )
}

export function getArchivedGroups() {
  const archivedGroupsJson = localStorage.getItem(ARCHIVED_GROUPS_STORAGE_KEY)
  const archivedGroupsRaw = archivedGroupsJson
    ? JSON.parse(archivedGroupsJson)
    : []
  const parseResult = archivedGroupsSchema.safeParse(archivedGroupsRaw)
  return parseResult.success ? parseResult.data : []
}

export function archiveGroup(groupId: string) {
  const archivedGroups = getArchivedGroups()
  localStorage.setItem(
    ARCHIVED_GROUPS_STORAGE_KEY,
    JSON.stringify([...archivedGroups, groupId]),
  )
}

export function unarchiveGroup(groupId: string) {
  const archivedGroups = getArchivedGroups()
  localStorage.setItem(
    ARCHIVED_GROUPS_STORAGE_KEY,
    JSON.stringify(archivedGroups.filter((g) => g !== groupId)),
  )
}

export type CurrencyBalanceBucket = {
  currency: string
  currencyCode: string | null
  amount: number
}

export type DashboardBalanceSummaryItem = {
  currency: ReturnType<typeof getCurrencyFromGroup>
  owedToYou: number
  youOwe: number
  net: number
}

/**
 * Computes the Dashboard 3-card summary (`Total balance`, `You are owed`, `You owe`)
 * by currency without double-counting shared group balances that also appear inside
 * `friend.balances`. Uses only `group.myBalance` for shared groups and
 * `friend.directBalances` (1-on-1 direct groups) deduplicated by `directGroupId`.
 */
export function computeDashboardBalanceSummary(
  groups: {
    id: string
    currency: string
    currencyCode: string | null
    myBalance: number | null
  }[],
  friends: {
    directGroupId: string | null
    directBalances?: CurrencyBalanceBucket[]
  }[],
): DashboardBalanceSummaryItem[] {
  const byCurrency = new Map<string, DashboardBalanceSummaryItem>()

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

  const seenGroupIds = new Set<string>()
  for (const g of groups) {
    if (seenGroupIds.has(g.id)) continue
    seenGroupIds.add(g.id)
    if (g.myBalance !== null) {
      addAmount(g.currency, g.currencyCode, g.myBalance)
    }
  }

  const seenDirectGroupIds = new Set<string>()
  for (const f of friends) {
    if (!f.directGroupId || seenDirectGroupIds.has(f.directGroupId)) continue
    seenDirectGroupIds.add(f.directGroupId)
    for (const b of f.directBalances ?? []) {
      addAmount(b.currency, b.currencyCode, b.amount)
    }
  }

  return [...byCurrency.values()]
}
