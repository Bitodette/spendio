import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { InsightsData, Period } from '@/lib/api/insights'
import { transactionsHref } from '@/lib/api/insights'
import { Delta, signedMoney } from '@/components/insights/parts'
import { cn } from '@/lib/utils'

function rate(income: number, net: number): number | null {
  return income > 0 ? (net / income) * 100 : null
}

/** A whole percentage with the true minus sign. */
function percent(value: number): string {
  const rounded = Math.round(value)
  return rounded < 0 ? `\u2212${Math.abs(rounded)}%` : `${rounded}%`
}

/**
 * The period in four figures, each against the period of equal length before
 * it (cut to the days so far while the period is running). Figures exclude
 * transfers between the owner's own accounts.
 */
export function SummaryStrip({
  data,
  period,
  accountId,
  against,
  money,
}: {
  data: InsightsData
  period: Period
  accountId?: string
  against: string
  money: (value: number) => string
}) {
  const { current, previous, transfers } = data
  const currentRate = rate(current.income, current.net)
  const previousRate = rate(previous.income, previous.net)
  const days = data.range.days

  const cells: Array<{
    label: string
    value: string
    tone?: string
    delta: React.ReactNode
  }> = [
    {
      label: 'Income',
      value: signedMoney(current.income, money, true),
      tone: current.income > 0 ? 'text-income' : undefined,
      delta: <Delta current={current.income} previous={previous.income} against={against} />,
    },
    {
      label: 'Spending',
      value: signedMoney(-current.expense, money),
      delta: <Delta current={current.expense} previous={previous.expense} against={against} />,
    },
    {
      label: 'Net',
      value: signedMoney(current.net, money, true),
      tone: current.net < 0 ? 'text-destructive' : undefined,
      delta: (
        <span className="text-[0.8125rem] tabular-nums text-muted-foreground">
          {signedMoney(previous.net, money, true)} in {against}
        </span>
      ),
    },
    {
      label: 'Saved of income',
      value: currentRate === null ? '\u2014' : percent(currentRate),
      tone: currentRate !== null && currentRate < 0 ? 'text-destructive' : undefined,
      delta: (
        <span className="text-[0.8125rem] tabular-nums text-muted-foreground">
          {previousRate === null ? `No income in ${against}` : `${percent(previousRate)} in ${against}`}
        </span>
      ),
    },
  ]

  return (
    <section aria-label="Period summary" className="overflow-hidden rounded-2xl bg-card shadow-card">
      <dl className="grid sm:grid-cols-2 xl:grid-cols-4 xl:divide-x xl:divide-border">
        {cells.map(cell => (
          <div
            key={cell.label}
            className="flex items-center justify-between gap-4 border-b border-border px-4 py-3.5 sm:block sm:p-5 xl:border-b-0"
          >
            <dt className="text-sm font-semibold text-muted-foreground">{cell.label}</dt>
            <dd className="min-w-0 text-right sm:mt-1 sm:text-left">
              <span
                data-money
                className={cn('block truncate text-base font-extrabold tracking-tight tabular-nums text-foreground sm:text-2xl', cell.tone)}
              >
                {cell.value}
              </span>
              <span className="mt-1 hidden sm:block">{cell.delta}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border bg-secondary/60 px-4 py-2.5 text-[0.8125rem] text-muted-foreground sm:px-5">
        <span>
          {data.range.partial
            ? `${current.count} transactions in the ${data.range.comparedDays} ${data.range.comparedDays === 1 ? 'day' : 'days'} so far, compared with ${against}.`
            : `${current.count} transactions over ${days} ${days === 1 ? 'day' : 'days'}, compared with ${against}.`}
        </span>
        {transfers.count > 0 && (
          <span>
            {transfers.count} {transfers.count === 1 ? 'transfer' : 'transfers'} between your accounts ({money(transfers.amount)}) left out.
          </span>
        )}
        <Link
          href={transactionsHref(period, { accountId })}
          className="ml-auto inline-flex min-h-8 items-center gap-0.5 rounded-md font-bold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Open these transactions
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </p>
    </section>
  )
}
