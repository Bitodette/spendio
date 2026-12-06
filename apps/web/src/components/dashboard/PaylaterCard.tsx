'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { ArrowUpRight, CreditCard } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <h2 className="font-heading text-sm font-semibold text-foreground">Paylater</h2>
          <p className="text-xs tabular-nums text-muted-foreground">
            {mask(totalRemaining)} left
            {monthlyDue > 0 && ` · ${mask(monthlyDue)}/month`}
          </p>
        </div>
        <Button asChild variant="ghost" size="sm" className="gap-1.5 text-xs">
          <Link href="/recurring">
            Manage <ArrowUpRight className="h-3 w-3" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-px bg-border sm:grid-cols-2">
        {plans.map((plan, index) => {
          const total = plan.total_installments!
          const isDue = plan.is_active && plan.next_date <= today
          const title = plan.description?.trim() || 'Installment'

          return (
            <div
              key={plan.id}
              className={cn(
                'bg-card p-4',
                index === plans.length - 1 && plans.length % 2 === 1 && 'sm:col-span-2',
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400"
                    aria-hidden="true"
                  >
                    <CreditCard className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{title}</p>
                    <p className="truncate text-xs tabular-nums text-muted-foreground">
                      {plan.is_active
                        ? `Next ${format(parseISO(plan.next_date), 'd MMM yyyy')}`
                        : 'Paused'}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold tabular-nums text-foreground">{mask(plan.amount)}</p>
                  {isDue && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
                      Due
                    </span>
                  )}
                </div>
              </div>
              <Progress
                value={plan.paid_installments}
                max={total}
                className="mt-3 h-1.5"
                indicatorClassName="bg-sky-500"
              />
              <p className="mt-1.5 flex justify-between text-[11px] font-medium tabular-nums text-muted-foreground">
                <span>{plan.paid_installments}/{total} paid</span>
                <span>{mask(remainingOf(plan))} left</span>
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
