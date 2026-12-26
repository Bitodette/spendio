'use client'

import { useEffect, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addMonths, endOfMonth, format, parseISO, startOfMonth } from 'date-fns'
import { Plus, Repeat } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import {
  createRecurring, deleteRecurring, listBillPayments, listRecurring,
  setRecurringActive, updateRecurring, type RecurringInput, type RecurringRow,
} from '@/lib/api/recurring'
import { listAccountOptions, listAccounts, type AccountOptionRow } from '@/lib/api/accounts'
import { listCategories, type CategoryRow } from '@/lib/api/categories'
import { queryKeys } from '@/lib/query-keys'
import { invalidateRecurringQueries } from '@/lib/query-invalidation'
import { Button } from '@/components/ui/button'
import { ErrorNotice } from '@/components/ui/error-notice'
import { SuccessNotice } from '@/components/ui/success-notice'
import { SectionHeader } from '@/components/section-header'
import { RecurringFormDialog } from '@/components/forms/recurring-form-dialog'
import { BillDetailDialog } from '@/components/recurring/BillDetailDialog'
import { BillRow } from '@/components/recurring/BillRow'
import { BillsMonthCard } from '@/components/recurring/BillsMonthCard'
import { billTitle, groupBills, monthOutlook, todayIso, type UpcomingBill } from '@/lib/bills'
import { useBillActions } from '@/lib/use-bill-actions'
import { formatCurrency } from '@/lib/utils'

