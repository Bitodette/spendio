'use client'

import { useQuery } from '@tanstack/react-query'
import { CategoryGlyph } from '@/components/category-glyph'
import { SectionHeader } from '@/components/section-header'
import { Button } from '@/components/ui/button'
import { listAccountOptions } from '@/lib/api/accounts'
import { listRecurring } from '@/lib/api/recurring'
import { billStatusLabel, billTitle, needsAction, payVerb, todayIso, upcomingBills, SOON_DAYS } from '@/lib/bills'
import { queryKeys } from '@/lib/query-keys'
import { useBillActions } from '@/lib/use-bill-actions'
import { cn, formatCurrency } from '@/lib/utils'
import type { CategoryWithColor } from '@/types/database'

/**
 * Bills that are due, overdue or coming within a week, each with Pay (Receive
 * for income). Nothing is recorded until the person pays. Hidden when nothing
 * is coming, except while a notice shows, so paying the last bill still
 * leaves its Undo on screen.
 */
export function BillsCard({
  categories,
  hidden,
}: {
  categories: CategoryWithColor[]
  hidden?: boolean
}) {
  const recurringQuery = useQuery({ queryKey: queryKeys.recurring.list, queryFn: listRecurring })
  const accountsQuery = useQuery({ queryKey: queryKeys.accounts.options, queryFn: listAccountOptions })
  const accounts = accountsQuery.data ?? []
  const actions = useBillActions(accounts)

  const today = todayIso()
  const bills = upcomingBills(recurringQuery.data ?? [], today)
  // A failed load or nothing coming: stay out of the way, the card is optional.
  if (bills.length === 0 && !actions.notice) return null

  const byId = new Map(categories.map(c => [c.id, c]))
  const dueNow = bills.filter(b => needsAction(b.status)).length

  return (
    <section aria-labelledby="bills-heading">
      <SectionHeader
        id="bills-heading"
        title="Bills"
        description={dueNow > 0 ? `${dueNow} waiting on you` : `Next ${SOON_DAYS} days`}
        href="/recurring"
        linkLabel="See all"
      />
      {actions.notice && <div className="mb-2">{actions.notice}</div>}
      <div className="overflow-hidden rounded-2xl bg-card shadow-card">
        {bills.length === 0 ? (
          <p className="px-4 py-5 text-sm text-muted-foreground">Nothing else due in the next {SOON_DAYS} days.</p>
        ) : (
          <ul>
            {bills.map(({ row, status }) => {
              const category = row.category_id ? byId.get(row.category_id) : undefined
              const title = billTitle(row, category?.name)
              const account = accounts.find(a => a.id === row.account_id)?.name
              const urgent = needsAction(status)
              const amount = `${row.type === 'income' ? '+' : '\u2212'}${formatCurrency(row.amount)}`

              return (
                <li key={row.id} className="flex min-h-16 items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
                  <CategoryGlyph name={category?.name} type={row.type} color={category?.color} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-[0.9375rem] font-semibold text-foreground">{title}</p>
                      <p className={cn(
                        'shrink-0 text-[0.9375rem] font-bold tabular-nums',
                        row.type === 'income' ? 'text-income' : 'text-foreground',
                      )}>
                        {hidden ? '••••' : amount}
                      </p>
                    </div>
                    <p className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">
                      <span className={cn(urgent && 'font-semibold text-warning')}>
                        {billStatusLabel(row, status)}
                      </span>
                      {account ? `, ${account}` : ''}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={() => actions.startPay(row, title)}
                    disabled={accounts.length === 0}
                    aria-label={`${payVerb(row)} ${title}`}
                  >
                    {payVerb(row)}
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {actions.dialog}
    </section>
  )
}
