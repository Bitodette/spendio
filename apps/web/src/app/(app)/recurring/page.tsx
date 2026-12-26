'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import {
  BellRing, Pause, Pencil, Play, Plus, Repeat, Trash2,
} from 'lucide-react'
import { useAuth } from '@/lib/auth'
import {
  createRecurring, deleteRecurring, isPaidOff, listRecurring,
  setRecurringActive, updateRecurring, type RecurringInput, type RecurringRow,
} from '@/lib/api/recurring'
import { listAccountOptions, type AccountOptionRow } from '@/lib/api/accounts'
import { listCategories, type CategoryRow } from '@/lib/api/categories'
import { queryKeys } from '@/lib/query-keys'
import { invalidateRecurringQueries } from '@/lib/query-invalidation'
import { Button } from '@/components/ui/button'
import { ErrorNotice } from '@/components/ui/error-notice'
import { InlineConfirm } from '@/components/ui/inline-confirm'
import { SuccessNotice } from '@/components/ui/success-notice'
import { RecurringFormDialog } from '@/components/forms/recurring-form-dialog'
import { billStatus, billStatusLabel, billTitle, needsAction, payVerb, todayIso } from '@/lib/bills'
import { useBillActions } from '@/lib/use-bill-actions'
import { cn, formatCurrency } from '@/lib/utils'

const FREQUENCY_LABELS: Record<string, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
}

