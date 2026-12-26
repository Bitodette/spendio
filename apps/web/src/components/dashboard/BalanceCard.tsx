import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff } from 'lucide-react'
import { cn, formatCurrency } from '@/lib/utils'

const HIDDEN = '••••••'

/**
 * The balance across every account, with this month's money in and out.
 * The one place on the dashboard where a figure is set large.
 */
export function BalanceCard({
  total, income, expense, periodLabel, hidden, onToggleHidden, footnote, className,
}: {
  total: number
  income: number
  expense: number
  periodLabel: string
  hidden: boolean
  onToggleHidden?: () => void
  footnote?: React.ReactNode
  className?: string
}) {
  return (
    <section aria-labelledby="balance-heading" className={cn('rounded-3xl bg-card p-5 shadow-card sm:p-6', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="balance-heading" className="text-sm font-semibold text-muted-foreground">Total balance</h2>
        {onToggleHidden && (
          <button
            type="button"
            onClick={onToggleHidden}
            aria-label={hidden ? 'Show balances' : 'Hide balances'}
            aria-pressed={hidden}
            className="-my-2 -mr-2 flex size-11 touch-manipulation items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {hidden ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        )}
      </div>

      <p
        data-money
        className="mt-1 truncate text-[clamp(2rem,10.5vw,2.75rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-foreground"
      >
        {hidden ? HIDDEN : formatCurrency(total)}
      </p>

      <dl className="mt-5 grid grid-cols-2 border-t border-border pt-4">
        <Flow label="Income" value={hidden ? HIDDEN : `+${formatCurrency(income)}`} direction="in" />
        <Flow label="Spending" value={hidden ? HIDDEN : `\u2212${formatCurrency(expense)}`} direction="out" />
      </dl>

      <p className="mt-4 text-[0.8125rem] text-muted-foreground">
        {footnote ?? <>So far in {periodLabel}</>}
      </p>
    </section>
  )
}

function Flow({ label, value, direction }: { label: string; value: string; direction: 'in' | 'out' }) {
  const Icon = direction === 'in' ? ArrowDownLeft : ArrowUpRight
  return (
    <div className={cn('min-w-0', direction === 'out' && 'border-l border-border pl-4')}>
      <dt className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-muted-foreground">
        <Icon aria-hidden="true" className={cn('size-3.5', direction === 'in' ? 'text-income' : 'text-foreground')} strokeWidth={2.75} />
        {label}
      </dt>
      <dd className={cn('mt-0.5 truncate text-[clamp(0.9375rem,4.4vw,1.0625rem)] font-bold tabular-nums', direction === 'in' ? 'text-income' : 'text-foreground')}>
        {value}
      </dd>
    </div>
  )
}
