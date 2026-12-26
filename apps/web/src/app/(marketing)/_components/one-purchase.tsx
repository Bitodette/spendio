'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { CategoryGlyph } from '@/components/category-glyph'
import { Button } from '@/components/ui/button'
import { SHADES, quartiles, shadeOf } from '@/components/marketing/month-calendar'
import { LATEST_MONTH, SAMPLE_MONTHS } from '@/lib/sample-year'
import { cn, formatCurrency } from '@/lib/utils'

const MINUS = '\u2212'
const month = SAMPLE_MONTHS[LATEST_MONTH]

/** The one purchase this section follows. December's figures already include it. */
const PURCHASE = 32_000
const DAY = 26 // Saturday 26 December
const WEEKDAY_OF_DAY = (month.firstWeekday + DAY - 1) % 7
const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Makanan from the sample month, split into its subcategories (they add up to it exactly). */
const MAKANAN = month.categories.find(c => c.name === 'Makanan')!
const MAKAN_DI_LUAR = 1_617_000
const BELANJA_DAPUR = 712_500
const KOPI = MAKANAN.amount - MAKAN_DI_LUAR - BELANJA_DAPUR
const BUDGET_LIMIT = 1_600_000

/** Until Save, each station shows the month without this purchase, and says so. */
const BEFORE = 'Before Nasi padang'

const ink = (percent: number) => `color-mix(in oklab, var(--color-foreground) ${percent}%, var(--color-card))`

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Milliseconds between one station lighting and the next; three hops make 600ms. */
const HOP = 200

/**
 * "Log it once. See it everywhere": one sample purchase in the add sheet, then
 * the three places it shows up, joined by one line. Pressing Save lights the
 * line and each station in turn, and their figures take the purchase in.
 */
export function OnePurchase() {
  // -1: not saved yet; 0: saved; 1 to 3: the stations reached so far.
  const [lit, setLit] = useState(-1)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const pending = timers
    return () => pending.current.forEach(id => window.clearTimeout(id))
  }, [])

  const save = () => {
    timers.current.forEach(id => window.clearTimeout(id))
    if (reducedMotion()) {
      setLit(3)
      return
    }
    setLit(0)
    timers.current = [1, 2, 3].map(step => window.setTimeout(() => setLit(step), step * HOP))
  }

  const undo = () => {
    timers.current.forEach(id => window.clearTimeout(id))
    setLit(-1)
  }

  const saved = lit >= 0

  return (
    <section
      id="one-purchase"
      aria-labelledby="one-purchase-title"
      className="mx-auto w-full max-w-[1680px] scroll-mt-20 px-5 py-16 sm:px-8 sm:py-24 lg:px-16"
    >
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between xl:gap-16">
        <div>
          <h2
            id="one-purchase-title"
            className="text-3xl leading-[1.05] font-extrabold tracking-[-0.035em] text-foreground sm:text-5xl"
          >
            Log it once. See it everywhere.
          </h2>
          <p className="mt-4 max-w-[38ch] text-lg text-muted-foreground">
            Type a purchase once, and Spendio files it into its category, its budget and its day.
          </p>
        </div>
        <p className="text-[0.9375rem] text-muted-foreground xl:pb-1 xl:text-right">
          Sample figures. Press Save to follow one purchase through.
        </p>
      </header>

      <ol className="mt-10 grid sm:mt-14 xl:grid-cols-[300px_repeat(3,minmax(0,1fr))] xl:gap-x-6 2xl:grid-cols-[320px_repeat(3,minmax(0,1fr))] 2xl:gap-x-8">
        <Station index={0} lit={lit} caption="You log it" className="max-w-sm xl:max-w-none">
          <AddSheet saved={saved} onSave={save} onUndo={undo} />
        </Station>
        <Station index={1} lit={lit} caption="Into its category">
          <CategoryStation done={lit >= 1} />
        </Station>
        <Station index={2} lit={lit} caption="Against your budget">
          <BudgetStation done={lit >= 2} />
        </Station>
        <Station index={3} lit={lit} caption="On your calendar" last>
          <CalendarStation done={lit >= 3} />
        </Station>
      </ol>

      <p className="sr-only" aria-live="polite">
        {lit === 3 ? `Saved. Makanan, the Makan di Luar budget and ${DAY} ${month.name} now include it.` : ''}
      </p>
    </section>
  )
}

