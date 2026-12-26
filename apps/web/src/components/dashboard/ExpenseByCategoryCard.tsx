'use client'

import Link from 'next/link'
import { Plus, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { CategorySlice } from '@/lib/analytics/categories'
import { formatCurrency } from '@/lib/utils'

const MAX_ROWS = 8

export function ExpenseByCategoryCard({
  slices,
  periodLabel,
}: {
  slices: CategorySlice[]
  periodLabel: string
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const rows = slices.length > MAX_ROWS
    ? [
        ...slices.slice(0, MAX_ROWS - 1),
        {
          name: 'Other categories',
          value: slices.slice(MAX_ROWS - 1).reduce((sum, slice) => sum + slice.value, 0),
          color: 'var(--color-muted-foreground)',
        },
      ]
    : slices

  return (
    <div className="rounded-2xl bg-card p-4 shadow-card sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-foreground">Spending by category</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{periodLabel}</p>
        </div>
        <p className="text-[0.9375rem] font-bold tabular-nums text-foreground">
          {formatCurrency(total)}
        </p>
      </div>

      {slices.length === 0 ? (
        <div className="flex h-[268px] flex-col items-center justify-center text-center">
          <p className="text-sm text-muted-foreground">No spending recorded</p>
          <p className="mt-1 text-xs text-muted-foreground">Expenses you add will show up here.</p>
          <Link href="/transactions">
            <Button variant="outline" size="sm" className="mt-3">
              <Plus /> Add transaction
            </Button>
          </Link>
        </div>
      ) : (
        <div className="mt-5 space-y-3.5">
          {rows.map(row => {
            const share = total > 0 ? (row.value / total) * 100 : 0
            return (
              <div key={row.name}>
                <div className="flex items-baseline gap-2">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="flex-1 truncate text-sm font-semibold text-foreground">
                    {row.name}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-foreground">
                    {formatCurrency(row.value)}
                  </span>
                  <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">
                    {share.toFixed(0)}%
                  </span>
                </div>
                <div className="mt-1.5 ml-4 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${share}%`, backgroundColor: row.color }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {slices.length > 0 && (
        <Link
          href="/insights#categories"
          className="mt-4 flex min-h-11 items-center justify-between border-t border-border pt-3 text-sm font-bold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Compare with last month and explore
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  )
}
