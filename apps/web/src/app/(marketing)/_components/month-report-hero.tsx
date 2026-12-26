'use client'

import { useRef, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { CategoryGlyph } from '@/components/category-glyph'
import { DEMO_ENABLED, TryDemoButton } from '@/components/try-demo-button'
import { MonthCalendar, shortRupiah } from '@/components/marketing/month-calendar'
import { LATEST_MONTH, SAMPLE_MONTHS, movedMost, percentChange, type SampleMonth } from '@/lib/sample-year'
import { cn, formatCurrency } from '@/lib/utils'

const ink = (percent: number) => `color-mix(in oklab, var(--color-foreground) ${percent}%, var(--color-card))`
const incomeMix = (percent: number) => `color-mix(in oklab, var(--color-income) ${percent}%, var(--color-card))`

/** The sentence the page opens on: what the month cost, against the month before. */
function sentence(month: SampleMonth, previous: SampleMonth | undefined): string {
  const spent = `You spent ${formatCurrency(month.expense)} in ${month.name}`
  if (!previous) return `${spent}.`
  const change = percentChange(month.expense, previous.expense)
  if (change === null) return `${spent}.`
  if (change === 0) return `${spent}, about the same as ${previous.name}.`
  return `${spent}, ${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than ${previous.name}.`
}

/** Months the chips offer; any month is also a press on its bars. */
const CHIP_MONTHS = SAMPLE_MONTHS.slice(-4)

export function MonthReportHero() {
  const [selected, setSelected] = useState(LATEST_MONTH)
  const month = SAMPLE_MONTHS[selected]
  const previous = SAMPLE_MONTHS[selected - 1]
  const mover = movedMost(month, previous)

  return (
    <section aria-labelledby="hero-sentence" className="mx-auto w-full max-w-[1680px] px-5 pt-4 pb-8 sm:px-8 sm:pt-8 lg:px-16 lg:pb-8">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-sm text-muted-foreground">
          {month.name} 2026, all accounts, sample figures
        </p>
        {/* Shortcuts to the last four months; the bars below pick any month. */}
        <div role="group" aria-label="Recent months" className="flex gap-1">
          {CHIP_MONTHS.map(m => (
            <button
              key={m.index}
              type="button"
              aria-pressed={m.index === selected}
              onClick={() => setSelected(m.index)}
              className={cn(
                'inline-flex min-h-9 items-center rounded-full px-3 text-[0.8125rem] font-semibold transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                m.index === selected
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-card hover:text-foreground',
              )}
            >
              {m.short}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-8 lg:mt-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-14 xl:grid-cols-[minmax(0,1fr)_27rem]">
        <h1
          id="hero-sentence"
          aria-live="polite"
          className="text-[2.5rem] leading-[1.04] font-extrabold tracking-[-0.04em] text-balance text-foreground tabular-nums sm:text-6xl lg:text-[clamp(3rem,5vw,4.75rem)]"
        >
          <span key={selected} className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-300">
            {sentence(month, previous)}
          </span>
        </h1>
        <div className="flex flex-col gap-5 lg:pt-3">
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground">
            Your own entries, read back to you month by month.
          </p>
          <div id="hero-actions" className="flex flex-col gap-2.5 sm:flex-row">
            <TryDemoButton className="w-full sm:w-auto" />
            {/* Without the demo, the primary action is already Create account. */}
            <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
              {DEMO_ENABLED ? <Link href="/register">Create account</Link> : <Link href="/login">Sign in</Link>}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">Free to use. No credit card required.</p>
        </div>
      </div>

      <div className="mt-8 flex items-center gap-3 lg:mt-10">
        {mover ? (
          <p className="flex min-w-0 items-center gap-3 text-[0.9375rem] text-muted-foreground">
            <CategoryGlyph name={mover.name} type="expense" color={mover.color} size="sm" />
            <span>
              <span className="font-bold text-foreground">{mover.name}</span> moved most,{' '}
              <span className="font-bold tabular-nums text-foreground">{formatCurrency(Math.abs(mover.delta))}</span>{' '}
              {mover.delta > 0 ? 'more' : 'less'}
            </span>
          </p>
        ) : (
          <p className="text-[0.9375rem] text-muted-foreground">The first month of the sample year.</p>
        )}
        <span aria-hidden="true" className="hidden h-px flex-1 bg-border sm:block" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <CashFlow selected={selected} onSelect={setSelected} className="order-2 lg:order-1" />
        <MonthCalendar month={month} className="order-1 lg:order-2" />
      </div>
    </section>
  )
}

/** Twelve months of income and spending; pressing a month opens it above. */
function CashFlow({ selected, onSelect, className }: { selected: number; onSelect: (index: number) => void; className?: string }) {
  const max = Math.max(...SAMPLE_MONTHS.map(m => Math.max(m.income, m.expense)))
  const step = 5_000_000
  const top = Math.ceil(max / step) * step
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step)
  const average = Math.round(SAMPLE_MONTHS.reduce((sum, m) => sum + m.expense, 0) / SAMPLE_MONTHS.length)
  const netPoints = SAMPLE_MONTHS.map((m, i) => `${((i + 0.5) / 12) * 1200},${200 - (Math.max(0, m.net) / top) * 200}`).join(' ')
  const bars = useRef<Array<HTMLButtonElement | null>>([])

  // One tab stop for the twelve months; arrow keys move the pick, as a radio group does.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = SAMPLE_MONTHS.length - 1
    const next =
      event.key === 'ArrowRight' || event.key === 'ArrowDown' ? (selected === last ? 0 : selected + 1)
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? (selected === 0 ? last : selected - 1)
      : event.key === 'Home' ? 0
      : event.key === 'End' ? last
      : null
    if (next === null) return
    event.preventDefault()
    onSelect(next)
    bars.current[next]?.focus()
  }

  return (
    <section aria-label="Cash flow, sample year 2026" className={cn('rounded-2xl bg-card p-4 shadow-card sm:p-5', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-base font-bold text-foreground">Cash flow</h3>
        <ul className="flex items-center gap-4 text-[0.8125rem] text-muted-foreground">
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: 'var(--color-income)' }} aria-hidden="true" />Income</li>
          <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: ink(100) }} aria-hidden="true" />Spending</li>
          <li className="flex items-center gap-1.5"><span className="h-0 w-3.5 border-t-2 border-dashed" style={{ borderColor: ink(60) }} aria-hidden="true" />Net</li>
        </ul>
      </div>

      <div className="mt-4 flex gap-2">
        <div aria-hidden="true" className="relative h-52 w-8 shrink-0 text-[0.6875rem] text-muted-foreground tabular-nums sm:h-60">
          <div className="absolute inset-x-0 top-0 bottom-6">
            {ticks.map(t => (
              <span key={t} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
                {t === 0 ? '0' : shortRupiah(t)}
              </span>
            ))}
          </div>
        </div>
        <div className="relative min-w-0 flex-1">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bottom-6">
            {ticks.map(t => (
              <span key={t} className="absolute inset-x-0 border-t border-border" style={{ bottom: `${(t / top) * 100}%` }} />
            ))}
            <svg viewBox="0 0 1200 200" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
              <polyline points={netPoints} fill="none" stroke={ink(55)} strokeWidth="2" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <div role="radiogroup" aria-label="Pick a month" onKeyDown={onKeyDown} className="relative grid h-52 grid-cols-12 sm:h-60">
            {SAMPLE_MONTHS.map(m => {
              const active = m.index === selected
              return (
                <button
                  key={m.index}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={active ? 0 : -1}
                  ref={node => {
                    bars.current[m.index] = node
                  }}
                  aria-label={`${m.name}: income ${formatCurrency(m.income)}, spending ${formatCurrency(m.expense)}`}
                  onClick={() => onSelect(m.index)}
                  className="group flex flex-col items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex w-full flex-1 items-end justify-center gap-[3px] px-[18%] group-hover:opacity-90">
                    <span
                      className="w-1/2 max-w-4 rounded-t-[3px] transition-colors"
                      style={{ height: `${(m.income / top) * 100}%`, background: active ? 'var(--color-income)' : incomeMix(30) }}
                    />
                    <span
                      className="w-1/2 max-w-4 rounded-t-[3px] transition-colors"
                      style={{ height: `${(m.expense / top) * 100}%`, background: active ? ink(100) : ink(22) }}
                    />
                  </span>
                  <span className={cn('h-6 pt-1.5 text-[0.6875rem] leading-none', active ? 'font-bold text-foreground' : 'text-muted-foreground')}>
                    {m.short}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <dl className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2 border-t border-border pt-3 text-[0.8125rem]">
        <div className="flex items-baseline gap-2">
          <dt className="text-muted-foreground">Avg. spending</dt>
          <dd className="text-base font-extrabold tabular-nums text-foreground">{formatCurrency(average)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-muted-foreground">Saved in {SAMPLE_MONTHS[selected].short}</dt>
          <dd className="text-base font-extrabold tabular-nums text-foreground">
            {SAMPLE_MONTHS[selected].net < 0 ? '\u2212' : ''}
            {formatCurrency(Math.abs(SAMPLE_MONTHS[selected].net))}
          </dd>
        </div>
      </dl>
    </section>
  )
}
