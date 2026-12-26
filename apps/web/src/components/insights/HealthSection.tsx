'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { InsightCard, compactCurrency, ink, signedMoney } from '@/components/insights/parts'
import {
  monthClock,
  niceAxis,
  projectMonthEnd,
  rankBudgets,
  scheduleToMonthEnd,
  typicalDailySpend,
  type BudgetHealth,
  type MonthClock,
  type Occurrence,
  type ScheduledItem,
} from '@/components/insights/health-math'
import { ErrorNotice } from '@/components/ui/error-notice'
import { buttonVariants } from '@/components/ui/button'
import { listBudgetsWithSpending, type BudgetWithSpent } from '@/lib/api/budgets'
import {
  monthPeriod,
  periodLabel,
  transactionsHref,
  type InsightsData,
  type Period,
} from '@/lib/api/insights'
import { listRecurring, type RecurringRow } from '@/lib/api/recurring'
import { queryKeys } from '@/lib/query-keys'
import { cn } from '@/lib/utils'

type AccountHistory = InsightsData['accountHistory']

export interface HealthSectionProps {
  /** The period picked on the page. */
  period: Period
  /** The account filter, if any. */
  accountId?: string
  accountHistory: AccountHistory
  /** Daily income/expense for `period`. */
  daily: InsightsData['daily']
  /** The hide-balances privacy preference. */
  hidden: boolean
  /** Formats money, or returns '••••••' when hidden. */
  mask: (value: number) => string
}

/**
 * Financial health: how balances moved over a year, how this month's budgets
 * are pacing, and where the balance is heading by the end of the month.
 *
 * Renders exactly three sibling cards, in this order, for the page's grid:
 * balances (#balances), budgets (#budgets), outlook (#outlook).
 */
export function HealthSection({
  period,
  accountId,
  accountHistory,
  daily,
  hidden,
  mask,
}: HealthSectionProps): React.JSX.Element {
  const [now] = useState(() => new Date())
  const clock = useMemo(() => monthClock(now), [now])

  return (
    <>
      <BalancesCard accountHistory={accountHistory} hidden={hidden} mask={mask} />
      <BudgetsCard accountId={accountId} clock={clock} mask={mask} />
      <OutlookCard
        period={period}
        accountId={accountId}
        accountHistory={accountHistory}
        daily={daily}
        hidden={hidden}
        mask={mask}
        clock={clock}
      />
    </>
  )
}

/* ------------------------------------------------------------------------- */
/* Shared bits                                                                */
/* ------------------------------------------------------------------------- */

/** A quiet text link in ink: the accent stays for the primary action and selection. */
function TextLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-md text-sm font-bold text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      {children}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  )
}

/** The header variant: a 44px target that does not push the title row taller. */
const headerLink = '-my-2 -mr-1 min-h-11 shrink-0 px-1'

/** A short stroke in the series colour: the key for a line. */
function LineKey({ color, strong = false, off = false }: { color: string; strong?: boolean; off?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block w-3.5 shrink-0 rounded-full transition-opacity', strong ? 'h-[3px]' : 'h-[2px]', off && 'opacity-25')}
      style={{ backgroundColor: color }}
    />
  )
}

function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('inline-block animate-pulse rounded bg-muted', className)} />
}

/* ------------------------------------------------------------------------- */
/* a. Balances over time                                                      */
/* ------------------------------------------------------------------------- */

const TOTAL = '__total'

interface BalancePoint {
  month: string
  axis: string
  label: string
  [series: string]: number | string
}

interface Series {
  key: string
  name: string
  color: string
  current: number
  change: number
  /** The net-worth line (or a lone account, which is its own total). */
  strong: boolean
}

