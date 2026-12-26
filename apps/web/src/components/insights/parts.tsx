import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { percentChange } from '@/lib/api/insights'

/** A section of the Insights page: a white card with its title row inside. */
export function InsightCard({
  id,
  title,
  description,
  action,
  className,
  children,
}: {
  id?: string
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const headingId = id ? `${id}-title` : undefined
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn('min-w-0 scroll-mt-6 rounded-2xl bg-card p-4 shadow-card sm:p-5', className)}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id={headingId} className="text-lg font-extrabold tracking-tight text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** "Rp 1,2 jt" style axis labels, kept short so the chart has room. */
export function compactCurrency(value: number): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '\u2212' : ''
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1).replace('.0', '')}B`
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace('.0', '')}M`
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`
  return `${sign}${Math.round(abs)}`
}

/** Ink mixed into the card colour: one hue, many steps, right in light and dark. */
export function ink(percent: number): string {
  return `color-mix(in oklab, var(--color-foreground) ${percent}%, var(--color-card))`
}

/**
 * The change against the previous period in words, not colour: red stays
 * reserved for overspend, and "more" or "less" reads the same in both themes.
 */
export function Delta({
  current,
  previous,
  against,
  compact = false,
  className,
}: {
  current: number
  previous: number
  /** What is being compared against, e.g. "Nov" or "the prior period". */
  against: string
  /** Table cells: "+12%" under a column header that names the comparison. */
  compact?: boolean
  className?: string
}) {
  const change = percentChange(current, previous)
  if (change === null) {
    return (
      <span className={cn('text-[0.8125rem] text-muted-foreground', compact && 'text-xs', className)}>
        {compact ? (current === 0 ? '\u2014' : 'New') : current === 0 ? 'Nothing yet' : `None in ${against}`}
      </span>
    )
  }
  const rounded = Math.round(Math.abs(change))
  const Icon = rounded === 0 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight
  const words = rounded === 0 ? `Same as ${against}` : `${rounded}% ${change > 0 ? 'more' : 'less'} than ${against}`
  const short = rounded === 0 ? '0%' : `${change > 0 ? '+' : '\u2212'}${rounded}%`
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[0.8125rem] tabular-nums text-muted-foreground',
        compact && 'text-xs font-semibold',
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {compact ? (
        <>
          <span aria-hidden="true">{short}</span>
          <span className="sr-only">{words}</span>
        </>
      ) : words}
    </span>
  )
}

/** Money with the true minus sign; `signed` adds a plus for positive values. */
export function signedMoney(value: number, format: (n: number) => string, signed = false): string {
  // A masked figure carries no sign either, or the sign would give the game away.
  if (format(0).includes('•')) return format(value)
  if (value < 0) return `\u2212${format(Math.abs(value))}`
  if (signed && value > 0) return `+${format(value)}`
  return format(value)
}

