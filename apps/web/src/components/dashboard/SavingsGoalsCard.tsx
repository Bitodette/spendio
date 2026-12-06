'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, Check, PiggyBank, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorNotice } from '@/components/ui/error-notice'
import { Progress } from '@/components/ui/progress'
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
    return <div className="h-40 animate-pulse rounded-xl border border-border bg-card" />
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
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <h2 className="font-heading text-sm font-semibold text-foreground">Savings</h2>
          <p className="text-xs tabular-nums text-muted-foreground">
            {goals.length > 0
              ? `${mask(totalSaved)} of ${mask(totalTarget)} saved`
              : 'No goals yet'}
          </p>
        </div>
        <Button asChild variant="ghost" size="sm" className="gap-1.5 text-xs">
          <Link href="/savings">
            {goals.length > 0 ? 'Manage' : 'New goal'} <ArrowUpRight className="h-3 w-3" />
          </Link>
        </Button>
      </div>

      {goals.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-muted">
            <PiggyBank className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">Start a savings goal</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">
            Set a target and track your progress right here.
          </p>
        </div>
      ) : (
        <div className="grid gap-px bg-border sm:grid-cols-2">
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
                  'bg-card p-4',
                  // An odd last goal (including a lone one) spans the full row.
                  index === sorted.length - 1 && sorted.length % 2 === 1 && 'sm:col-span-2',
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        complete && 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400',
                      )}
                      style={complete ? undefined : { backgroundColor: `${color}15`, color }}
                      aria-hidden="true"
                    >
                      {complete ? <Check className="h-4 w-4" /> : <PiggyBank className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{goal.name}</p>
                      <p className="truncate text-xs tabular-nums text-muted-foreground">
                        {mask(goal.current_amount)} of {mask(goal.target_amount)}
                      </p>
                    </div>
                  </div>
                  {complete ? (
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                      Done
                    </span>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0 gap-1 text-xs"
                      aria-label={`Add money to ${goal.name}`}
                      onClick={() => {
                        contribute.reset()
                        setAddMoneyGoal(goal)
                      }}
                    >
                      <Plus className="h-3 w-3" /> Add
                    </Button>
                  )}
                </div>
                <Progress
                  value={goal.current_amount}
                  max={goal.target_amount}
                  className="mt-3 h-1.5"
                  indicatorClassName={complete ? 'bg-emerald-500' : 'bg-primary'}
                />
                <p className="mt-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">{pct}%</p>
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
  )
}