/** One stop on the line: a dot, its caption, and what the purchase changed there. */
function Station({
  index, lit, caption, last = false, className, children,
}: {
  index: number
  lit: number
  caption: string
  last?: boolean
  className?: string
  children: ReactNode
}) {
  const reached = lit >= index
  // The segment after this station draws while the next one is on its way.
  const drawing = lit >= index
  return (
    <li className={cn('relative flex flex-col pb-10 pl-9 last:pb-0 xl:pb-0 xl:pl-0', className)}>
      {!last && (
        <span
          aria-hidden="true"
          className="absolute top-4 -bottom-1 left-[5.25px] w-[1.5px] overflow-hidden bg-input xl:top-[9.25px] xl:-right-6 xl:bottom-auto 2xl:-right-8 xl:left-3 xl:h-[1.5px] xl:w-auto"
        >
          <span
            className={cn(
              'absolute inset-0 origin-top bg-foreground transition-transform ease-linear xl:origin-left',
              drawing ? 'scale-y-100 xl:scale-x-100' : 'scale-y-0 xl:scale-x-0 xl:scale-y-100',
            )}
            style={{ transitionDuration: `${HOP}ms` }}
          />
        </span>
      )}
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-1 left-0 size-3 rounded-full border-[1.5px] transition-colors duration-150',
          reached ? 'border-foreground bg-foreground' : 'border-muted-foreground/60 bg-background',
        )}
      />
      <p className="relative h-5 w-fit text-[0.9375rem] leading-5 font-bold text-foreground xl:ml-3 xl:bg-background xl:px-3">
        {caption}
      </p>
      <div className="mt-4 flex flex-1 flex-col">{children}</div>
    </li>
  )
}

function Label({ children }: { children: ReactNode }) {
  return <span className="mb-1.5 block text-[0.8125rem] font-semibold text-foreground">{children}</span>
}

function Chip({ selected = false, color, children }: { selected?: boolean; color?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-semibold whitespace-nowrap',
        selected ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card text-foreground',
      )}
    >
      {color && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
      {children}
    </span>
  )
}

/** The add-expense sheet as a plain card: the app's controls, filled in, with a working Save. */
function AddSheet({ saved, onSave, onUndo }: { saved: boolean; onSave: () => void; onUndo: () => void }) {
  return (
    <div className="flex flex-1 flex-col rounded-3xl bg-card p-5 shadow-card">
      <p className="sr-only">
        New expense: Nasi padang, {MINUS}
        {formatCurrency(PURCHASE)}, Makan di Luar, paid with GoPay, {WEEKDAY_SHORT[WEEKDAY_OF_DAY]} {DAY} Dec.
      </p>
      <div aria-hidden="true" className="flex flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-extrabold tracking-tight text-foreground">New transaction</p>
          <p className="text-[0.8125rem] text-muted-foreground tabular-nums">
            {WEEKDAY_SHORT[WEEKDAY_OF_DAY]}, {DAY} Dec
          </p>
        </div>
        <div className="mt-3.5 grid grid-cols-2 rounded-xl bg-secondary p-1 text-sm font-semibold">
          <span className="flex h-9 items-center justify-center rounded-lg bg-card text-foreground shadow-card">Expense</span>
          <span className="flex h-9 items-center justify-center text-foreground/60">Income</span>
        </div>
        <div className="mt-4 flex h-14 items-center gap-2.5 rounded-2xl bg-secondary px-4">
          <span className="text-lg font-bold text-muted-foreground">Rp</span>
          <span className="text-[1.75rem] font-extrabold tracking-tight text-foreground tabular-nums">32.000</span>
        </div>
        <div className="mt-2.5 flex h-11 items-center rounded-xl bg-secondary px-3.5 text-sm text-foreground">Nasi padang</div>
        <div className="mt-4">
          <Label>Account</Label>
          <div className="flex gap-1.5">
            <Chip>BCA</Chip>
            <Chip selected>GoPay</Chip>
            <Chip>Tunai</Chip>
          </div>
        </div>
        <div className="mt-3.5 mb-5">
          <Label>Category</Label>
          <div className="flex flex-wrap gap-1.5">
            <Chip selected color="#f97316">Makan di Luar</Chip>
            <Chip color="#b45309">Kopi &amp; Jajan</Chip>
          </div>
        </div>
      </div>
      {saved ? (
        <Button type="button" variant="outline" size="lg" className="mt-auto w-full" onClick={onUndo}>
          <Check aria-hidden="true" className="size-4" strokeWidth={2.75} />
          Saved, undo
        </Button>
      ) : (
        <Button type="button" size="lg" className="mt-auto w-full" onClick={onSave}>
          Save
        </Button>
      )}
    </div>
  )
}

function StationCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-1 flex-col rounded-3xl bg-card p-5 shadow-card xl:p-4 2xl:p-5', className)}>{children}</div>
}

/** A figure that takes the purchase in, flashing the accent tint once where it changed. */
function Fresh({ done, className, children }: { done: boolean; className?: string; children: ReactNode }) {
  return <div className={cn('-mx-2 rounded-lg px-2', done && 'animate-fresh-row', className)}>{children}</div>
}

function CategoryStation({ done }: { done: boolean }) {
  const spending = done ? month.expense : month.expense - PURCHASE
  const rows = month.categories.slice(0, 5).map(c => ({
    ...c,
    amount: c.name === MAKANAN.name && !done ? c.amount - PURCHASE : c.amount,
    picked: c.name === MAKANAN.name,
  }))
  return (
    <StationCard>
      <p className="text-[0.9375rem] font-bold text-foreground">Spending by category</p>
      <p className="text-[0.8125rem] text-muted-foreground">{done ? `${month.name} 2026` : BEFORE}</p>
      <ul className="mt-3 space-y-1">
        {rows.map(row => (
          <li key={row.name}>
            <Fresh done={done && row.picked} className="py-1.5">
              <div className="flex items-baseline justify-between gap-3 text-[0.875rem]">
                <span className={cn('flex min-w-0 items-center gap-2', row.picked ? 'font-bold text-foreground' : 'text-muted-foreground')}>
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
                  <span className="truncate">{row.name}</span>
                </span>
                <span className={cn('shrink-0 tabular-nums', row.picked ? 'font-bold text-foreground' : 'text-muted-foreground')}>
                  {formatCurrency(row.amount)}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: ink(9) }}>
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${(row.amount / spending) * 100}%`,
                    background: row.picked ? row.color : ink(28),
                  }}
                />
              </div>
              {row.picked && (
                <p className="mt-1.5 flex items-baseline justify-between gap-3 pl-4 text-[0.8125rem] text-muted-foreground">
                  <span className="truncate">Makan di Luar</span>
                  <span className="shrink-0 font-semibold text-foreground tabular-nums">
                    {formatCurrency(done ? MAKAN_DI_LUAR : MAKAN_DI_LUAR - PURCHASE)}
                  </span>
                </p>
              )}
            </Fresh>
          </li>
        ))}
      </ul>
      <div className="mt-4 border-t border-border pt-1.5 xl:mt-auto">
        <Fresh done={done} className="flex items-baseline justify-between gap-3 py-1.5">
          <span className="text-[0.875rem] font-semibold whitespace-nowrap text-foreground">{month.name} total</span>
          <span className="text-[0.9375rem] font-bold whitespace-nowrap text-foreground tabular-nums">
            {MINUS}
            {formatCurrency(spending)}
          </span>
        </Fresh>
      </div>
    </StationCard>
  )
}

/** Two of the month's other budgets, untouched by the purchase. */
const OTHER_BUDGETS = [
  { name: 'Belanja Dapur', spent: BELANJA_DAPUR, limit: 900_000 },
  { name: 'Kopi & Jajan', spent: KOPI, limit: 500_000 },
  { name: 'Ojek Online', spent: 486_000, limit: 600_000 },
]

function BudgetStation({ done }: { done: boolean }) {
  const spent = done ? MAKAN_DI_LUAR : MAKAN_DI_LUAR - PURCHASE
  const over = spent > BUDGET_LIMIT
  const pct = Math.round((spent / BUDGET_LIMIT) * 100)
  // Past the limit, the bar fills and the limit mark moves inside it.
  const fill = over ? 100 : (spent / BUDGET_LIMIT) * 100
  const limitAt = over ? (BUDGET_LIMIT / spent) * 100 : 100
  return (
    <StationCard>
      <div className="flex items-center gap-3">
        <CategoryGlyph name="Makan di Luar" type="expense" color="#f97316" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.9375rem] font-bold text-foreground">Makan di Luar</p>
          <p className="text-[0.8125rem] text-muted-foreground">{done ? 'Monthly budget' : 'Monthly budget, before Nasi padang'}</p>
        </div>
      </div>
      <Fresh done={done} className="mt-4 py-1">
        <p data-money className="text-[1.75rem] leading-tight font-extrabold tracking-[-0.03em] text-foreground">
          {formatCurrency(spent)}
        </p>
        <p className="text-[0.8125rem] text-muted-foreground tabular-nums">of {formatCurrency(BUDGET_LIMIT)}</p>
      </Fresh>
      <div className="relative mt-4 h-2.5 rounded-full" style={{ background: ink(9) }}>
        <div
          className={cn('h-full rounded-full transition-[width,background-color] duration-300', over ? 'bg-destructive' : 'bg-foreground')}
          style={{ width: `${fill}%` }}
        />
        {over && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-card"
            style={{ left: `${limitAt}%` }}
          />
        )}
      </div>
      <p className="mt-2.5 flex items-baseline justify-between gap-3 text-[0.875rem] font-semibold tabular-nums">
        {over ? (
          <span className="text-destructive">Over by {formatCurrency(spent - BUDGET_LIMIT)}</span>
        ) : (
          <span className="text-muted-foreground">{formatCurrency(BUDGET_LIMIT - spent)} left</span>
        )}
        <span className={over ? 'text-destructive' : 'text-muted-foreground'}>{pct}%</span>
      </p>
      <ul aria-label="Other budgets" className="mt-5 space-y-3 border-t border-border pt-4 xl:mt-auto">
        {OTHER_BUDGETS.map(budget => (
          <li key={budget.name}>
            <p className="flex items-baseline justify-between gap-3 text-[0.8125rem] text-muted-foreground">
              <span className="truncate">
                {budget.name}
                <span className="sr-only">, {formatCurrency(budget.spent)} of {formatCurrency(budget.limit)}</span>
              </span>
              <span className="shrink-0 tabular-nums">{Math.round((budget.spent / budget.limit) * 100)}%</span>
            </p>
            <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: ink(9) }}>
              <div className="h-full rounded-full" style={{ width: `${(budget.spent / budget.limit) * 100}%`, background: ink(28) }} />
            </div>
          </li>
        ))}
      </ul>
    </StationCard>
  )
}

// The shared heat-grid steps, so day numbers in card colour keep 4.5:1.
function CalendarStation({ done }: { done: boolean }) {
  const days = month.days.map((value, i) => (i === DAY - 1 && !done ? value - PURCHASE : value))
  const cuts = quartiles(days)
  const biggest = days.reduce((best, v, i) => (v > days[best] ? i : best), 0)
  const cells: Array<number | null> = [
    ...Array.from({ length: month.firstWeekday }, () => null),
    ...days.map((_, i) => i),
  ]
  return (
    <StationCard>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[0.9375rem] font-bold text-foreground">{month.name}</p>
        <p className="text-[0.8125rem] text-muted-foreground">{done ? 'Daily spending' : BEFORE}</p>
      </div>
      <div aria-hidden="true" className="mt-3 grid grid-cols-7 gap-1">
        {WEEKDAY_SHORT.map(day => (
          <span key={day} className="pb-0.5 text-center text-[0.6875rem] font-semibold text-muted-foreground">
            {day[0]}
          </span>
        ))}
        {cells.map((dayIndex, i) => {
          if (dayIndex === null) return <span key={`blank-${i}`} />
          const shade = shadeOf(days[dayIndex], cuts)
          const picked = done && dayIndex === DAY - 1
          return (
            <span
              key={dayIndex}
              className={cn(
                'flex h-9 items-center justify-center rounded-md text-[0.6875rem] font-bold tabular-nums transition-shadow sm:h-10',
                shade === 0 && 'border border-border',
                shade >= 3 ? 'text-card' : 'text-foreground',
                picked && 'ring-2 ring-primary ring-offset-2 ring-offset-card',
              )}
              style={{ background: shade === 0 ? 'var(--color-card)' : ink(SHADES[shade]) }}
            >
              {dayIndex + 1}
            </span>
          )
        })}
      </div>
      <div className="mt-auto pt-4">
        <p className="flex items-baseline justify-between gap-3 border-b border-border pb-2.5 text-[0.8125rem] text-muted-foreground">
          <span className="whitespace-nowrap">Biggest day, {biggest + 1} Dec</span>
          <span className="whitespace-nowrap tabular-nums">
            {MINUS}
            {formatCurrency(days[biggest])}
          </span>
        </p>
        <Fresh done={done} className="mt-1 flex items-baseline justify-between gap-3 py-1.5">
          <span className="text-[0.875rem] font-semibold text-foreground">
            {WEEKDAY_SHORT[WEEKDAY_OF_DAY]} {DAY} Dec
          </span>
          <span className="text-[0.9375rem] font-bold text-foreground tabular-nums">
            {MINUS}
            {formatCurrency(days[DAY - 1])}
          </span>
        </Fresh>
      </div>
    </StationCard>
  )
}
