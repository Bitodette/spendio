'use client'

import { Calendar, ChevronRight, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CategoryGlyph } from '@/components/category-glyph'
import { dayLabel, groupByDay, netOf } from '@/components/transactions/day-groups'
import { useLastSavedTransaction } from '@/lib/last-saved'
import { cn, formatCurrency } from '@/lib/utils'
import type { Transaction } from '@/lib/api/transactions'

interface Props {
  transactions: Transaction[]
  /** Used for each row's icon colour; rows fall back to a neutral tile. */
  categories?: Array<{ id: string; color?: string | null }>
  onAdd: () => void
  onInspect: (tx: Transaction) => void
  addDisabled?: boolean
  hasFilters: boolean
  onClearFilters: () => void
}

/** No transactions at all, or none matching the filters. Shared by the phone list and the desktop table. */
export function TransactionsEmptyState({
  hasFilters, onAdd, addDisabled, onClearFilters,
}: Pick<Props, 'hasFilters' | 'onAdd' | 'addDisabled' | 'onClearFilters'>) {
  const Icon = hasFilters ? Search : Calendar
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <Icon className="size-5" />
      </div>
      <p className="text-[0.9375rem] font-bold text-foreground">
        {hasFilters ? 'No matching transactions' : 'No transactions yet'}
      </p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        {hasFilters
          ? 'Try a different search, date range, or filter.'
          : 'Add your first transaction to start tracking your money.'}
      </p>
      {hasFilters ? (
        <Button variant="outline" className="mt-5" onClick={onClearFilters}>
          Clear filters
        </Button>
      ) : (
        <Button onClick={onAdd} className="mt-5" disabled={addDisabled}>
          <Plus /> Add transaction
        </Button>
      )}
    </div>
  )
}

export function TransactionList({
  transactions, categories = [], onAdd, onInspect, addDisabled, hasFilters, onClearFilters,
}: Props) {
  const colorOf = new Map(categories.map(c => [c.id, c.color ?? null]))
  const lastSaved = useLastSavedTransaction()
  if (transactions.length === 0) {
    return (
      <TransactionsEmptyState
        hasFilters={hasFilters}
        onAdd={onAdd}
        addDisabled={addDisabled}
        onClearFilters={onClearFilters}
      />
    )
  }

  return (
    <div>
      {groupByDay(transactions).map(([date, items]) => {
        const dayNet = netOf(items)

        return (
          <section key={date} className="[&:last-child>div:last-child]:border-b-0">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary px-4 py-2">
              <p className="text-[0.8125rem] font-bold text-foreground">{dayLabel(date)}</p>
              <p className="flex items-center gap-3 text-[0.8125rem] tabular-nums text-muted-foreground">
                <span className="sm:hidden">{items.length}</span>
                <span className="hidden sm:inline">{items.length} {items.length === 1 ? 'transaction' : 'transactions'}</span>
                <span className={cn(
                  'font-semibold',
                  dayNet >= 0 ? 'text-income' : 'text-foreground',
                )}>
                  {dayNet >= 0 ? '+' : '\u2212'}{formatCurrency(Math.abs(dayNet))}
                </span>
              </p>
            </div>

            <div className="divide-y divide-border border-b border-border">
              {items.map(tx => {
                const title = tx.description || tx.category?.name || 'Transaction'
                const meta = [tx.account?.name, tx.category?.name].filter(Boolean).join(', ')

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onInspect(tx)}
                    onAnimationEnd={tx.id === lastSaved.id ? lastSaved.clear : undefined}
                    className={cn("flex min-h-16 w-full touch-manipulation items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted active:bg-muted focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", tx.id === lastSaved.id && 'animate-fresh-row')}
                  >
                    <CategoryGlyph
                      name={tx.category?.name}
                      type={tx.type}
                      color={tx.category_id ? colorOf.get(tx.category_id) : null}
                    />

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.9375rem] font-semibold text-foreground">{title}</span>
                      {meta && (
                        <span className="mt-0.5 block truncate text-[0.8125rem] text-muted-foreground">{meta}</span>
                      )}
                    </span>

                    <span className={cn(
                      'shrink-0 text-[0.9375rem] font-bold tabular-nums',
                      tx.type === 'income'
                        ? 'text-income'
                        : 'text-foreground',
                    )}>
                      {tx.type === 'income' ? '+' : '\u2212'}{formatCurrency(tx.amount)}
                    </span>

                    <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground/60 sm:block" aria-hidden="true" />
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
