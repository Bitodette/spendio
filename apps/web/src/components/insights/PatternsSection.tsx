'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  differenceInCalendarDays,
  format,
  parseISO,
  startOfWeek,
} from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { CategoryGlyph } from '@/components/category-glyph'
import { InsightCard, ink, signedMoney } from '@/components/insights/parts'
import { transactionsHref, type InsightsData, type Period } from '@/lib/api/insights'
import {
  WEEKDAYS,
  WEEKDAY_NAMES,
  intensityScale,
  weekdayAverages,
  type CategoryMeta,
} from '@/lib/analytics/insights'
import { cn } from '@/lib/utils'

const LEVEL_FILL = ['var(--color-secondary)', ink(16), ink(34), ink(58), ink(88)] as const

function todayIso() {
  return format(new Date(), 'yyyy-MM-dd')
}

/* ------------------------------------------------------------------------- */
/* Spending calendar                                                          */
/* ------------------------------------------------------------------------- */

type Day = InsightsData['daily'][number]

function DayCell({
  day,
  level,
  future,
  accountId,
  money,
  showNumber,
  size,
}: {
  day: Day
  level: 0 | 1 | 2 | 3 | 4
  future: boolean
  accountId?: string
  money: (value: number) => string
  showNumber: boolean
  size: 'large' | 'small'
}) {
  const date = parseISO(day.date)
  const label = `${format(date, 'EEEE d MMMM yyyy', { locale: idLocale })}: ${
    future ? 'not yet' : day.expense > 0 ? `${money(day.expense)} spent in ${day.count} ${day.count === 1 ? 'transaction' : 'transactions'}` : 'no spending'
  }`
  const dark = level >= 3
  const className = cn(
    'relative flex items-start justify-start rounded-md text-[11px] font-semibold tabular-nums transition-[box-shadow]',
    size === 'large' ? 'aspect-[1.35] p-1.5 sm:aspect-[1.6]' : 'aspect-square w-full rounded-[3px]',
    future && 'opacity-40',
    'hover:ring-2 hover:ring-ring/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  )
  const style = {
    backgroundColor: future ? 'transparent' : LEVEL_FILL[level],
    boxShadow: future ? 'inset 0 0 0 1px var(--color-border)' : undefined,
    color: dark ? 'var(--color-card)' : 'var(--color-muted-foreground)',
  }
  const content = showNumber ? <span aria-hidden="true">{format(date, 'd')}</span> : null
  if (future || day.count === 0) {
    return (
      <span role="img" aria-label={label} title={label} className={className} style={style}>
        {content}
      </span>
    )
  }
  return (
    <Link
      href={transactionsHref({ from: day.date, to: day.date }, { accountId })}
      aria-label={label}
      title={label}
      className={className}
      style={style}
    >
      {content}
      {size === 'large' && day.expense > 0 && (
        <span
          aria-hidden="true"
          className="absolute inset-x-1.5 bottom-1 hidden truncate text-[10.5px] font-bold xl:block"
        >
          {money(day.expense).replace(/^Rp\s?/, '')}
        </span>
      )}
    </Link>
  )
}

function SpendingCalendar({
  data,
  accountId,
  money,
}: {
  data: InsightsData
  accountId?: string
  money: (value: number) => string
}) {
  const today = todayIso()
  const days = data.daily
  const scale = useMemo(() => intensityScale(days.filter(d => d.date <= today).map(d => d.expense)), [days, today])
  const elapsed = days.filter(d => d.date <= today)
  const spendingDays = elapsed.filter(d => d.expense > 0)
  const noSpend = elapsed.length - spendingDays.length
  const perSpendingDay = spendingDays.length > 0 ? spendingDays.reduce((sum, d) => sum + d.expense, 0) / spendingDays.length : 0
  const biggest = spendingDays.reduce<Day | null>((a, b) => (!a || b.expense > a.expense ? b : a), null)

  // Up to about two months reads best as a calendar; longer periods as a
  // year-style strip of weeks, one column per week.
  const asCalendar = days.length <= 62
  const start = days.length > 0 ? parseISO(days[0].date) : new Date()
  const gridStart = startOfWeek(start, { weekStartsOn: 1 })
  const lead = differenceInCalendarDays(start, gridStart)

  const weeks = useMemo(() => {
    if (asCalendar) return []
    const columns: Array<Array<Day | null>> = []
    let column: Array<Day | null> = Array.from({ length: lead }, () => null)
    for (const day of days) {
      column.push(day)
      if (column.length === 7) {
        columns.push(column)
        column = []
      }
    }
    if (column.length > 0) columns.push([...column, ...Array.from({ length: 7 - column.length }, () => null)])
    return columns
  }, [asCalendar, days, lead])

  // A month's name sits above the first column that begins in it.
  const monthLabels = useMemo(() => {
    let previous = ''
    return weeks.map(week => {
      const first = week.find(Boolean)
      const key = first ? first.date.slice(0, 7) : ''
      if (!first || key === previous) return ''
      previous = key
      return format(parseISO(first.date), 'MMM', { locale: idLocale })
    })
  }, [weeks])

  return (
    <InsightCard
      id="calendar"
      title="Daily spending"
      description="Darker days cost more. Pick a day to see what you spent."
    >
      {days.length === 0 ? null : asCalendar ? (
        <div>
          <div className="grid grid-cols-7 gap-1.5 pb-1.5 text-center text-[11px] font-semibold text-muted-foreground" aria-hidden="true">
            {WEEKDAYS.map(w => <span key={w}>{w}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: lead }, (_, i) => <span key={`lead-${i}`} aria-hidden="true" />)}
            {days.map(day => (
              <DayCell
                key={day.date}
                day={day}
                level={scale(day.expense)}
                future={day.date > today}
                accountId={accountId}
                money={money}
                showNumber
                size="large"
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div
            className="grid grid-flow-col gap-[3px]"
            style={{
              gridTemplateRows: 'auto repeat(7, auto)',
              gridTemplateColumns: `auto repeat(${weeks.length}, minmax(10px, 22px))`,
            }}
          >
            <span aria-hidden="true" />
            {WEEKDAYS.map((w, i) => (
              <span key={w} aria-hidden="true" className="flex items-center pr-1.5 text-[10px] font-semibold leading-none text-muted-foreground">
                {i % 2 === 0 ? w : ''}
              </span>
            ))}
            {weeks.map((week, index) => {
              return (
                <div key={index} className="contents">
                  <span className="h-4 overflow-visible whitespace-nowrap text-[11px] font-semibold text-muted-foreground" aria-hidden="true">
                    {monthLabels[index]}
                  </span>
                  {week.map((day, row) =>
                    day ? (
                      <DayCell
                        key={day.date}
                        day={day}
                        level={scale(day.expense)}
                        future={day.date > today}
                        accountId={accountId}
                        money={money}
                        showNumber={false}
                        size="small"
                      />
                    ) : (
                      <span key={`empty-${index}-${row}`} aria-hidden="true" className="aspect-square w-full" />
                    ),
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <dl className="grid grid-cols-3 gap-x-6 text-[0.8125rem]">
          <div>
            <dt className="text-muted-foreground">Per spending day</dt>
            <dd data-money className="font-bold tabular-nums text-foreground">{money(perSpendingDay)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">No-spend days</dt>
            <dd className="font-bold tabular-nums text-foreground">{noSpend} of {elapsed.length}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Biggest day</dt>
            <dd className="font-bold tabular-nums text-foreground">
              {biggest ? format(parseISO(biggest.date), 'd MMM', { locale: idLocale }) : '\u2014'}
            </dd>
          </div>
        </dl>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground" aria-hidden="true">
          Less
          {LEVEL_FILL.map((fill, i) => <span key={i} className="size-3 rounded-[3px]" style={{ backgroundColor: fill }} />)}
          More
        </div>
      </div>
    </InsightCard>
  )
}

/* ------------------------------------------------------------------------- */
/* Weekdays                                                                   */
/* ------------------------------------------------------------------------- */

function WeekdayCard({ data, money }: { data: InsightsData; money: (value: number) => string }) {
  const today = todayIso()
  const rows = useMemo(() => weekdayAverages(data.daily, today), [data.daily, today])
  const max = Math.max(...rows.map(r => r.average), 0)
  const top = max > 0 ? rows.reduce((a, b) => (b.average > a.average ? b : a)) : null
  const weekend = rows.slice(5).reduce((s, r) => s + r.total, 0)
  const weekendDays = rows.slice(5).reduce((s, r) => s + r.days, 0)
  const weekdayTotal = rows.slice(0, 5).reduce((s, r) => s + r.total, 0)
  const weekdayDays = rows.slice(0, 5).reduce((s, r) => s + r.days, 0)
  const weekendAvg = weekendDays > 0 ? weekend / weekendDays : 0
  const weekdayAvg = weekdayDays > 0 ? weekdayTotal / weekdayDays : 0

  return (
    <InsightCard
      id="weekdays"
      title="By day of the week"
      description={top ? `${WEEKDAY_NAMES[top.weekday]} cost the most, ${money(top.average)} on average.` : 'Average spending on each day.'}
    >
      <ul className="space-y-2.5">
        {rows.map(row => {
          const width = max > 0 ? (row.average / max) * 100 : 0
          const isTop = top?.weekday === row.weekday
          return (
            <li key={row.weekday} className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3">
              <span className="text-[0.8125rem] font-semibold text-muted-foreground">{row.label}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${width}%`, backgroundColor: isTop ? ink(100) : ink(34) }}
                />
              </span>
              <span data-money className={cn('min-w-20 text-right text-[0.8125rem] tabular-nums', isTop ? 'font-extrabold text-foreground' : 'font-semibold text-foreground')}>
                {money(row.average)}
              </span>
            </li>
          )
        })}
      </ul>
      {max > 0 && (
        <p className="mt-4 border-t border-border pt-3 text-[0.8125rem] text-muted-foreground">
          Weekends average <span data-money className="font-bold tabular-nums text-foreground">{money(weekendAvg)}</span> a day,
          weekdays <span data-money className="font-bold tabular-nums text-foreground">{money(weekdayAvg)}</span>.
        </p>
      )}
    </InsightCard>
  )
}

/* ------------------------------------------------------------------------- */
/* Biggest expenses and most frequent places                                  */
/* ------------------------------------------------------------------------- */

function BiggestExpenses({
  data,
  categories,
  accountId,
  money,
}: {
  data: InsightsData
  categories: CategoryMeta[]
  accountId?: string
  money: (value: number) => string
}) {
  const [expanded, setExpanded] = useState(false)
  const byId = new Map(categories.map(c => [c.id, c]))
  const accountNames = new Map(data.accountHistory.map(a => [a.accountId, a.name]))
  // All ten on desktop, where the card sits beside a ten-row list; five on a phone until asked.
  const rows = data.topTransactions
  const total = data.current.expense
  const topShare = total > 0 ? data.topTransactions.slice(0, 5).reduce((s, t) => s + t.amount, 0) / total : 0

  return (
    <InsightCard
      id="biggest"
      title="Biggest expenses"
      description={
        data.topTransactions.length > 0
          ? `The top ${Math.min(5, data.topTransactions.length)} alone make up ${Math.round(topShare * 100)}% of your spending.`
          : undefined
      }
    >
      {data.topTransactions.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No spending in this period.</p>
      ) : (
        <>
          <ol className="divide-y divide-border">
            {rows.map((tx, index) => {
              const category = tx.categoryId ? byId.get(tx.categoryId) : undefined
              return (
                <li key={tx.id} className={cn(index >= 5 && !expanded && 'max-lg:hidden')}>
                  <Link
                    href={transactionsHref({ from: tx.date, to: tx.date }, { accountId })}
                    className="-mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <CategoryGlyph name={category?.name} type="expense" color={category?.color} icon={category?.icon} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {tx.description || category?.name || 'Expense'}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {format(parseISO(tx.date), 'd MMM yyyy', { locale: idLocale })}
                        {category ? `, ${category.name}` : ''}
                        {accountNames.get(tx.accountId) ? `, ${accountNames.get(tx.accountId)}` : ''}
                      </span>
                    </span>
                    <span data-money className="text-sm font-bold tabular-nums text-foreground">
                      {signedMoney(-tx.amount, money)}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
          {data.topTransactions.length > 5 && (
            <button
              type="button"
              onClick={() => setExpanded(v => !v)}
              aria-expanded={expanded}
              className="mt-2 inline-flex min-h-11 items-center rounded-lg px-1 text-sm font-bold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
            >
              {expanded ? 'Show top 5' : `Show top ${data.topTransactions.length}`}
            </button>
          )}
        </>
      )}
    </InsightCard>
  )
}

function FrequentPlaces({
  data,
  categories,
  period,
  accountId,
  money,
}: {
  data: InsightsData
  categories: CategoryMeta[]
  period: Period
  accountId?: string
  money: (value: number) => string
}) {
  const byId = new Map(categories.map(c => [c.id, c]))
  const rows = data.topDescriptions
  return (
    <InsightCard
      id="frequent"
      title="Where you spend most often"
      description="Grouped by what you wrote as the description."
    >
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Add a description when you log spending, like &ldquo;Coffee&rdquo;, and repeat places show up here.
        </p>
      ) : (
        <ol className="divide-y divide-border">
          {rows.map(row => {
            const category = row.categoryId ? byId.get(row.categoryId) : undefined
            return (
              <li key={row.label}>
                <Link
                  href={transactionsHref(period, { accountId, search: row.label })}
                  className="-mx-2 grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-2 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <CategoryGlyph name={category?.name ?? row.label} type="expense" color={category?.color} icon={category?.icon} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">{row.label}</span>
                    <span className="block truncate text-xs tabular-nums text-muted-foreground">
                      {row.count} {row.count === 1 ? 'time' : 'times'}, about {money(row.total / row.count)} each
                    </span>
                  </span>
                  <span data-money className="text-sm font-bold tabular-nums text-foreground">{signedMoney(-row.total, money)}</span>
                </Link>
              </li>
            )
          })}
        </ol>
      )}
    </InsightCard>
  )
}

/**
 * How the period's spending is spread: across days, across the week, and
 * over the single biggest and most repeated purchases.
 */
export function PatternsSection({
  data,
  categories,
  period,
  accountId,
  money,
}: {
  data: InsightsData
  categories: CategoryMeta[]
  period: Period
  accountId?: string
  money: (value: number) => string
}) {
  // Past about half a year the week strip needs the page's full width; the
  // three lists then share the row below it.
  const long = data.daily.length > 190
  if (long) {
    return (
      <>
        <SpendingCalendar data={data} accountId={accountId} money={money} />
        <div className="grid gap-6 xl:grid-cols-3">
          <WeekdayCard data={data} money={money} />
          <BiggestExpenses data={data} categories={categories} accountId={accountId} money={money} />
          <FrequentPlaces data={data} categories={categories} period={period} accountId={accountId} money={money} />
        </div>
      </>
    )
  }
  return (
    <>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <SpendingCalendar data={data} accountId={accountId} money={money} />
        <WeekdayCard data={data} money={money} />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <BiggestExpenses data={data} categories={categories} accountId={accountId} money={money} />
        <FrequentPlaces data={data} categories={categories} period={period} accountId={accountId} money={money} />
      </div>
    </>
  )
}