function BalanceTooltip({
  active,
  payload,
  series,
  mask,
}: {
  active?: boolean
  payload?: Array<{ dataKey?: string | number; value?: number | string; payload?: BalancePoint }>
  series: Map<string, Series>
  mask: (value: number) => string
}) {
  // A masked figure gets no red either, or the colour would give the sign away.
  const hidden = mask(0).includes('•')
  const point = payload?.[0]?.payload
  if (!active || !point || !payload) return null
  const rows = payload
    .map(entry => ({ series: series.get(String(entry.dataKey)), value: Number(entry.value ?? 0) }))
    .filter((row): row is { series: Series; value: number } => Boolean(row.series))
    .sort((a, b) => Number(b.series.strong) - Number(a.series.strong) || b.value - a.value)
  const shown = rows.slice(0, 9)
  return (
    <div className="min-w-48 max-w-72 rounded-xl bg-card px-3 py-2.5 text-sm shadow-float">
      <p className="mb-1.5 font-bold text-foreground">{point.label}</p>
      <ul className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 tabular-nums">
        {shown.map(row => (
          <li key={row.series.key} className="contents">
            <LineKey color={row.series.color} strong={row.series.strong} />
            <span
              data-money
              className={cn(
                'text-right',
                row.series.strong ? 'font-extrabold' : 'font-semibold',
                row.value < 0 && !hidden ? 'text-destructive' : 'text-foreground',
              )}
            >
              {signedMoney(row.value, mask)}
            </span>
            <span className="truncate text-muted-foreground">{row.series.name}</span>
          </li>
        ))}
      </ul>
      {rows.length > shown.length && (
        <p className="mt-1 text-xs text-muted-foreground">and {rows.length - shown.length} more</p>
      )}
    </div>
  )
}

interface EndDotProps {
  cx?: number
  cy?: number
  index?: number
}

