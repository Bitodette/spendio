'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CreditCard, Plus, TrendingDown, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TransactionsSkeleton } from '@/components/transactions/TransactionsSkeleton'
import { TransactionFiltersBar } from '@/components/transactions/TransactionFiltersBar'
import { TransactionList, TransactionsEmptyState } from '@/components/transactions/TransactionList'
import { TransactionDialog } from '@/components/transactions/TransactionDialog'
import { TransactionDetailDialog } from '@/components/transactions/TransactionDetailDialog'
import { TransactionDetailPanel, type LargestExpense } from '@/components/transactions/TransactionDetailPanel'
import { TransactionTable } from '@/components/transactions/TransactionTable'
import { TransactionToolbar } from '@/components/transactions/TransactionToolbar'
import { periodLabel } from '@/components/transactions/filter-labels'
import {
  DEFAULT_SORT, isDefaultSort, sortTransactions, type TransactionSort,
} from '@/components/transactions/sort'
import { useIsDesktop } from '@/components/transactions/use-desktop'
import { useAuth } from '@/lib/auth'
import {
  EMPTY_FILTERS, deleteTransaction, fetchAccountOptions, fetchCategories, fetchTransaction, fetchTransactionPage,
  filterWindow, filtersFromSearchParams, filtersToSearchParams, hasCustomWindow, isTransfer,
  type Transaction, type TransactionFilters,
} from '@/lib/api/transactions'
import { fetchInsights } from '@/lib/api/insights'
import { queryKeys } from '@/lib/query-keys'
import { invalidateTransactionQueries } from '@/lib/query-invalidation'
import { ErrorNotice } from '@/components/ui/error-notice'
import { cn, formatCurrency } from '@/lib/utils'

/** Sorting by anything but date loads the remaining pages first, up to this many rows. */
const SORT_CAP = 500

export default function TransactionsRoute() {
  // useSearchParams needs a boundary so the page can still render before the query is known.
  return (
    <Suspense fallback={<TransactionsSkeleton />}>
      <TransactionsPage />
    </Suspense>
  )
}

function TransactionsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const isDesktop = useIsDesktop()

  // Filters live in the URL (?from=&to=&account=&category=&sub=1&q=), so Insights can link here.
  const searchParams = useSearchParams()
  const urlQuery = searchParams.toString()
  const [filters, setFilters] = useState<TransactionFilters>(() => filtersFromSearchParams(new URLSearchParams(urlQuery)))
  const [searchInput, setSearchInput] = useState(() => filters.search)
  const [seenQuery, setSeenQuery] = useState(urlQuery)
  if (urlQuery !== seenQuery) {
    // The URL changed. If it no longer describes these filters, it came from outside
    // (a sidebar link, an Insights link): take its filters.
    setSeenQuery(urlQuery)
    if (urlQuery !== filtersToSearchParams(filters).toString()) {
      const next = filtersFromSearchParams(new URLSearchParams(urlQuery))
      setFilters(next)
      setSearchInput(next.search)
    }
  }

  useEffect(() => {
    const query = filtersToSearchParams(filters).toString()
    if (query === new URLSearchParams(window.location.search).toString()) return
    window.history.replaceState(null, '', query ? `${window.location.pathname}?${query}` : window.location.pathname)
  }, [filters])

  const [showAdvanced, setShowAdvanced] = useState(false)
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => {
    if (searchTimer.current) clearTimeout(searchTimer.current)
  }, [])

  const handleSearchChange = (value: string, immediate = false) => {
    setSearchInput(value)

    if (searchTimer.current) {
      clearTimeout(searchTimer.current)
      searchTimer.current = null
    }

    if (immediate || value === '') {
      setFilters(previous => ({ ...previous, search: value }))
      return
    }

    searchTimer.current = setTimeout(() => {
      setFilters(previous => ({ ...previous, search: value }))
      searchTimer.current = null
    }, 300)
  }

  const clearFilters = () => {
    if (searchTimer.current) {
      clearTimeout(searchTimer.current)
      searchTimer.current = null
    }
    setSearchInput('')
    setFilters(EMPTY_FILTERS)
  }

  // `undefined` closes the editor; `null` starts a new transaction.
  const [editing, setEditing] = useState<Transaction | null | undefined>(undefined)
  const [detail, setDetail] = useState<Transaction | null>(null)
  // Desktop only: the table's sort and its selected row.
  const [sort, setSort] = useState<TransactionSort>(DEFAULT_SORT)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const transactionsQuery = useInfiniteQuery({
    queryKey: queryKeys.transactions.list(filters),
    queryFn: ({ pageParam }) => fetchTransactionPage(filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: lastPage => lastPage.nextCursor,
    enabled: Boolean(user),
    placeholderData: keepPreviousData,
  })
  const optionsQuery = useQuery({
    queryKey: queryKeys.transactions.options,
    queryFn: async () => {
      const [accounts, categories] = await Promise.all([fetchAccountOptions(), fetchCategories()])
      return { accounts, categories }
    },
    enabled: Boolean(user),
  })
  const transactionPages = transactionsQuery.data?.pages ?? []
  const transactions = transactionPages.flatMap(page => page.items)
  const summary = transactionPages[0]?.summary
  const accounts = optionsQuery.data?.accounts ?? []
  const categories = optionsQuery.data?.categories ?? []
  const optionsUnavailable = optionsQuery.isError && !optionsQuery.data
  const loading = transactionsQuery.isPending || optionsQuery.isPending

  const {
    hasNextPage, isFetchingNextPage, isPlaceholderData, isFetchNextPageError, fetchNextPage,
  } = transactionsQuery
  const canLoadMore = hasNextPage && !isPlaceholderData
  const loadedCount = transactions.length

  // The server pages by date, so any other order first needs the rest of the rows.
  const wantsAllRows = isDesktop && !isDefaultSort(sort)
  const loadingAllRows = wantsAllRows && canLoadMore && loadedCount < SORT_CAP && !isFetchNextPageError
  // A row picked from the panel (Largest expenses) may sit on a page not loaded yet.
  const selectedLoaded = transactions.some(tx => tx.id === selectedId)
  const seekingSelected = isDesktop && Boolean(selectedId) && !selectedLoaded
    && canLoadMore && loadedCount < SORT_CAP && !isFetchNextPageError
  useEffect(() => {
    if ((loadingAllRows || seekingSelected) && !isFetchingNextPage) void fetchNextPage()
  }, [loadingAllRows, seekingSelected, isFetchingNextPage, loadedCount, fetchNextPage])

  // Until its page arrives (or past the cap), the panel shows the row fetched on its own.
  const selectedQuery = useQuery({
    queryKey: [...queryKeys.transactions.all, 'detail', selectedId],
    queryFn: () => fetchTransaction(selectedId ?? ''),
    enabled: Boolean(user) && isDesktop && Boolean(selectedId) && !selectedLoaded,
  })

  // Largest expenses: the loaded pages are only a slice, so ask Insights for the real top of the window.
  // Insights knows the window and the account, not a category or a search.
  const listWindow = filterWindow(filters)
  const insightsWindow = isDesktop && listWindow && !filters.categoryId && !filters.search ? listWindow : null
  const insightsQuery = useQuery({
    queryKey: queryKeys.insights(insightsWindow?.from ?? '', insightsWindow?.to ?? '', filters.accountId),
    queryFn: () => fetchInsights(insightsWindow!, filters.accountId || undefined),
    enabled: Boolean(user) && Boolean(insightsWindow),
  })

  // Desktop: the next page loads as the end of the table scrolls into view.
  const autoLoad = isDesktop && canLoadMore && !isFetchingNextPage && !isFetchNextPageError
  useEffect(() => {
    const root = scrollRef.current
    const target = sentinelRef.current
    if (!autoLoad || !root || !target) return
    const observer = new IntersectionObserver(
      entries => { if (entries.some(entry => entry.isIntersecting)) void fetchNextPage() },
      { root, rootMargin: '0px 0px 320px 0px' },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [autoLoad, fetchNextPage])

  // Desktop: "/" jumps to search from anywhere on the page.
  useEffect(() => {
    if (!isDesktop) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (document.querySelector('[role="dialog"]')) return
      event.preventDefault()
      searchRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isDesktop])

  const deleteMutation = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: async () => {
      setDetail(null)
      await invalidateTransactionQueries(queryClient)
    },
  })

  const sorted = isDesktop ? sortTransactions(transactions, sort) : transactions
  const selected = !isDesktop || !selectedId
    ? null
    : transactions.find(tx => tx.id === selectedId)
      ?? (selectedQuery.data?.id === selectedId ? selectedQuery.data : null)

  const openAdd = () => setEditing(null)
  const openDetail = (tx: Transaction) => {
    deleteMutation.reset()
    setDetail(tx)
  }
  const openEdit = (tx: Transaction) => { setDetail(null); setEditing(tx) }
  const select = (tx: Transaction | null) => {
    if ((tx?.id ?? null) !== selectedId) deleteMutation.reset()
    setSelectedId(tx?.id ?? null)
  }

  const remove = (tx: Transaction) => {
    deleteMutation.reset()
    if (!isDesktop) {
      deleteMutation.mutate(tx.id)
      return
    }
    // Desktop moves on to the neighbouring row, so the keyboard keeps its place.
    const index = sorted.findIndex(item => item.id === tx.id)
    const neighbour = index === -1 ? null : sorted[index + 1] ?? sorted[index - 1] ?? null
    deleteMutation.mutate(tx.id, {
      onSuccess: () => {
        setSelectedId(neighbour?.id ?? null)
        if (!neighbour) return
        requestAnimationFrame(() => {
          document
            .querySelector<HTMLElement>(`[data-tx-id="${CSS.escape(neighbour.id)}"]`)
            ?.focus({ preventScroll: true })
        })
      },
    })
  }

  if (!user) return null
  if (loading) return <TransactionsSkeleton />

  if (transactionsQuery.isError && !transactionsQuery.data) {
    return (
      <ErrorNotice
        error={transactionsQuery.error}
        onRetry={() => transactionsQuery.refetch()}
      />
    )
  }

  const totalIncome = summary?.income ?? 0
  const totalExpense = summary?.expense ?? 0
  const net = summary?.net ?? 0
  const queryError = isFetchNextPageError ? null : transactionsQuery.error
  const hasActiveFilters = Boolean(
    searchInput || filters.accountId || filters.categoryId || filters.range !== 'month' || hasCustomWindow(filters),
  )
  const period = periodLabel(filters)

  const editor = editing !== undefined && (
    <TransactionDialog
      key={editing?.id ?? 'new'}
      open
      onOpenChange={open => { if (!open) setEditing(undefined) }}
      editing={editing}
      accounts={accounts}
      categories={categories}
    />
  )

  if (isDesktop) {
    const total = summary?.count ?? null
    // The rows include both legs of each transfer, which the totals (and
    // Insights' transaction count) leave out: say so, so 101 here and 93 there
    // read as the same month.
    const transferRows = summary?.transferCount ?? 0
    const transferNote = transferRows > 0 ? `, incl. ${transferRows} transfer ${transferRows === 1 ? 'row' : 'rows'}` : ''
    const loaded = total === null ? `${loadedCount} loaded` : `${loadedCount} of ${total} rows${transferNote}`
    const status = loadingAllRows
      ? `Loading every transaction to sort\u2026 ${loaded}`
      : !isDefaultSort(sort) && canLoadMore
        ? `Sorted within the ${loadedCount} loaded transactions`
        : canLoadMore
          ? loaded
          : `${loadedCount} ${loadedCount === 1 ? 'row' : 'rows'}${transferNote}`

    const categoryName = new Map(categories.map(category => [category.id, category.name]))
    // Insights when it can answer; otherwise the loaded rows, but only once they are all the rows.
    let largest: { items: LargestExpense[]; caption: string } | null = null
    if (insightsWindow) {
      if (insightsQuery.data) {
        largest = {
          caption: period,
          items: insightsQuery.data.topTransactions.slice(0, 5).map(row => ({
            ...row,
            categoryName: row.categoryId ? categoryName.get(row.categoryId) ?? null : null,
          })),
        }
      }
    } else if (!hasNextPage) {
      // Transfers between the owner's accounts are not spending (see isTransfer).
      const items = transactions
        .filter(tx => tx.type === 'expense' && !isTransfer(tx))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5)
        .map(tx => ({
          id: tx.id,
          date: tx.date,
          description: tx.description,
          amount: tx.amount,
          categoryId: tx.category_id,
          categoryName: tx.category?.name ?? null,
        }))
      largest = { items, caption: `In these ${loadedCount} ${loadedCount === 1 ? 'transaction' : 'transactions'}` }
    }

    return (
      <div className="flex h-[calc(100dvh_-_var(--spacing)_*_22)] min-h-[34rem] flex-col gap-5">
        {/* The sidebar carries Add transaction on desktop; one accent button per screen. */}
        <div className="shrink-0">
          <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-foreground">Transactions</h1>
          <p className="mt-1 text-sm text-muted-foreground">Review and manage your income and expenses</p>
        </div>

        {(queryError || optionsQuery.isError) && (
          <ErrorNotice
            className="shrink-0"
            error={queryError ?? optionsQuery.error}
            onRetry={() => {
              void transactionsQuery.refetch()
              void optionsQuery.refetch()
            }}
          />
        )}

        <TransactionToolbar
          filters={filters}
          searchValue={searchInput}
          onSearchChange={handleSearchChange}
          onChange={patch => setFilters(previous => ({ ...previous, ...patch }))}
          accounts={accounts}
          categories={categories}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearFilters}
          searchRef={searchRef}
          summary={summary}
          sort={sort}
          onSortChange={setSort}
          status={status}
        />

        {deleteMutation.error && !selected && (
          <ErrorNotice className="shrink-0" error={deleteMutation.error} />
        )}

        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_20rem] grid-rows-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <section
            aria-label="Transaction list"
            aria-busy={isPlaceholderData || loadingAllRows}
            className="@container flex max-h-full min-h-0 flex-col overflow-hidden rounded-2xl bg-card shadow-card"
          >
            <div
              ref={scrollRef}
              className={cn(
                'min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-color:var(--input)_transparent] [scrollbar-width:thin]',
                isPlaceholderData && 'opacity-60 transition-opacity',
              )}
            >
              {sorted.length === 0 ? (
                <TransactionsEmptyState
                  hasFilters={hasActiveFilters}
                  onAdd={openAdd}
                  addDisabled={optionsUnavailable}
                  onClearFilters={clearFilters}
                />
              ) : (
                <TransactionTable
                  transactions={sorted}
                  sort={sort}
                  onSortChange={setSort}
                  categories={categories}
                  selectedId={selected?.id ?? null}
                  onSelect={select}
                />
              )}

              {isFetchNextPageError ? (
                <div className="border-t border-border p-4">
                  <ErrorNotice
                    error={transactionsQuery.error}
                    onRetry={() => { void fetchNextPage() }}
                  />
                </div>
              ) : canLoadMore ? (
                <div className="border-t border-border p-3">
                  <Button
                    variant="ghost"
                    className="w-full text-muted-foreground"
                    onClick={() => { void fetchNextPage() }}
                    disabled={isFetchingNextPage}
                  >
                    {isFetchingNextPage
                      ? 'Loading...'
                      : isDefaultSort(sort) ? 'Load older transactions' : 'Load more transactions'}
                  </Button>
                </div>
              ) : null}
              <div ref={sentinelRef} aria-hidden="true" className="h-px" />
            </div>
          </section>

          <TransactionDetailPanel
            className="max-h-full"
            transaction={selected}
            onClose={() => select(null)}
            onEdit={openEdit}
            onDelete={remove}
            deleteError={selected ? deleteMutation.error : null}
            isDeleting={deleteMutation.isPending}
            filters={filters}
            onFilter={patch => setFilters(previous => ({ ...previous, ...patch }))}
            largest={largest}
            categories={categories}
            onSelectId={id => {
              if (id !== selectedId) deleteMutation.reset()
              setSelectedId(id)
            }}
          />
        </div>

        {editor}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
        <div className="contents">
          <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl">Transactions</h1>
          <p className="col-span-2 row-start-2 text-sm text-muted-foreground">Review and manage your income and expenses</p>
        </div>
        <Button onClick={openAdd} className="col-start-2 row-start-1 shrink-0" disabled={optionsUnavailable}>
          <Plus /> Add transaction
        </Button>
      </div>

      {(queryError || optionsQuery.isError) && (
        <ErrorNotice
          error={queryError ?? optionsQuery.error}
          onRetry={() => {
            void transactionsQuery.refetch()
            void optionsQuery.refetch()
          }}
        />
      )}

      <section>
        <div className="mb-2 flex items-end justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">Summary</h2>
          <p className="text-xs text-muted-foreground">{period}</p>
        </div>
        <div className="grid overflow-hidden rounded-2xl bg-card shadow-card sm:grid-cols-3 sm:divide-x sm:divide-border">
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:block sm:border-b-0 sm:p-5">
            <div className="flex items-center gap-2 sm:mb-2">
              <TrendingUp className="h-3.5 w-3.5 text-income" />
              <p className="text-sm text-muted-foreground">Income</p>
            </div>
            <p className="truncate text-base font-extrabold tabular-nums text-income sm:text-2xl">
              {formatCurrency(totalIncome)}
            </p>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:block sm:border-b-0 sm:p-5">
            <div className="flex items-center gap-2 sm:mb-2">
              <TrendingDown className="h-3.5 w-3.5 text-expense" />
              <p className="text-sm text-muted-foreground">Expense</p>
            </div>
            <p className="truncate text-base font-extrabold tabular-nums text-expense sm:text-2xl">
              {formatCurrency(totalExpense)}
            </p>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:block sm:border-b-0 sm:p-5">
            <div className="flex items-center gap-2 sm:mb-2">
              <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Net</p>
            </div>
            <p className={cn(
              'truncate text-base font-extrabold tabular-nums sm:text-2xl',
              net >= 0 ? 'text-income' : 'text-expense',
            )}>
              {net >= 0 ? '+' : '\u2212'}{formatCurrency(Math.abs(net))}
            </p>
          </div>
        </div>
      </section>

      <TransactionFiltersBar
        filters={filters}
        searchValue={searchInput}
        onSearchChange={handleSearchChange}
        onChange={patch => setFilters(previous => ({ ...previous, ...patch }))}
        onToggleAdvanced={() => setShowAdvanced(value => !value)}
        advancedOpen={showAdvanced}
        accounts={accounts}
        categories={categories}
      />

      {deleteMutation.error && !detail && (
        <ErrorNotice error={deleteMutation.error} />
      )}

      <div className="overflow-hidden rounded-2xl bg-card shadow-card">
        <TransactionList
          transactions={transactions}
          categories={categories}
          onAdd={openAdd}
          onInspect={openDetail}
          addDisabled={optionsUnavailable}
          hasFilters={hasActiveFilters}
          onClearFilters={clearFilters}
        />
        {isFetchNextPageError ? (
          <div className="border-t border-border p-4">
            <ErrorNotice
              error={transactionsQuery.error}
              onRetry={() => { void fetchNextPage() }}
            />
          </div>
        ) : canLoadMore ? (
          <div className="border-t border-border p-4">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => { void fetchNextPage() }}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage ? 'Loading...' : 'Load older transactions'}
            </Button>
          </div>
        ) : null}
      </div>

      {editor}

      <TransactionDetailDialog
        transaction={detail}
        onClose={() => setDetail(null)}
        onEdit={openEdit}
        onDelete={remove}
        deleteError={deleteMutation.error}
        isDeleting={deleteMutation.isPending}
      />
    </div>
  )
}