export default function RecurringPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringRow | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  // The month panel's month, counted from this one; 24 back and 12 ahead.
  const [monthOffset, setMonthOffset] = useState(0)

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 3000)
    return () => clearTimeout(timer)
  }, [notice])

  const itemsQuery = useQuery({
    queryKey: queryKeys.recurring.list,
    queryFn: listRecurring,
    enabled: Boolean(user),
  })
  const accountsQuery = useQuery({
    queryKey: queryKeys.accounts.options,
    queryFn: listAccountOptions,
    enabled: Boolean(user),
  })
  const today = todayIso()
  const shownMonth = addMonths(startOfMonth(parseISO(today)), monthOffset)
  const shownFrom = format(shownMonth, 'yyyy-MM-dd')
  const shownTo = format(endOfMonth(shownMonth), 'yyyy-MM-dd')
  const paymentsQuery = useQuery({
    queryKey: queryKeys.recurring.payments(shownFrom, shownTo),
    queryFn: () => listBillPayments(shownFrom, shownTo),
    enabled: Boolean(user),
    // Keep the last month's ticks while the next loads; the outlook drops any outside the month.
    placeholderData: keepPreviousData,
  })
  // Balances for the month panel's account check; the page works without them.
  const balancesQuery = useQuery({
    queryKey: queryKeys.accounts.list,
    queryFn: listAccounts,
    enabled: Boolean(user),
  })
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories.list,
    queryFn: listCategories,
    enabled: Boolean(user),
  })
  const items = itemsQuery.data ?? []
  const accounts: AccountOptionRow[] = accountsQuery.data ?? []
  const categories: CategoryRow[] = categoriesQuery.data ?? []
  const optionsUnavailable =
    (accountsQuery.isError && !accountsQuery.data) ||
    (categoriesQuery.isError && !categoriesQuery.data)
  const loading = itemsQuery.isPending || accountsQuery.isPending || categoriesQuery.isPending
  const bills = useBillActions(accounts)

  const saveMutation = useMutation({
    mutationFn: async (input: RecurringInput) => {
      if (editing) {
        await updateRecurring(editing.id, input)
      } else {
        await createRecurring(input)
      }
    },
    onSuccess: async () => {
      setDialogOpen(false)
      setNotice(editing ? 'Recurring transaction updated' : 'Recurring transaction created')
      await invalidateRecurringQueries(queryClient)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteRecurring,
    onSuccess: async () => {
      setConfirmingId(null)
      setDetailId(null)
      setNotice('Recurring transaction deleted')
      await invalidateRecurringQueries(queryClient)
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      setRecurringActive(id, isActive),
    onSuccess: async (_data, variables) => {
      setNotice(variables.isActive ? 'Recurring transaction resumed' : 'Recurring transaction paused')
      await invalidateRecurringQueries(queryClient)
    },
  })

  function openCreate() {
    saveMutation.reset()
    deleteMutation.reset()
    setConfirmingId(null)
    setEditing(null)
    setDialogOpen(true)
  }

  function openEdit(item: RecurringRow) {
    saveMutation.reset()
    deleteMutation.reset()
    setConfirmingId(null)
    setEditing(item)
    setDialogOpen(true)
  }

  function handleDelete(id: string) {
    deleteMutation.reset()
    deleteMutation.mutate(id)
  }

  function toggleActive(item: RecurringRow) {
    toggleMutation.reset()
    toggleMutation.mutate({ id: item.id, isActive: !item.is_active })
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-3 h-8 w-44 animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="h-10 w-36 animate-pulse rounded-xl bg-muted" />
        </div>
        <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] xl:gap-8">
          <div>
            <div className="mb-3 h-5 w-28 animate-pulse rounded bg-muted" />
            <div className="overflow-hidden rounded-2xl bg-card shadow-card">
              {[1, 2, 3, 4].map(row => (
                <div key={row} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
                  <div className="size-10 animate-pulse rounded-xl bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-56 max-w-full animate-pulse rounded bg-muted" />
                  </div>
                  <div className="h-8 w-20 animate-pulse rounded-lg bg-muted" />
                </div>
              ))}
            </div>
          </div>
          <div className="hidden h-96 animate-pulse rounded-2xl bg-card shadow-card xl:block" />
        </div>
      </div>
    )
  }

  if (itemsQuery.isError && !itemsQuery.data) {
    return (
      <ErrorNotice
        error={itemsQuery.error}
        onRetry={() => itemsQuery.refetch()}
      />
    )
  }

  const groups = groupBills(items, today)
  // The title's sentence is always about this month; the panel follows its arrows.
  const outlook = monthOutlook(items, today)
  const shownOutlook = monthOutlook(items, today, shownFrom, paymentsQuery.data ?? [])
  const hasActive = groups.dueNow.length + groups.comingUp.length > 0
  const categoryOf = (id: string | null) => (id ? categories.find(c => c.id === id) : undefined)
  const titleOf = (row: RecurringRow) => billTitle(row, categoryOf(row.category_id)?.name)
  const titleById = (id: string) => {
    const row = items.find(r => r.id === id)
    return row ? titleOf(row) : 'Bill'
  }
  const accountName = (id: string) => accounts.find(a => a.id === id)?.name
  const monthEnd = format(parseISO(outlook.monthEnd), 'd MMM')
  const detail = detailId
    ? [...groups.dueNow, ...groups.comingUp, ...groups.inactive].find(b => b.row.id === detailId) ?? null
    : null
  const detailRow = detail?.row
  const detailTitle = detailRow ? titleOf(detailRow) : ''

  function renderRows(list: UpcomingBill[]) {
    return (
      <ul className="@container overflow-hidden rounded-2xl bg-card shadow-card">
        {list.map(bill => {
          const item = bill.row
          const title = titleOf(item)
          return (
            <BillRow
              key={item.id}
              bill={bill}
              title={title}
              category={categoryOf(item.category_id)}
              accountName={accounts.find(a => a.id === item.account_id)?.name}
              confirming={confirmingId === item.id}
              deleting={deleteMutation.isPending && deleteMutation.variables === item.id}
              skipping={bills.isSkipping(item.id)}
              toggling={toggleMutation.isPending && toggleMutation.variables?.id === item.id}
              payDisabled={accounts.length === 0}
              actions={{
                onOpen: () => {
                  deleteMutation.reset()
                  toggleMutation.reset()
                  setDetailId(item.id)
                },
                onPay: () => bills.startPay(item, title),
                onSkip: () => bills.skip(item, title),
                onToggle: () => toggleActive(item),
                onEdit: () => openEdit(item),
                onAskDelete: () => {
                  deleteMutation.reset()
                  setConfirmingId(item.id)
                },
                onCancelDelete: () => setConfirmingId(null),
                onDelete: () => handleDelete(item.id),
              }}
            />
          )
        })}
      </ul>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
        <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl">Recurring</h1>
        <Button onClick={openCreate} className="shrink-0" disabled={optionsUnavailable}>
          <Plus /> New recurring
        </Button>
        <p className="col-span-2 text-[0.9375rem] text-muted-foreground tabular-nums">
          {items.length === 0
            ? 'Bills and income that repeat. Nothing is recorded until you pay or receive it.'
            : !hasActive
              ? 'Everything here is paused or paid off.'
              : outlook.toPay > 0 || outlook.toReceive > 0
                ? (
                  <>
                    {outlook.toPay > 0 && (
                      <><span className="font-bold text-foreground">{formatCurrency(outlook.toPay)}</span> left to pay by {monthEnd}</>
                    )}
                    {outlook.toPay > 0 && outlook.toReceive > 0 && ', '}
                    {outlook.toReceive > 0 && (
                      <><span className="font-bold text-income">+{formatCurrency(outlook.toReceive)}</span> to receive</>
                    )}
                    . Nothing is recorded until you pay.
                  </>
                )
                : `Nothing left to pay by ${monthEnd}.`}
        </p>
      </div>

      {(itemsQuery.isError || accountsQuery.isError || categoriesQuery.isError) && (
        <ErrorNotice
          error={itemsQuery.error ?? accountsQuery.error ?? categoriesQuery.error}
          onRetry={() => {
            void itemsQuery.refetch()
            void accountsQuery.refetch()
            void categoriesQuery.refetch()
          }}
        />
      )}

      {(deleteMutation.error || toggleMutation.error) && (
        <ErrorNotice error={deleteMutation.error ?? toggleMutation.error} />
      )}

      <SuccessNotice message={notice} />
      {bills.notice}

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl bg-card px-6 py-16 text-center shadow-card">
          <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-muted" aria-hidden="true">
            <Repeat className="size-5 text-muted-foreground" />
          </div>
          <p className="text-[0.9375rem] font-bold text-foreground">No bills or income yet</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Add rent, subscriptions or salary. Spendio reminds you when each one is due and records it when you pay.
          </p>
          <Button onClick={openCreate} variant="outline" className="mt-5" disabled={optionsUnavailable}>
            <Plus /> New recurring
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] xl:items-start xl:gap-8">
          <div className="contents xl:flex xl:flex-col xl:gap-6">
            {groups.dueNow.length > 0 && (
              <section aria-labelledby="due-now-heading" className="order-1 xl:order-none">
                <SectionHeader
                  id="due-now-heading"
                  title="Due now"
                  description={`${groups.dueNow.length} waiting on you`}
                />
                {renderRows(groups.dueNow)}
              </section>
            )}
            {groups.comingUp.length > 0 && (
              <section aria-labelledby="coming-up-heading" className="order-2 xl:order-none">
                <SectionHeader
                  id="coming-up-heading"
                  title="Coming up"
                  description="Pay early whenever you like"
                />
                {renderRows(groups.comingUp)}
              </section>
            )}
            {groups.inactive.length > 0 && (
              <section aria-labelledby="set-aside-heading" className="order-4 xl:order-none">
                <SectionHeader
                  id="set-aside-heading"
                  title="Paused and paid off"
                  description="Open one to resume, edit or delete it"
                />
                {renderRows(groups.inactive)}
              </section>
            )}
          </div>

          <div className="order-3 xl:sticky xl:top-10 xl:order-none">
            <BillsMonthCard
              outlook={shownOutlook}
              today={today}
              titleOf={titleById}
              accountName={accountName}
              balances={balancesQuery.data ?? []}
              paymentsError={paymentsQuery.isError}
              onPrevious={() => setMonthOffset(offset => Math.max(offset - 1, -24))}
              onNext={() => setMonthOffset(offset => Math.min(offset + 1, 12))}
              onToday={() => setMonthOffset(0)}
              canPrevious={monthOffset > -24}
              canNext={monthOffset < 12}
            />
          </div>
        </div>
      )}

      <RecurringFormDialog
        open={dialogOpen}
        onOpenChange={open => {
          setDialogOpen(open)
          if (!open) saveMutation.reset()
        }}
        item={editing}
        accounts={accounts}
        categories={categories}
        onSubmit={values => saveMutation.mutate(values)}
        isPending={saveMutation.isPending}
        error={saveMutation.error}
      />
      <BillDetailDialog
        key={detailId ?? 'closed'}
        bill={detail}
        title={detailTitle}
        category={detailRow ? categoryOf(detailRow.category_id) : undefined}
        accountName={detailRow ? accounts.find(a => a.id === detailRow.account_id)?.name : undefined}
        onOpenChange={open => {
          if (!open) setDetailId(null)
        }}
        onPay={() => {
          if (!detailRow) return
          setDetailId(null)
          bills.startPay(detailRow, detailTitle)
        }}
        onSkip={() => {
          if (!detailRow) return
          setDetailId(null)
          bills.skip(detailRow, detailTitle)
        }}
        onToggle={() => detailRow && toggleActive(detailRow)}
        onEdit={() => {
          if (!detailRow) return
          setDetailId(null)
          openEdit(detailRow)
        }}
        onDelete={() => detailRow && handleDelete(detailRow.id)}
        deleting={deleteMutation.isPending}
        toggling={toggleMutation.isPending}
        payDisabled={accounts.length === 0}
        error={deleteMutation.error ?? toggleMutation.error}
      />
      {bills.dialog}
    </div>
  )
}
