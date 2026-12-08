'use client'

import { ExpenseCard } from '@/app/groups/[groupId]/expenses/expense-card'
import { Button } from '@/components/ui/button'
import { SearchBar } from '@/components/ui/search-bar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  EXPENSE_GROUPS,
  getGroupedExpensesByDate,
  getWeekStartsOn,
} from '@/lib/date-groups'
import { getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import dayjs from 'dayjs'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { forwardRef, useEffect, useMemo, useState } from 'react'
import { useInView } from 'react-intersection-observer'
import { useDebounce } from 'use-debounce'
import { useCurrentGroup } from '../current-group-context'

const PAGE_SIZE = 20

type ExpenseTypeFilter = 'all' | 'expenses' | 'reimbursements' | 'recurring'
type ExpenseSort = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'

export function ExpenseList() {
  const { groupId, group } = useCurrentGroup()
  const [searchText, setSearchText] = useState('')
  const [debouncedSearchText] = useDebounce(searchText, 300)
  const [categoryId, setCategoryId] = useState<string>('all')
  const [participantId, setParticipantId] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<ExpenseTypeFilter>('all')
  const [sort, setSort] = useState<ExpenseSort>('date_desc')

  const { data: categoriesData } = trpc.categories.list.useQuery()
  const participants = group?.participants

  useEffect(() => {
    if (!participants) return

    const activeUser = localStorage.getItem('newGroup-activeUser')
    const newUser = localStorage.getItem(`${groupId}-newUser`)
    if (activeUser || newUser) {
      localStorage.removeItem('newGroup-activeUser')
      localStorage.removeItem(`${groupId}-newUser`)
      if (activeUser === 'None') {
        localStorage.setItem(`${groupId}-activeUser`, 'None')
      } else {
        const userId = participants.find(
          (p) => p.name === (activeUser || newUser),
        )?.id
        if (userId) {
          localStorage.setItem(`${groupId}-activeUser`, userId)
        }
      }
    }
  }, [groupId, participants])

  const hasActiveFilters =
    categoryId !== 'all' ||
    participantId !== 'all' ||
    typeFilter !== 'all' ||
    sort !== 'date_desc'

  return (
    <>
      <SearchBar
        maxLength={200}
        onValueChange={(value) => setSearchText(value)}
      />
      <div className="px-4 sm:px-6 flex flex-wrap items-center gap-2">
        <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as ExpenseTypeFilter)}>
          <SelectTrigger className="h-8 w-auto min-w-[115px] text-xs">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All items</SelectItem>
            <SelectItem value="expenses">Expenses only</SelectItem>
            <SelectItem value="reimbursements">Settlements</SelectItem>
            <SelectItem value="recurring">Recurring</SelectItem>
          </SelectContent>
        </Select>

        {participants && participants.length > 0 && (
          <Select value={participantId} onValueChange={setParticipantId}>
            <SelectTrigger className="h-8 w-auto min-w-[120px] text-xs">
              <SelectValue placeholder="Person" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Everyone</SelectItem>
              {participants.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {categoriesData?.categories && (
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className="h-8 w-auto min-w-[130px] text-xs">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categoriesData.categories.map((cat) => (
                <SelectItem key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select value={sort} onValueChange={(v) => setSort(v as ExpenseSort)}>
          <SelectTrigger className="h-8 w-auto min-w-[125px] text-xs">
            <SelectValue placeholder="Sort" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date_desc">Newest first</SelectItem>
            <SelectItem value="date_asc">Oldest first</SelectItem>
            <SelectItem value="amount_desc">Highest amount</SelectItem>
            <SelectItem value="amount_asc">Lowest amount</SelectItem>
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 text-xs"
            onClick={() => {
              setCategoryId('all')
              setParticipantId('all')
              setTypeFilter('all')
              setSort('date_desc')
            }}
          >
            Reset
          </Button>
        )}
      </div>

      <ExpenseListForSearch
        groupId={groupId}
        searchText={debouncedSearchText}
        categoryId={categoryId === 'all' ? undefined : Number(categoryId)}
        participantId={participantId === 'all' ? undefined : participantId}
        typeFilter={typeFilter}
        sort={sort}
      />
    </>
  )
}

const ExpenseListForSearch = ({
  groupId,
  searchText,
  categoryId,
  participantId,
  typeFilter,
  sort,
}: {
  groupId: string
  searchText: string
  categoryId?: number
  participantId?: string
  typeFilter: ExpenseTypeFilter
  sort: ExpenseSort
}) => {
  const utils = trpc.useUtils()
  const { group } = useCurrentGroup()

  useEffect(() => {
    // Until we use tRPC more widely and can invalidate the cache on expense
    // update, it's easier and safer to invalidate the cache on page load.
    utils.groups.expenses.invalidate()
  }, [utils])

  const t = useTranslations('Expenses')
  const locale = useLocale()
  const weekStartsOn = getWeekStartsOn(locale)
  const { ref: loadingRef, inView } = useInView()

  const {
    data,
    isLoading: expensesAreLoading,
    fetchNextPage,
  } = trpc.groups.expenses.list.useInfiniteQuery(
    {
      groupId,
      limit: PAGE_SIZE,
      filter: searchText,
      categoryId,
      participantId,
      type: typeFilter,
      sort,
    },
    { getNextPageParam: ({ nextCursor }) => nextCursor },
  )
  // Memoised so the bucketing below is only redone when a page arrives, not on
  // every render (a fresh `flatMap` array would defeat its `useMemo`).
  const expenses = useMemo(
    () => data?.pages.flatMap((page) => page.expenses),
    [data],
  )
  const hasMore = data?.pages.at(-1)?.hasMore ?? false

  const isLoading = expensesAreLoading || !expenses || !group

  useEffect(() => {
    if (inView && hasMore && !isLoading) fetchNextPage()
  }, [fetchNextPage, hasMore, inView, isLoading])

  const groupedExpensesByDate = useMemo(
    () =>
      expenses ? getGroupedExpensesByDate(expenses, dayjs(), weekStartsOn) : {},
    [expenses, weekStartsOn],
  )

  if (isLoading) return <ExpensesLoading />

  if (expenses.length === 0) {
    const isFiltered =
      Boolean(searchText) ||
      categoryId !== undefined ||
      participantId !== undefined ||
      typeFilter !== 'all'
    return (
      <p className="px-6 text-sm py-6 text-muted-foreground">
        {isFiltered ? (
          'No expenses match your filters.'
        ) : (
          <>
            {t('noExpenses')}{' '}
            <Button variant="link" asChild className="-m-4">
              <Link href={`/groups/${groupId}/expenses/create`}>
                {t('createFirst')}
              </Link>
            </Button>
          </>
        )}
      </p>
    )
  }

  if (sort !== 'date_desc') {
    return (
      <>
        <div>
          {expenses.map((expense) => (
            <ExpenseCard
              key={expense.id}
              expense={expense}
              currency={getCurrencyFromGroup(group)}
              groupId={groupId}
              participantCount={group.participants.length}
            />
          ))}
        </div>
        {hasMore && <ExpensesLoading ref={loadingRef} />}
      </>
    )
  }

  return (
    <>
      {Object.values(EXPENSE_GROUPS).map((expenseGroup: string) => {
        let groupExpenses = groupedExpensesByDate[expenseGroup]
        if (!groupExpenses || groupExpenses.length === 0) return null

        return (
          <div key={expenseGroup}>
            <div
              className={
                'text-muted-foreground text-xs pl-4 sm:pl-6 py-1 font-semibold sticky top-16 bg-white dark:bg-[#1b1917]'
              }
            >
              {t(`Groups.${expenseGroup}`)}
            </div>
            {groupExpenses.map((expense) => (
              <ExpenseCard
                key={expense.id}
                expense={expense}
                currency={getCurrencyFromGroup(group)}
                groupId={groupId}
                participantCount={group.participants.length}
              />
            ))}
          </div>
        )
      })}
      {hasMore && <ExpensesLoading ref={loadingRef} />}
    </>
  )
}

const ExpensesLoading = forwardRef<HTMLDivElement>((_, ref) => {
  return (
    <div ref={ref}>
      <Skeleton className="mx-4 sm:mx-6 mt-1 mb-2 h-3 w-32 rounded-full" />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex justify-between items-start px-2 sm:px-6 py-4 text-sm gap-2"
        >
          <div className="flex-0 pl-2 pr-1">
            <Skeleton className="h-4 w-4 rounded-full" />
          </div>
          <div className="flex-1 flex flex-col gap-2">
            <Skeleton className="h-4 w-16 rounded-full" />
            <Skeleton className="h-4 w-32 rounded-full" />
          </div>
          <div className="flex-0 flex flex-col gap-2 items-end mr-2 sm:mr-12">
            <Skeleton className="h-4 w-16 rounded-full" />
            <Skeleton className="h-4 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
})
ExpensesLoading.displayName = 'ExpensesLoading'