export default function RecurringPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringRow | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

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
      <div className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 h-9 w-64 animate-pulse rounded bg-muted" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="h-10 w-32 animate-pulse rounded-lg bg-muted" />
        </div>
        <div className="grid overflow-hidden rounded-2xl bg-card shadow-card sm:grid-cols-3 sm:divide-x sm:divide-border">
          {[1, 2, 3].map(item => (
            <div key={item} className="flex items-center justify-between border-b border-border px-4 py-4 last:border-b-0 sm:block sm:border-b-0 sm:p-5">
              <div className="mb-2 h-3 w-20 animate-pulse rounded bg-muted" />
              <div className="h-7 w-16 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
        <div className="grid items-start gap-3 2xl:grid-cols-2">
          {[1, 2, 3].map(item => (
            <div key={item} className="rounded-2xl bg-card shadow-card p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 animate-pulse rounded-xl bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-56 max-w-full animate-pulse rounded bg-muted" />
                </div>
              </div>
            </div>
          ))}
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

  const today = todayIso()
  const activeCount = items.filter(i => i.is_active).length
  const pausedCount = items.length - activeCount
  const dueCount = items.filter(i => needsAction(billStatus(i, today))).length

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
        <div className="contents">
          <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl">Recurring</h1>
          <p className="col-span-2 row-start-2 text-sm text-muted-foreground">
            Bills and income that repeat. Nothing is recorded until you pay or receive it.
          </p>
        </div>
        <Button onClick={openCreate} className="col-start-2 row-start-1 shrink-0" disabled={optionsUnavailable}>
          <Plus /> New recurring
        </Button>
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

      <section>
        <div className="mb-2 flex items-end justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            Overview
          </h2>
          <p className="text-xs text-muted-foreground">
            {items.length} {items.length === 1 ? 'rule' : 'rules'}
          </p>
        </div>
        <div className="grid overflow-hidden rounded-2xl bg-card shadow-card sm:grid-cols-3 sm:divide-x sm:divide-border">
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:block sm:border-b-0 sm:p-5">
            <div className="flex items-center gap-2 sm:mb-2">
              <BellRing className={cn('h-3.5 w-3.5', dueCount > 0 ? 'text-warning' : 'text-muted-foreground')} aria-hidden="true" />
              <p className="text-sm text-muted-foreground">Due now</p>
            </div>
            <p className={cn(
              'truncate text-base font-extrabold tabular-nums sm:text-2xl',
              dueCount > 0 ? 'text-warning' : 'text-foreground',
            )}>
              {dueCount}
            </p>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:block sm:border-b-0 sm:p-5">
            <div className="flex items-center gap-2 sm:mb-2">
              <Play className="h-3.5 w-3.5 text-income" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">Active</p>
            </div>
            <p className="truncate text-base font-extrabold tabular-nums text-income sm:text-2xl">
              {activeCount}
            </p>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:block sm:border-b-0 sm:p-5">
            <div className="flex items-center gap-2 sm:mb-2">
              <Pause className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">Paused</p>
            </div>
            <p className="truncate text-base font-extrabold tabular-nums text-foreground sm:text-2xl">
              {pausedCount}
            </p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Your recurring transactions
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Pay early or late, skip one, or pause a rule without losing its schedule.
            </p>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-card shadow-card px-6 py-16 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-muted">
              <Repeat className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">No recurring transactions yet</p>
            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              Add rent, subscriptions or salary. Spendio reminds you when each one is due and records it when you pay.
            </p>
            <Button
              onClick={openCreate}
              variant="outline"
              size="sm"
              className="mt-4 gap-1.5"
              disabled={optionsUnavailable}
            >
              <Plus className="h-3.5 w-3.5" /> New recurring
            </Button>
          </div>
        ) : (
          <div className="grid items-start gap-3 2xl:grid-cols-2">
            {items.map(item => {
              const acc = accounts.find(a => a.id === item.account_id)
              const cat = categories.find(c => c.id === item.category_id)
              const title = billTitle(item, cat?.name)
              const status = billStatus(item, today)
              const urgent = needsAction(status)
              const canPay = status.state !== 'paused' && status.state !== 'done'
              const canSkip = canPay && item.total_installments === null &&
                (urgent || status.state === 'soon')
              const isConfirming = confirmingId === item.id
              const isToggling = toggleMutation.isPending && toggleMutation.variables?.id === item.id
              const paidOff = isPaidOff(item)

              return (
                <div
                  key={item.id}
                  className={cn(
                    'rounded-2xl bg-card shadow-card p-4 transition-colors sm:p-5',
                    item.is_active ? 'border-border' : 'border-dashed bg-muted/20',
                  )}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        item.is_active
                          ? item.type === 'expense'
                            ? 'bg-expense-soft text-expense'
                            : 'bg-income-soft text-income'
                          : 'bg-muted text-muted-foreground',
                      )}>
                        <Repeat className="h-4 w-4" aria-hidden="true" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className={cn(
                            'truncate text-sm font-medium',
                            item.is_active ? 'text-foreground' : 'text-muted-foreground',
                          )}>
                            {title}
                          </p>
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {FREQUENCY_LABELS[item.frequency]}
                          </span>
                          {item.total_installments !== null && (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                              Installment {item.paid_installments}/{item.total_installments}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {acc?.name || 'Unknown account'}
                          {cat ? `, ${cat.name}` : ''}
                        </p>
                        <p className="mt-1 truncate text-xs text-muted-foreground tabular-nums">
                          <span className={cn(
                            urgent ? 'rounded-full bg-warning-soft px-2 py-0.5 font-semibold text-warning' : 'font-medium text-foreground',
                          )}>
                            {billStatusLabel(item, status)}
                            {status.state === 'overdue' || status.state === 'soon'
                              ? `, ${format(parseISO(item.next_date), 'd MMM')}`
                              : ''}
                          </span>
                          {item.last_payment && (
                            <span className={urgent ? 'ml-2' : undefined}>
                              {urgent ? '' : ', '}
                              {item.type === 'income' ? 'last received' : 'last paid'}{' '}
                              {formatCurrency(item.last_payment.amount)} on {format(parseISO(item.last_payment.date), 'd MMM')}
                            </span>
                          )}
                        </p>
                        {item.total_installments !== null && (
                          <div className="mt-2 flex items-center gap-2">
                            <div
                              className="h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-muted"
                              role="progressbar"
                              aria-label={`${item.paid_installments} of ${item.total_installments} installments paid`}
                              aria-valuemin={0}
                              aria-valuemax={item.total_installments}
                              aria-valuenow={item.paid_installments}
                            >
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${(item.paid_installments / item.total_installments) * 100}%` }}
                              />
                            </div>
                            {!paidOff && (
                              <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                                {formatCurrency(item.amount * (item.total_installments - item.paid_installments))} left
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Phones: amount and icons, then Pay and Skip on a row of their own. */}
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:flex-nowrap sm:justify-end">
                      <p className={cn(
                        'order-1 shrink-0 text-sm font-semibold tabular-nums',
                        item.is_active
                          ? item.type === 'expense'
                            ? 'text-expense'
                            : 'text-income'
                          : 'text-muted-foreground',
                      )}>
                        {item.type === 'expense' ? '\u2212' : '+'}{formatCurrency(item.amount)}
                      </p>

                      {canPay && (
                        <div className="order-3 flex w-full items-center gap-2 sm:order-2 sm:w-auto">
                          {canSkip && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground"
                              aria-label={`Skip ${title} due ${format(parseISO(item.next_date), 'd MMM')}`}
                              onClick={() => bills.skip(item, title)}
                              disabled={bills.isSkipping(item.id)}
                            >
                              Skip
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 sm:flex-none"
                            aria-label={`${payVerb(item)} ${title}`}
                            onClick={() => bills.startPay(item, title)}
                            disabled={accounts.length === 0}
                          >
                            {payVerb(item)}
                          </Button>
                        </div>
                      )}
                      <div className="order-2 flex shrink-0 items-center gap-0.5 sm:order-3">
                        <Button
                          variant="ghost"
                          size="icon"
                         
                          aria-label={item.is_active ? `Pause ${title}` : `Resume ${title}`}
                          title={item.is_active ? 'Pause' : 'Resume'}
                          onClick={() => toggleActive(item)}
                          disabled={isToggling || paidOff}
                        >
                          {item.is_active
                            ? <Pause className="h-3.5 w-3.5" />
                            : <Play className="h-3.5 w-3.5" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                         
                          aria-label={`Edit ${title}`}
                          title="Edit"
                          onClick={() => openEdit(item)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Delete ${title}`}
                          title="Delete"
                          onClick={() => {
                            deleteMutation.reset()
                            setConfirmingId(item.id)
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {isConfirming && (
                    <InlineConfirm
                      className="mt-3"
                      title={`Delete “${title}”?`}
                      description="Its schedule and reminders stop. Payments already recorded are kept."
                      onCancel={() => setConfirmingId(null)}
                      onConfirm={() => handleDelete(item.id)}
                      isPending={deleteMutation.isPending && deleteMutation.variables === item.id}
                    />
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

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
      {bills.dialog}
    </div>
  )
}