function BalancesCard({
  accountHistory,
  hidden,
  mask,
}: {
  accountHistory: AccountHistory
  hidden: boolean
  mask: (value: number) => string
}) {
  const [off, setOff] = useState<ReadonlySet<string>>(() => new Set())
  const [focus, setFocus] = useState<string | null>(null)
  const single = accountHistory.length === 1

  const data = useMemo<BalancePoint[]>(() => {
    const months = [...new Set(accountHistory.flatMap(a => a.points.map(p => p.month)))].sort()
    const byAccount = accountHistory.map(a => new Map(a.points.map(p => [p.month, p.balance])))
    return months.map(month => {
      const date = parseISO(`${month}-01`)
      const row: BalancePoint = {
        month,
        axis: format(date, 'MMM', { locale: idLocale }),
        label: format(date, 'MMMM yyyy', { locale: idLocale }),
      }
      let total = 0
      accountHistory.forEach((account, i) => {
        const balance = byAccount[i].get(month) ?? 0
        row[account.accountId] = balance
        total += balance
      })
      row[TOTAL] = total
      return row
    })
  }, [accountHistory])

  const series = useMemo(() => {
    const first = (key: string) => Number(data[0]?.[key] ?? 0)
    const accounts: Series[] = accountHistory.map(a => ({
      key: a.accountId,
      name: a.name,
      // One account is its own total: draw it in ink, like the total.
      color: single ? 'var(--color-foreground)' : a.color ?? ink(55),
      current: a.current,
      change: a.current - first(a.accountId),
      strong: single,
    }))
    const current = accountHistory.reduce((sum, a) => sum + a.current, 0)
    const total: Series = {
      key: TOTAL,
      name: 'Net worth',
      color: 'var(--color-foreground)',
      current,
      change: current - first(TOTAL),
      strong: true,
    }
    return { accounts, total, byKey: new Map([[TOTAL, total], ...accounts.map(s => [s.key, s] as const)]) }
  }, [accountHistory, data, single])

  const cardClass = 'scroll-mt-6'

  if (accountHistory.length === 0) {
    return (
      <InsightCard id="balances" title="Balances over time" className={cardClass}>
        <div className="flex min-h-48 flex-col items-center justify-center gap-1 text-center">
          <p className="text-sm text-muted-foreground">No accounts yet.</p>
          <p className="text-xs text-muted-foreground">Each account&apos;s balance is charted here, month by month.</p>
          <Link href="/accounts" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3')}>
            Add an account
          </Link>
        </div>
      </InsightCard>
    )
  }

  const firstMonth = data[0] ? parseISO(`${data[0].month}-01`) : null
  const lastMonth = data.length > 0 ? parseISO(`${data[data.length - 1].month}-01`) : null
  const since = firstMonth ? format(firstMonth, 'MMM yyyy', { locale: idLocale }) : ''
  const range = firstMonth && lastMonth
    ? `${format(firstMonth, 'MMM yyyy', { locale: idLocale })} – ${format(lastMonth, 'MMM yyyy', { locale: idLocale })}`
    : ''

  const visibleAccounts = series.accounts.filter(s => !off.has(s.key))
  const showTotal = !single && !off.has(TOTAL)
  const nothingShown = visibleAccounts.length === 0 && !showTotal
  const visibleKeys = [...(showTotal ? [TOTAL] : []), ...visibleAccounts.map(s => s.key)]
  const visibleValues = data.flatMap(row => visibleKeys.map(key => Number(row[key] ?? 0)))
  const lowest = visibleValues.length > 0 ? Math.min(...visibleValues) : 0
  const highest = visibleValues.length > 0 ? Math.max(...visibleValues) : 0
  // Recomputed from the lines on show, so hiding net worth rescales to the accounts.
  const axis = niceAxis(lowest, highest)
  const hasNegative = lowest < 0

  const toggle = (key: string) =>
    setOff(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const lineFor = (s: Series) => {
    const dimmed = focus !== null && focus !== s.key
    const last = data.length - 1
    return (
      <Line
        key={s.key}
        dataKey={s.key}
        name={s.name}
        type="linear"
        stroke={s.color}
        strokeWidth={s.strong ? 2.75 : 1.75}
        strokeOpacity={dimmed ? 0.16 : 1}
        strokeLinejoin="round"
        strokeLinecap="round"
        dot={(props: EndDotProps) =>
          props.index === last && props.cx !== undefined && props.cy !== undefined ? (
            <circle
              key={`${s.key}-end`}
              cx={props.cx}
              cy={props.cy}
              r={s.strong ? 4 : 3.25}
              fill={s.color}
              fillOpacity={dimmed ? 0.16 : 1}
              stroke="var(--color-card)"
              strokeWidth={2}
            />
          ) : (
            <g key={`${s.key}-${props.index}`} />
          )}
        activeDot={{ r: 4, stroke: 'var(--color-card)', strokeWidth: 2, fill: s.color }}
        isAnimationActive={false}
      />
    )
  }

  const rows = single ? series.accounts : [series.total, ...series.accounts]

  return (
    <InsightCard
      id="balances"
      title="Balances over time"
      description={`Month-end balance of each account, ${range}.${hidden ? ' Amounts are hidden.' : ''}`}
      className={cardClass}
    >
      <div className="@container">
        <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)] @3xl:gap-8">
          <div className="relative h-[240px] xl:h-[280px] @3xl:h-auto @3xl:min-h-[300px]">
            {nothingShown ? (
              <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-muted/50 text-sm text-muted-foreground">
                Pick net worth or an account below to plot it.
              </div>
            ) : (
              <div className="absolute inset-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--color-border)" />
                    <XAxis
                      dataKey="axis"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
                      interval="equidistantPreserveEnd"
                      minTickGap={6}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={hidden ? false : { fontSize: 11, fill: 'var(--color-muted-foreground)' }}
                      tickFormatter={compactCurrency}
                      width={hidden ? 8 : 44}
                      domain={axis.domain}
                      ticks={axis.ticks}
                      interval={0}
                      allowDataOverflow
                    />
                    {hasNegative && <ReferenceLine y={0} stroke="var(--color-muted-foreground)" strokeOpacity={0.5} />}
                    <Tooltip
                      content={<BalanceTooltip series={series.byKey} mask={mask} />}
                      cursor={{ stroke: 'var(--color-muted-foreground)', strokeOpacity: 0.35, strokeWidth: 1 }}
                      isAnimationActive={false}
                    />
                    {visibleAccounts.map(lineFor)}
                    {showTotal && lineFor(series.total)}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="min-w-0">
            <table className="w-full text-sm tabular-nums">
              <caption className="sr-only">
                Balance of each account now and its change since the end of {since}.
                {!single && ' Select a row to show or hide its line in the chart.'}
              </caption>
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th scope="col" className="pb-1.5 text-left font-semibold">Account</th>
                  <th scope="col" className="pb-1.5 pl-3 text-right font-semibold">Now</th>
                  <th scope="col" className="pb-1.5 pl-3 text-right font-semibold whitespace-nowrap">Since {since}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(s => {
                  const isOff = off.has(s.key)
                  const name = (
                    <>
                      <LineKey color={s.color} strong={s.strong} off={isOff} />
                      <span className={cn('min-w-0 truncate', s.strong ? 'font-bold' : 'font-medium', isOff ? 'text-muted-foreground' : 'text-foreground')}>
                        {s.name}
                      </span>
                    </>
                  )
                  return (
                    <tr
                      key={s.key}
                      className={cn('relative border-t border-border transition-colors', !single && 'hover:bg-muted')}
                      onMouseEnter={() => !single && !isOff && setFocus(s.key)}
                      onMouseLeave={() => setFocus(null)}
                    >
                      <th scope="row" className="w-full max-w-0 py-0 text-left font-normal">
                        {single ? (
                          <span className="flex min-h-10 items-center gap-2.5 sm:min-h-9">{name}</span>
                        ) : (
                          <button
                            type="button"
                            aria-pressed={!isOff}
                            title={isOff ? 'Show in the chart' : 'Hide from the chart'}
                            onClick={() => {
                              toggle(s.key)
                              setFocus(null)
                            }}
                            onFocus={() => !isOff && setFocus(s.key)}
                            onBlur={() => setFocus(null)}
                            className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 text-left sm:min-h-9 outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
                          >
                            {name}
                          </button>
                        )}
                      </th>
                      <td
                        data-money
                        className={cn(
                          'py-2 pl-3 text-right whitespace-nowrap',
                          s.strong ? 'font-bold' : 'font-semibold',
                          isOff ? 'text-muted-foreground' : s.current < 0 && !hidden ? 'text-destructive' : 'text-foreground',
                        )}
                      >
                        {signedMoney(s.current, mask)}
                      </td>
                      <td
                        data-money
                        className={cn(
                          'py-2 pl-3 text-right whitespace-nowrap',
                          s.change === 0 || isOff ? 'text-muted-foreground' : 'text-foreground',
                          s.strong && 'font-semibold',
                        )}
                      >
                        {s.change === 0 && !hidden
                          ? <><span aria-hidden="true">—</span><span className="sr-only">No change</span></>
                          : signedMoney(s.change, mask, true)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!single && (
              <p className="mt-2 text-xs text-muted-foreground">Select a row to show or hide its line; point at one to pick it out.</p>
            )}
          </div>
        </div>
      </div>
    </InsightCard>
  )
}

/* ------------------------------------------------------------------------- */
/* b. Budgets this month                                                      */
/* ------------------------------------------------------------------------- */

const MAX_BUDGETS = 8

const STATUS_LABEL: Record<BudgetHealth['status'], string> = {
  over: 'Over',
  ahead: 'Ahead of pace',
  'on-pace': 'On pace',
}

function PaceBar({ health, pace }: { health: BudgetHealth; pace: number }) {
  const fill = health.status === 'over'
    ? 'var(--color-destructive)'
    : health.status === 'ahead' ? 'var(--color-warning)' : ink(70)
  return (
    <span className="relative block h-2" aria-hidden="true">
      <span className="absolute inset-0 overflow-hidden rounded-full" style={{ backgroundColor: ink(9) }}>
        <span
          className="block h-full rounded-full"
          style={{ width: `${Math.min(health.ratio, 1) * 100}%`, backgroundColor: fill }}
        />
      </span>
      <span
        className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card"
        style={{ left: `${pace * 100}%` }}
      />
    </span>
  )
}

/** Estimates read as estimates: to the nearest thousand, or down to the hundred for an allowance. */
const roundEstimate = (value: number) => Math.round(value / 1000) * 1000
const floorAllowance = (value: number) => Math.max(0, Math.floor(value / 100) * 100)

function BudgetRow({
  budget,
  clock,
  mask,
}: {
  budget: BudgetWithSpent & { health: BudgetHealth }
  clock: MonthClock
  mask: (value: number) => string
}) {
  const { health } = budget
  const name = budget.category?.name ?? 'Budget'
  const percent = Number.isFinite(health.ratio) ? Math.round(health.ratio * 100) : null
  const detail = health.status === 'over'
    ? `${mask(-health.remaining)} over`
    : health.status === 'ahead'
      ? `${mask(health.remaining)} left, on course for ${mask(roundEstimate(health.projected))}`
      : `${mask(health.remaining)} left, ${mask(floorAllowance(health.perDay ?? 0))} a day`
  return (
    <li className="border-b border-border">
      <Link
        href={transactionsHref(monthPeriod(clock.month), { categoryId: budget.category_id })}
        className="-mx-2 block rounded-lg px-2 py-3 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-baseline gap-2.5">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 -translate-y-px rounded-full"
            style={{ backgroundColor: budget.category?.color ?? ink(40) }}
          />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{name}</span>
          <span className="shrink-0 text-sm tabular-nums whitespace-nowrap">
            <span data-money className="font-semibold text-foreground">{mask(budget.spent)}</span>
            <span data-money className="text-muted-foreground"> / {mask(budget.amount)}</span>
          </span>
        </span>
        <span className="mt-2 block">
          <PaceBar health={health} pace={clock.pace} />
        </span>
        <span className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs tabular-nums">
          <span
            className={cn(
              'font-semibold',
              health.status === 'over' ? 'text-destructive' : health.status === 'ahead' ? 'text-warning' : 'text-muted-foreground',
            )}
          >
            {STATUS_LABEL[health.status]}
            {percent !== null && <span className="font-normal text-muted-foreground">, {percent}% used</span>}
          </span>
          <span data-money className="text-muted-foreground">{detail}</span>
        </span>
      </Link>
    </li>
  )
}

function BudgetsCard({
  accountId,
  clock,
  mask,
}: {
  accountId?: string
  clock: MonthClock
  mask: (value: number) => string
}) {
  const query = useQuery({
    queryKey: queryKeys.budgets.list('monthly', 0),
    queryFn: () => listBudgetsWithSpending('monthly', 0),
  })
  const ranked = useMemo(() => rankBudgets(query.data ?? [], clock), [query.data, clock])
  const monthName = format(parseISO(clock.monthStart), 'MMMM yyyy', { locale: idLocale })
  const monthOnly = format(parseISO(clock.monthStart), 'MMMM', { locale: idLocale })
  const pacePercent = Math.round(clock.pace * 100)
  const shown = ranked.slice(0, MAX_BUDGETS)
  const spent = ranked.reduce((sum, b) => sum + b.spent, 0)
  const limit = ranked.reduce((sum, b) => sum + b.amount, 0)
  const over = ranked.filter(b => b.health.status === 'over').length
  const ahead = ranked.filter(b => b.health.status === 'ahead').length

  // Budgets count every account, whatever the page's account filter says.
  const description = `${monthName}, day ${clock.day} of ${clock.daysInMonth}${accountId ? ', all accounts' : ''}`

  let body: React.ReactNode
  if (query.isPending) {
    body = (
      <ul className="grid gap-x-8 gap-y-5 py-2 @3xl:grid-cols-2" aria-label="Loading budgets">
        {[0, 1, 2, 3].map(i => (
          <li key={i} className="space-y-2">
            <span className="flex justify-between"><Skeleton className="h-4 w-28" /><Skeleton className="h-4 w-36" /></span>
            <Skeleton className="block h-2 w-full" />
          </li>
        ))}
      </ul>
    )
  } else if (query.isError && !query.data) {
    body = <ErrorNotice error={query.error} onRetry={() => query.refetch()} />
  } else if (ranked.length === 0) {
    body = (
      <div className="flex min-h-32 flex-col items-start justify-center gap-1">
        <p className="text-sm font-semibold text-foreground">No budgets for {monthOnly}.</p>
        <p className="text-sm text-muted-foreground">
          A monthly budget shows here whether its category is spending faster than the month is passing.
        </p>
        <Link href="/budgets" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3')}>
          Set a budget
        </Link>
      </div>
    )
  } else {
    body = (
      <>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-3 text-sm tabular-nums">
          <p className="text-muted-foreground">
            <span data-money className="font-bold text-foreground">{mask(spent)}</span>
            {' of '}
            <span data-money>{mask(limit)}</span>
            {' across '}
            {ranked.length} {ranked.length === 1 ? 'budget' : 'budgets'}
            {over + ahead > 0 && (
              <>
                {', '}
                {[over > 0 && `${over} over`, ahead > 0 && `${ahead} ahead of pace`].filter(Boolean).join(', ')}
              </>
            )}
          </p>
          <p className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <span aria-hidden="true" className="h-3 w-0.5 rounded-full bg-foreground" />
            Today: {pacePercent}% of the month gone
          </p>
        </div>
        <ul className="grid gap-x-8 @3xl:grid-cols-2">
          {shown.map(budget => <BudgetRow key={budget.id} budget={budget} clock={clock} mask={mask} />)}
        </ul>
        {ranked.length > shown.length && (
          <p className="pt-3 text-sm">
            <TextLink href="/budgets">{ranked.length - shown.length} more on the Budgets page</TextLink>
          </p>
        )}
      </>
    )
  }

  return (
    <InsightCard
      id="budgets"
      title="Budgets this month"
      description={description}
      action={ranked.length > 0 ? <TextLink href="/budgets" className={headerLink}>All budgets</TextLink> : undefined}
      className="scroll-mt-6"
    >
      <div className="@container">{body}</div>
    </InsightCard>
  )
}

/* ------------------------------------------------------------------------- */
/* c. Month-end outlook                                                       */
/* ------------------------------------------------------------------------- */

const MAX_LINES = 4

function datesLabel(occurrences: Occurrence[]): string {
  const dates = occurrences.map(o => parseISO(o.date))
  const sameMonth = dates.every(d => d.getMonth() === dates[0].getMonth() && d.getFullYear() === dates[0].getFullYear())
  if (sameMonth) {
    return `${dates.map(d => d.getDate()).join(', ')} ${format(dates[0], 'MMM', { locale: idLocale })}`
  }
  return dates.map(d => format(d, 'd MMM', { locale: idLocale })).join(', ')
}

function installmentLabel(item: ScheduledItem<RecurringRow>): string | null {
  const total = item.rule.total_installments
  if (total === null) return null
  const numbers = item.occurrences.map(o => o.installment ?? 0)
  return numbers.length === 1
    ? `${numbers[0]} of ${total}`
    : `${numbers[0]}–${numbers[numbers.length - 1]} of ${total}`
}

/** A line of the ledger: a label (with an optional note under it) and an amount. */
function LedgerRow({
  label,
  note,
  value,
  tone = 'ink',
  sub = false,
  loading = false,
}: {
  label: React.ReactNode
  note?: React.ReactNode
  value: React.ReactNode
  tone?: 'ink' | 'income' | 'negative' | 'muted'
  sub?: boolean
  loading?: boolean
}) {
  return (
    <tr className={cn(!sub && 'border-t border-border first:border-t-0')}>
      <th
        scope="row"
        className={cn(
          'w-full max-w-0 text-left align-baseline',
          sub ? 'py-0.5 pl-3 text-xs font-normal text-muted-foreground' : 'pt-2.5 pb-1 font-medium text-foreground',
        )}
      >
        <span className={cn('block', sub ? 'text-pretty' : 'truncate')}>{label}</span>
        {note && <span className="block truncate text-xs font-normal text-muted-foreground">{note}</span>}
      </th>
      <td
        data-money
        className={cn(
          'pl-4 text-right align-baseline whitespace-nowrap',
          sub ? 'py-0.5 text-xs' : 'pt-2.5 pb-1 font-semibold',
          tone === 'income' && 'text-income',
          tone === 'negative' && 'text-destructive',
          tone === 'muted' && 'text-muted-foreground',
          tone === 'ink' && (sub ? 'text-muted-foreground' : 'text-foreground'),
        )}
      >
        {loading ? <Skeleton className="h-3.5 w-20 align-middle" /> : value}
      </td>
    </tr>
  )
}

function ScheduleGroup({
  label,
  items,
  mask,
  hidden,
  accountName,
}: {
  label: string
  items: Array<ScheduledItem<RecurringRow>>
  mask: (value: number) => string
  hidden: boolean
  accountName: (id: string) => string | null
}) {
  const signed = (item: ScheduledItem<RecurringRow>) => (item.rule.type === 'income' ? item.total : -item.total)
  const total = items.reduce((sum, item) => sum + signed(item), 0)
  const shown = items.slice(0, MAX_LINES)
  const rest = items.slice(MAX_LINES)
  const count = items.reduce((sum, item) => sum + item.occurrences.length, 0)
  return (
    <>
      <LedgerRow
        label={label}
        note={`${count} ${count === 1 ? 'payment' : 'payments'}`}
        value={signedMoney(total, mask, true)}
        tone={total > 0 && !hidden ? 'income' : 'ink'}
      />
      {shown.map(item => {
        const meta = [accountName(item.rule.account_id), datesLabel(item.occurrences), installmentLabel(item)]
          .filter(Boolean)
          .join(', ')
        const name = item.rule.description?.trim() || (item.rule.type === 'income' ? 'Income' : 'Expense')
        return (
          <LedgerRow
            key={`${item.rule.id}-${item.overdue}`}
            sub
            label={<><span className="text-foreground/80">{name}</span>{meta ? `, ${meta}` : ''}</>}
            value={signedMoney(signed(item), mask, true)}
          />
        )
      })}
      {rest.length > 0 && (
        <LedgerRow
          sub
          label={`${rest.length} more`}
          value={signedMoney(rest.reduce((sum, item) => sum + signed(item), 0), mask, true)}
        />
      )}
    </>
  )
}

function OutlookCard({
  period,
  accountId,
  accountHistory,
  daily,
  hidden,
  mask,
  clock,
}: {
  period: Period
  accountId?: string
  accountHistory: AccountHistory
  daily: InsightsData['daily']
  hidden: boolean
  mask: (value: number) => string
  clock: MonthClock
}) {
  const query = useQuery({ queryKey: queryKeys.recurring.list, queryFn: listRecurring })
  const accounts = accountId ? accountHistory.filter(a => a.accountId === accountId) : accountHistory
  const filteredName = accountId ? accounts[0]?.name ?? null : null
  const names = useMemo(() => new Map(accountHistory.map(a => [a.accountId, a.name])), [accountHistory])
  const accountName = (id: string) => (accountId || accountHistory.length < 2 ? null : names.get(id) ?? null)

  const schedule = useMemo(
    () => scheduleToMonthEnd(query.data ?? [], clock, accountId),
    [query.data, clock, accountId],
  )
  const typical = useMemo(() => typicalDailySpend(daily, clock), [daily, clock])
  const balanceNow = accounts.reduce((sum, a) => sum + a.current, 0)
  const projection = projectMonthEnd({ balanceNow, schedule, typical: typical.amount, daysLeft: clock.daysLeft })

  const monthEnd = parseISO(clock.monthEnd)
  const endLabel = format(monthEnd, 'd MMM', { locale: idLocale })
  const description = clock.daysLeft === 0
    ? `The month ends today${filteredName ? `, ${filteredName}` : ''}`
    : `${format(monthEnd, 'd MMMM', { locale: idLocale })}, ${clock.daysLeft} ${clock.daysLeft === 1 ? 'day' : 'days'} left${filteredName ? `, ${filteredName}` : ''}`

  if (accounts.length === 0) {
    return (
      <InsightCard id="outlook" title="Month-end outlook" description={description} className="scroll-mt-6 xl:self-start">
        <div className="flex min-h-40 flex-col items-start justify-center gap-1">
          <p className="text-sm text-muted-foreground">Add an account to see where its balance is heading by {endLabel}.</p>
          <Link href="/accounts" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3')}>
            Add an account
          </Link>
        </div>
      </InsightCard>
    )
  }

  const loading = query.isPending
  const failed = query.isError && !query.data
  const income = schedule.upcoming.filter(i => i.rule.type === 'income')
  const expenses = schedule.upcoming.filter(i => i.rule.type === 'expense')
  const nothingScheduled = !loading && !failed && schedule.upcoming.length === 0 && schedule.overdue.length === 0

  const finished = `${typical.days} finished ${typical.days === 1 ? 'day' : 'days'}`
  const typicalNote = typical.method === 'month'
    ? `Your daily average is this month\u2019s spending so far divided by its ${finished}. Recurring payments still to come are counted above, not in it.`
    : typical.days === 0
      ? 'There is no spending in the period picked, so everyday spending counts as nothing.'
      : `Your daily average comes from ${periodLabel(period)} (${typical.days} days), the period picked above, as it leaves this month out.`

  return (
    <InsightCard
      id="outlook"
      title="Month-end outlook"
      description={description}
      action={<TextLink href="/recurring" className={headerLink}>Recurring</TextLink>}
      className="scroll-mt-6 xl:self-start"
    >
      <table className="w-full text-sm tabular-nums">
        <caption className="sr-only">How the projected balance on {endLabel} is worked out</caption>
        <tbody>
          <LedgerRow
            label="Balance now"
            note={filteredName ?? `${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}`}
            value={signedMoney(projection.balanceNow, mask)}
            tone={projection.balanceNow < 0 && !hidden ? 'negative' : 'ink'}
          />
          {loading && (
            <>
              <LedgerRow label="Recurring income" value={null} loading />
              <LedgerRow label="Recurring expenses" value={null} loading />
            </>
          )}
          {failed && (
            <LedgerRow
              label="Recurring"
              note={
                <>
                  Could not load, so it is left out.{' '}
                  <button
                    type="button"
                    onClick={() => query.refetch()}
                    className="inline-flex items-center gap-0.5 rounded-sm font-bold text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Retry
                    <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  </button>
                </>
              }
              value={signedMoney(0, mask)}
              tone="muted"
            />
          )}
          {nothingScheduled && (
            <LedgerRow label="Recurring" note={`Nothing due before ${endLabel}`} value={signedMoney(0, mask)} tone="muted" />
          )}
          {income.length > 0 && (
            <ScheduleGroup label="Recurring income" items={income} mask={mask} hidden={hidden} accountName={accountName} />
          )}
          {expenses.length > 0 && (
            <ScheduleGroup label="Recurring expenses" items={expenses} mask={mask} hidden={hidden} accountName={accountName} />
          )}
          {schedule.overdue.length > 0 && (
            <ScheduleGroup label="Overdue, not posted yet" items={schedule.overdue} mask={mask} hidden={hidden} accountName={accountName} />
          )}
          <LedgerRow
            label="Everyday spending"
            note={clock.daysLeft === 0
              ? 'No days left'
              : `${clock.daysLeft} ${clock.daysLeft === 1 ? 'day' : 'days'} × ${mask(projection.perDay)}, your daily average`}
            // `|| 0` turns −0 into 0, which Intl would print as "-Rp 0".
            value={signedMoney(-projection.everyday || 0, mask)}
          />
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-foreground">
            <th scope="row" className="pt-3 text-left font-bold text-foreground">Projected, {endLabel}</th>
            <td
              data-money
              className={cn(
                'pt-3 pl-4 text-right text-base font-extrabold whitespace-nowrap',
                projection.projected < 0 && !hidden ? 'text-destructive' : 'text-foreground',
              )}
            >
              {loading ? <Skeleton className="h-4 w-24 align-middle" /> : signedMoney(projection.projected, mask)}
            </td>
          </tr>
          <tr>
            <th scope="row" className="pt-0.5 text-left text-xs font-normal text-muted-foreground">Change from now</th>
            <td data-money className="pt-0.5 pl-4 text-right text-xs whitespace-nowrap text-muted-foreground">
              {loading ? null : signedMoney(projection.change, mask, true)}
            </td>
          </tr>
        </tfoot>
      </table>

      <div className="mt-4 space-y-1 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
        <p>{typicalNote}</p>
        <p>
          Recurring counts active rules due by {endLabel}{filteredName ? ` on ${filteredName}` : ''}, installments included.
          {schedule.overdue.length > 0 && ' Overdue ones post the next time Recurring opens.'}
        </p>
      </div>
    </InsightCard>
  )
}
