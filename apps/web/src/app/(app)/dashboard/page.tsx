'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { format, subMonths } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { ArrowRightLeft, Download, Plus, WalletCards } from 'lucide-react'
import { BalanceCard } from '@/components/dashboard/BalanceCard'
import { AccountsCard } from '@/components/dashboard/AccountsCard'
import { BillsCard } from '@/components/dashboard/BillsCard'
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton'
import { TransferDialog } from '@/components/dashboard/TransferDialog'
import { TransactionDialog } from '@/components/transactions/TransactionDialog'
import { ExpenseByCategoryCard } from '@/components/dashboard/ExpenseByCategoryCard'
import { SpendingTrendCard } from '@/components/dashboard/SpendingTrendCard'
import { RecentTransactionsCard } from '@/components/dashboard/RecentTransactionsCard'
import { SavingsGoalsCard } from '@/components/dashboard/SavingsGoalsCard'
import { PaylaterCard } from '@/components/dashboard/PaylaterCard'
import { ExportCsvDialog } from '@/components/dashboard/ExportCsvDialog'
import { ErrorNotice } from '@/components/ui/error-notice'
import { useAuth } from '@/lib/auth'
import { getPreference, setPreference } from '@/lib/api/preferences'
import { fetchDashboardData } from '@/lib/api/dashboard'
import { buildExpenseChart, type CategorySlice } from '@/lib/analytics/categories'
import {
  summariseMonth,
  summariseMonthThroughDay,
} from '@/lib/analytics/monthly'
import { queryKeys } from '@/lib/query-keys'
import { cn, formatCurrency } from '@/lib/utils'
import type {
  Account,
  CategoryWithColor,
  DailyTotal,
  MonthlyTotal,
  RecentTransaction,
} from '@/types/database'

interface Summary {
  totalBalance: number
  monthlyIncome: number
  monthlyExpense: number
  monthlyNet: number
  previousIncome: number
  previousExpense: number
  previousNet: number
}

interface DashboardView {
  summary: Summary
  accounts: Account[]
  recent: RecentTransaction[]
  categories: CategoryWithColor[]
  chart: CategorySlice[]
  monthlyTotals: MonthlyTotal[]
  dailyTotals: DailyTotal[]
  now: Date
}

function monthChange(current: number, previous: number) {
  // Without a previous-month baseline there is no meaningful comparison.
  if (previous === 0) return null
  const delta = current - previous
  if (delta === 0) return <>You’ve spent the same as by this day last month.</>
  const pct = Math.round((Math.abs(delta) / previous) * 100)
  return (
    <>
      You’ve spent{' '}
      <span className={cn('font-bold tabular-nums', delta < 0 ? 'text-income' : 'text-foreground')}>
        {formatCurrency(Math.abs(delta))} {delta < 0 ? 'less' : 'more'}
      </span>{' '}
      than by this day last month{pct > 0 && pct < 1000 ? ` (${pct}%)` : ''}.
    </>
  )
}

function QuickAction({
  icon: Icon, label, onClick, href, primary, disabled, title,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  onClick?: () => void
  href?: string
  primary?: boolean
  disabled?: boolean
  title?: string
}) {
  const className = cn(
    'flex min-h-[4.75rem] touch-manipulation flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-[0.8125rem] font-bold transition-[background-color,transform] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
    primary
      ? 'bg-primary text-primary-foreground hover:bg-[color-mix(in_oklab,var(--primary),black_8%)]'
      : 'bg-card text-foreground shadow-card hover:bg-muted',
  )
  const inner = (
    <>
      <Icon className="size-6" />
      {label}
    </>
  )
  if (href) return <Link href={href} className={className}>{inner}</Link>
  return <button type="button" onClick={onClick} disabled={disabled} title={title} className={className}>{inner}</button>
}

