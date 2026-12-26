import { CategoryGlyph } from '@/components/category-glyph'
import type { SampleMonth } from '@/lib/sample-year'
import { cn, formatCurrency } from '@/lib/utils'

/** Whole-percent shares that still add up to 100 (largest remainder). */
function wholeShares(amounts: number[]): number[] {
  const total = amounts.reduce((sum, v) => sum + v, 0)
  if (total <= 0) return amounts.map(() => 0)
  const raw = amounts.map(v => (v / total) * 100)
  const shares = raw.map(Math.floor)
  let left = 100 - shares.reduce((sum, v) => sum + v, 0)
  const byRemainder = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0])
  for (const [, i] of byRemainder) {
    if (left <= 0) break
    shares[i] += 1
    left -= 1
  }
  return shares
}

/**
 * One sample month's spending by category, biggest first, as the dashboard
 * card shows it: a tinted tile, the amount, its share, and a share bar.
 * The bars fill in once on first paint, unless reduced motion is on.
 */
export function CategoryShares({
  month,
  limit,
  className,
}: {
  month: SampleMonth
  /** Show only the biggest few; shares still count every category. */
  limit?: number
  className?: string
}) {
  const total = month.categories.reduce((sum, c) => sum + c.amount, 0)
  const shares = wholeShares(month.categories.map(c => c.amount))

  return (
    <section
      aria-label={`Spending by category, ${month.name} 2026, sample figures`}
      className={cn('rounded-2xl bg-card p-4 shadow-card sm:p-5', className)}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-bold text-foreground">Spending by category</h3>
        <p className="text-[0.8125rem] text-muted-foreground">{month.short} 2026</p>
      </div>

      <ul className="mt-4 space-y-3">
        {month.categories.slice(0, limit ?? month.categories.length).map((category, i) => (
          <li key={category.name} className="flex items-center gap-3">
            <CategoryGlyph name={category.name} type="expense" color={category.color} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-3">
                <span className="flex-1 truncate text-sm font-semibold text-foreground">{category.name}</span>
                <span className="text-sm font-bold tabular-nums text-foreground">{formatCurrency(category.amount)}</span>
                <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{shares[i]}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div
                  className="h-full rounded-full motion-safe:animate-in motion-safe:fill-mode-both motion-safe:slide-in-from-left motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]"
                  style={{
                    width: `${(category.amount / total) * 100}%`,
                    backgroundColor: category.color,
                    animationDelay: `${i * 12}ms`,
                  }}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>

      <dl className="mt-4 flex flex-wrap items-baseline gap-x-8 gap-y-2 border-t border-border pt-3 text-[0.8125rem]">
        <div className="flex items-baseline gap-2">
          <dt className="text-muted-foreground">Total</dt>
          <dd className="text-base font-extrabold tabular-nums text-foreground">{formatCurrency(total)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-muted-foreground">Categories</dt>
          <dd className="text-base font-extrabold tabular-nums text-foreground">{month.categories.length}</dd>
        </div>
      </dl>
    </section>
  )
}
