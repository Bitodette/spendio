'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, PiggyBank, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorNotice } from '@/components/ui/error-notice'
import { Progress } from '@/components/ui/progress'
import { SectionHeader } from '@/components/section-header'
import { SavingsContributeDialog } from '@/components/forms/savings-contribute-dialog'
import { addToSavingsGoal, listSavingsGoals, type SavingsGoalRow } from '@/lib/api/savings'
import { queryKeys } from '@/lib/query-keys'
import { cn } from '@/lib/utils'

/**
 * Savings goals on the dashboard, with "Add money" inline so progress can be
 * logged without opening the Savings page. Shares its cache with that page.
 */
export function SavingsGoalsCard({
  mask,
}: {
  mask: (value: number) => string
}) {
  const queryClient = useQueryClient()
  const [addMoneyGoal, setAddMoneyGoal] = useState<SavingsGoalRow | null>(null)

  const goalsQuery = useQuery({
    queryKey: queryKeys.savings.list,
    queryFn: listSavingsGoals,
  })

  const contribute = useMutation({
    mutationFn: ({ goal, amount }: { goal: SavingsGoalRow; amount: string }) =>
      addToSavingsGoal(goal, amount),
    onSuccess: async () => {
      setAddMoneyGoal(null)
      await queryClient.invalidateQueries({ queryKey: queryKeys.savings.all })
    },
  })

  if (goalsQuery.isPending) {
    return <div className="h-40 animate-pulse rounded-2xl bg-card shadow-card" />
  }
  if (!goalsQuery.data) {
    return <ErrorNotice error={goalsQuery.error} onRetry={() => goalsQuery.refetch()} />
  }

  const goals = goalsQuery.data
  // Unfinished goals first, so the ones that still need money are visible.
  const sorted = [...goals].sort((a, b) => {
    const doneA = a.current_amount >= a.target_amount ? 1 : 0
    const doneB = b.current_amount >= b.target_amount ? 1 : 0
    return doneA - doneB
  })
  const totalSaved = goals.reduce((sum, g) => sum + g.current_amount, 0)
  const totalTarget = goals.reduce((sum, g) => sum + g.target_amount, 0)

  return (
    <section>
      <SectionHeader
        title="Savings"
        description={goals.length > 1 ? `${mask(totalSaved)} of ${mask(totalTarget)} saved` : undefined}
        href="/savings"
        linkLabel={goals.length > 0 ? 'Manage' : 'New goal'}
      />
      <div className="overflow-hidden rounded-2xl bg-card shadow-card">

      {goals.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
          <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <PiggyBank className="size-5" />
          </div>
          <p className="text-[0.9375rem] font-bold text-foreground">Start a savings goal</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            Set a target and track your progress right here.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-1">
          {sorted.map((goal, index) => {
            const pct = goal.target_amount > 0
              ? Math.round((goal.current_amount / goal.target_amount) * 100)
              : 0
            const complete = goal.target_amount > 0 && goal.current_amount >= goal.target_amount
            const color = goal.color || '#6366f1'

            return (
              <div
                key={goal.id}
                className={cn(
                  // Rules between goals instead of a gap over a grey backdrop, so
                  // the card's own corners and border stay intact.
                  'border-t border-border p-4 first:border-t-0 md:[&:nth-child(2)]:border-t-0 md:even:border-l xl:[&:nth-child(2)]:border-t xl:even:border-l-0',
                  // An odd last goal (including a lone one) spans the full row.
                  index === sorted.length - 1 && sorted.length % 2 === 1 && 'md:col-span-2 xl:col-span-1',
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        'flex size-10 shrink-0 items-center justify-center rounded-xl',
                        complete && 'bg-income-soft text-income',
                      )}
                      style={complete ? undefined : { backgroundColor: `${color}15`, color }}
                      aria-hidden="true"
                    >
                      {complete ? <Check className="size-5" /> : <PiggyBank className="size-5" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[0.9375rem] font-semibold text-foreground">{goal.name}</p>
                      <p className="truncate text-[0.8125rem] tabular-nums text-muted-foreground">
                        {mask(goal.current_amount)} of {mask(goal.target_amount)}
                      </p>
                    </div>
                  </div>
                  {complete ? (
                    <span className="shrink-0 rounded-full bg-income-soft px-2.5 py-1 text-xs font-bold text-income">
                      Done
                    </span>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      aria-label={`Add money to ${goal.name}`}
                      onClick={() => {
                        contribute.reset()
                        setAddMoneyGoal(goal)
                      }}
                    >
                      <Plus /> Add
                    </Button>
                  )}
                </div>
                <Progress
                  value={goal.current_amount}
                  max={goal.target_amount}
                  className="mt-3 h-2"
                  indicatorClassName={complete ? 'bg-income' : 'bg-primary'}
                />
                <p className="mt-1.5 text-xs font-semibold tabular-nums text-muted-foreground">{pct}%</p>
              </div>
            )
          })}
        </div>
      )}

      <SavingsContributeDialog
        open={Boolean(addMoneyGoal)}
        onOpenChange={open => {
          if (!open) {
            contribute.reset()
            setAddMoneyGoal(null)
          }
        }}
        goal={addMoneyGoal}
        onSubmit={values => {
          if (addMoneyGoal) contribute.mutate({ goal: addMoneyGoal, amount: values.amount })
        }}
        isPending={contribute.isPending}
        error={contribute.error}
      />
      </div>
    </section>
  )
}
