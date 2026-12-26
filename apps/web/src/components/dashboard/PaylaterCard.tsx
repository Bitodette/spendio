'use client'

import { useQuery } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { CreditCard } from 'lucide-react'
import { SectionHeader } from '@/components/section-header'
import { Progress } from '@/components/ui/progress'
import { isPaidOff, listRecurring } from '@/lib/api/recurring'
import { queryKeys } from '@/lib/query-keys'
import { cn } from '@/lib/utils'

/**
 * Open installment plans (paylater) on the dashboard: what is still owed and
 * when the next payment is due. Hidden when there are none. Shares its cache
 * with the Recurring page.
 */
export function PaylaterCard({ mask }: { mask: (value: number) => string }) {
  const recurringQuery = useQuery({
    queryKey: queryKeys.recurring.list,
    queryFn: listRecurring,
  })

  // A failed load or no open plan: stay out of the way, the card is optional.
  const plans = (recurringQuery.data ?? [])
    .filter(r => r.total_installments !== null && !isPaidOff(r))
    .sort((a, b) => a.next_date.localeCompare(b.next_date))

  if (plans.length === 0) return null

  const today = format(new Date(), 'yyyy-MM-dd')
  const remainingOf = (plan: (typeof plans)[number]) =>
    plan.amount * (plan.total_installments! - plan.paid_installments)
  const totalRemaining = plans.reduce((sum, p) => sum + remainingOf(p), 0)
  const monthlyDue = plans
    .filter(p => p.frequency === 'monthly' && p.is_active)
    .reduce((sum, p) => sum + p.amount, 0)

  return (
    <section>
      <SectionHeader
        title="Paylater"
        description={`${mask(totalRemaining)} left${monthlyDue > 0 ? `, ${mask(monthlyDue)} a month` : ''}`}
        href="/recurring"
        linkLabel="Manage"
      />
      <div className="grid overflow-hidden rounded-2xl bg-card shadow-card md:grid-cols-2 xl:grid-cols-1">
        {plans.map((plan, index) => {
          const total = plan.total_installments!
          const isDue = plan.is_active && plan.next_date <= today
          const title = plan.description?.trim() || 'Installment'

          return (
            <div
              key={plan.id}
              className={cn(
                'border-t border-border p-4 first:border-t-0 md:[&:nth-child(2)]:border-t-0 md:even:border-l xl:[&:nth-child(2)]:border-t xl:even:border-l-0',
                index === plans.length - 1 && plans.length % 2 === 1 && 'md:col-span-2 xl:col-span-1',
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground"
                    aria-hidden="true"
                  >
                    <CreditCard className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[0.9375rem] font-semibold text-foreground">{title}</p>
                    <p className="truncate text-[0.8125rem] tabular-nums text-muted-foreground">
                      {plan.is_active
                        ? `Next ${format(parseISO(plan.next_date), 'd MMM yyyy')}`
                        : 'Paused'}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[0.9375rem] font-bold tabular-nums text-foreground">{mask(plan.amount)}</p>
                  {isDue && (
                    <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning">
                      Due
                    </span>
                  )}
                </div>
              </div>
              <Progress
                value={plan.paid_installments}
                max={total}
                className="mt-3 h-2"
                indicatorClassName="bg-primary"
              />
              <p className="mt-1.5 flex justify-between text-xs font-semibold tabular-nums text-muted-foreground">
                <span>{plan.paid_installments}/{total} paid</span>
                <span>{mask(remainingOf(plan))} left</span>
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
