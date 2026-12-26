import type { SampleMonth } from '@/lib/sample-year'
import { cn, formatCurrency } from '@/lib/utils'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** "312rb", "2,1jt": short Rupiah for a calendar cell. */
export function shortRupiah(value: number): string {
  if (value >= 1_000_000) {
    const millions = Math.round(value / 100_000) / 10
    const text = value >= 10_000_000 || Number.isInteger(millions) ? String(Math.round(millions)) : millions.toFixed(1).replace('.', ',')
    return `${text}jt`
  }
  if (value >= 1_000) return `${Math.round(value / 1_000)}rb`
  return String(value)
}

/** Ink mixed into the card colour, as the app's charts do. */
const ink = (percent: number) => `color-mix(in oklab, var(--color-foreground) ${percent}%, var(--color-card))`

/** Four shades by quartile of the month's spending days; a no-spend day stays the card colour. */
export function shadeOf(value: number, cuts: number[]): number {
  if (value <= 0) return 0
  if (value <= cuts[0]) return 1
  if (value <= cuts[1]) return 2
  if (value <= cuts[2]) return 3
  return 4
}

// Shade 3 and 4 carry card-coloured text, so they stay dark enough for 4.5:1.
export const SHADES = [0, 8, 20, 66, 90]

export function quartiles(values: number[]): number[] {
  const sorted = values.filter(v => v > 0).sort((a, b) => a - b)
  if (sorted.length === 0) return [0, 0, 0]
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]
  return [at(0.25), at(0.5), at(0.75)]
}

/**
 * One sample month as a spending calendar: darker days cost more. The same
 * reading as the Insights calendar, drawn from the public pages' sample year.
 */
export function MonthCalendar({
  month,
  size = 'md',
  className,
}: {
  month: SampleMonth
  size?: 'md' | 'lg'
  className?: string
}) {
  const cuts = quartiles(month.days)
  const spendingDays = month.days.filter(v => v > 0)
  const perDay = spendingDays.length > 0 ? Math.round(month.expense / spendingDays.length) : 0
  const biggest = month.days.reduce((best, v, i) => (v > month.days[best] ? i : best), 0)
  const cells: Array<number | null> = [
    ...Array.from({ length: month.firstWeekday }, () => null),
    ...month.days.map((_, i) => i),
  ]
  const large = size === 'lg'

  return (
    <section
      aria-label={`Daily spending, ${month.name} 2026, sample figures`}
      className={cn('rounded-2xl bg-card p-4 shadow-card sm:p-5', className)}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-bold text-foreground">Daily spending</h3>
        <p className="text-[0.8125rem] text-muted-foreground">{month.short} 2026</p>
      </div>
      <div className={cn('mt-3 grid grid-cols-7', large ? 'gap-1.5' : 'gap-1')} role="list">
        {WEEKDAYS.map(day => (
          <div key={day} aria-hidden="true" className="pb-1 text-left text-xs font-semibold text-muted-foreground">
            {day}
          </div>
        ))}
        {cells.map((dayIndex, i) => {
          if (dayIndex === null) return <div key={`blank-${i}`} aria-hidden="true" />
          const value = month.days[dayIndex]
          const shade = shadeOf(value, cuts)
          const dark = shade >= 3
          return (
            <div
              key={dayIndex}
              role="listitem"
              aria-label={`${dayIndex + 1} ${month.name}: ${value > 0 ? formatCurrency(value) : 'nothing spent'}`}
              className={cn(
                'flex flex-col justify-between rounded-lg border px-1.5 py-1 tabular-nums',
                large ? 'min-h-14 sm:px-2' : 'min-h-11',
                shade === 0 ? 'border-border' : 'border-transparent',
              )}
              style={{ background: shade === 0 ? 'var(--color-card)' : ink(SHADES[shade]) }}
            >
              <span className={cn('text-[0.75rem] font-bold leading-none', dark ? 'text-card' : 'text-foreground')}>
                {dayIndex + 1}
              </span>
              {value > 0 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'hidden text-[0.6875rem] leading-none font-medium sm:block',
                    dark ? 'text-card' : 'text-foreground',
                  )}
                >
                  {shortRupiah(value)}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <dl className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2 border-t border-border pt-3 text-[0.8125rem]">
        <div className="flex items-baseline gap-2">
          <dt className="text-muted-foreground">Per spending day</dt>
          <dd className="text-base font-extrabold tabular-nums text-foreground">{formatCurrency(perDay)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-muted-foreground">Biggest day</dt>
          <dd className="text-base font-extrabold tabular-nums text-foreground">
            {biggest + 1} {month.short}
          </dd>
        </div>
      </dl>
    </section>
  )
}