export default function DashboardPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [hideBalanceOverride, setHideBalanceOverride] = useState<boolean | null>(null)
  const [transferOpen, setTransferOpen] = useState(false)
  const [transactionOpen, setTransactionOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const dashboardQuery = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: async (): Promise<DashboardView> => {
      const now = new Date()
      const { accounts, recent, currentMonth, monthlyTotals, dailyTotals, categories } = await fetchDashboardData(now)
      const { income, expense, net } = summariseMonth(monthlyTotals, now)
      const previous = summariseMonthThroughDay(dailyTotals, subMonths(now, 1), now.getDate())

      return {
        summary: {
          totalBalance: accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0),
          monthlyIncome: income,
          monthlyExpense: expense,
          monthlyNet: net,
          previousIncome: previous.income,
          previousExpense: previous.expense,
          previousNet: previous.net,
        },
        accounts,
        recent,
        categories,
        chart: buildExpenseChart(currentMonth, categories),
        monthlyTotals,
        dailyTotals,
        now,
      }
    },
    enabled: Boolean(user),
  })
  const preferenceQuery = useQuery({
    queryKey: queryKeys.preferences.detail('hide_balance'),
    queryFn: () => getPreference<boolean>('hide_balance'),
    enabled: Boolean(user),
  })

  const view = dashboardQuery.data ?? null
  const hideBalance = hideBalanceOverride ?? (
    preferenceQuery.isError && preferenceQuery.data === undefined
      ? true
      : Boolean(preferenceQuery.data)
  )

  const preferenceMutation = useMutation({
    mutationFn: (value: boolean) => setPreference('hide_balance', value),
    onMutate: value => {
      const previous = hideBalanceOverride
      setHideBalanceOverride(value)
      return { previous }
    },
    onError: (_error, _value, context) => {
      setHideBalanceOverride(context?.previous ?? null)
    },
    onSuccess: (_data, value) => {
      queryClient.setQueryData(queryKeys.preferences.detail('hide_balance'), value)
    },
  })

  const savePreference = (value: boolean) => {
    if (!user) return
    preferenceMutation.mutate(value)
  }

  if (!user) return null
  // Keep the last good view on refresh errors; show the error only when empty.
  if (!view) {
    return dashboardQuery.isError
      ? <ErrorNotice error={dashboardQuery.error} onRetry={() => dashboardQuery.refetch()} />
      : <DashboardSkeleton />
  }

  // Wait for the saved privacy preference before rendering balances so a hidden
  // dashboard does not briefly show real amounts on first load.
  if (preferenceQuery.isPending) return <DashboardSkeleton />

  const { summary, accounts, recent, categories, chart, monthlyTotals, dailyTotals, now } = view
  const periodLabel = format(now, 'MMMM yyyy', { locale: idLocale })
  const mask = (value: number) => (hideBalance ? '••••••' : formatCurrency(value))
  const hasAccounts = accounts.length > 0
  const openAdd = () => setTransactionOpen(true)

  return (
    // Phones: one column. Wide screens: two columns, so the charts and every list
    // are in view at once. On phones the column wrappers dissolve (display: contents)
    // and `order` puts the cards back in the phone sequence.
    <div className="space-y-6 lg:space-y-8">
      <h1 className="sr-only">Home</h1>

      {preferenceQuery.isError && (
        <ErrorNotice
          error={preferenceQuery.error}
          onRetry={() => preferenceQuery.refetch()}
        />
      )}

      {preferenceMutation.error && <ErrorNotice error={preferenceMutation.error} />}

      <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] xl:items-start xl:gap-8">
        <div className="contents xl:flex xl:flex-col xl:gap-6">
          <div className="order-1 space-y-4 xl:order-none">
            <BalanceCard
              total={summary.totalBalance}
              income={summary.monthlyIncome}
              expense={summary.monthlyExpense}
              periodLabel={periodLabel}
              hidden={hideBalance}
              onToggleHidden={() => savePreference(!hideBalance)}
              footnote={hideBalance ? undefined : monthChange(summary.monthlyExpense, summary.previousExpense)}
            />

            <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2.5">
              {hasAccounts
                ? <QuickAction icon={Plus} label="Add" onClick={openAdd} primary />
                : <QuickAction icon={Plus} label="Account" href="/accounts" primary />}
              <QuickAction
                icon={ArrowRightLeft}
                label="Transfer"
                onClick={() => setTransferOpen(true)}
                disabled={accounts.length < 2}
                title={accounts.length < 2 ? 'Add at least two accounts to transfer' : undefined}
              />
              <QuickAction icon={WalletCards} label="Accounts" href="/accounts" />
              <QuickAction icon={Download} label="Export" onClick={() => setExportOpen(true)} />
            </nav>
          </div>

          <div className="order-8 xl:order-none">
            <SpendingTrendCard monthlyTotals={monthlyTotals} dailyTotals={dailyTotals} now={now} />
          </div>

          <div className="order-2 xl:order-none">
            <RecentTransactionsCard
              transactions={recent}
              categories={categories}
              onAdd={hasAccounts ? openAdd : undefined}
              hidden={hideBalance}
            />
          </div>
        </div>

        <div className="contents xl:flex xl:flex-col xl:gap-6">
          {/* Same order as the balance, so on phones it follows it by DOM order. */}
          <div className="order-1 empty:hidden xl:order-none">
            <BillsCard categories={categories} hidden={hideBalance} />
          </div>
          <div className="order-3 xl:order-none">
            <AccountsCard accounts={accounts} hidden={hideBalance} />
          </div>
          <div className="order-6 xl:order-none">
            <ExpenseByCategoryCard slices={chart} periodLabel={periodLabel} />
          </div>
          <div className="order-4 empty:hidden xl:order-none">
            <SavingsGoalsCard mask={mask} />
          </div>
          <div className="order-5 empty:hidden xl:order-none">
            <PaylaterCard mask={mask} />
          </div>
        </div>
      </div>

      <TransferDialog
        accounts={accounts}
        open={transferOpen}
        onOpenChange={setTransferOpen}
      />
      <ExportCsvDialog open={exportOpen} onOpenChange={setExportOpen} now={now} />
      <TransactionDialog
        open={transactionOpen}
        onOpenChange={setTransactionOpen}
        editing={null}
        accounts={accounts}
        categories={categories}
      />
    </div>
  )
}
