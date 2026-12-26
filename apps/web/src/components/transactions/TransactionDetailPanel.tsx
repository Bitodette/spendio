'use client'

import { format, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { ArrowDown, ArrowUp, MousePointerClick, Tag, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CategoryGlyph } from '@/components/category-glyph'
import { WalletIcon } from '@/components/wallet-icon'
import {
  TransactionDetailActions, TransactionDetailFacts, transactionLongDate, useDeleteConfirm,
} from '@/components/transactions/TransactionDetailBody'
import { cn, formatCurrency } from '@/lib/utils'
import type { Transaction, TransactionFilters } from '@/lib/api/transactions'

interface Props {
  /** The selected transaction; `null` shows the overview. */
  transaction: Transaction | null
  onClose: () => void
  onEdit: (tx: Transaction) => void
  onDelete: (tx: Transaction) => void
  deleteError?: unknown
  isDeleting?: boolean
  filters: TransactionFilters
  onFilter: (patch: Partial<TransactionFilters>) => void
  /** The overview's largest expenses, or `null` when no honest answer is at hand. */
  largest: { items: LargestExpense[]; caption: string } | null
  categories?: Array<{ id: string; color?: string | null }>
  onSelectId: (id: string) => void
  className?: string
}

export interface LargestExpense {
  id: string
  date: string
  description: string | null
  amount: number
  categoryId: string | null
  categoryName: string | null
}

function Key({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <kbd
      aria-label={label}
      className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border bg-secondary px-1.5 font-sans text-[0.6875rem] font-bold text-muted-foreground"
    >
      {children}
    </kbd>
  )
}

/** Desktop: the selected transaction beside the table, or an overview while nothing is selected. */
export function TransactionDetailPanel({
  transaction, onClose, onEdit, onDelete, deleteError, isDeleting, filters, onFilter,
  largest, categories = [], onSelectId, className,
}: Props) {
  const confirm = useDeleteConfirm(transaction)

  if (!transaction) {
    return (
      <PanelOverview
        largest={largest}
        categories={categories}
        onSelectId={onSelectId}
        className={className}
      />
    )
  }

  const canFilterCategory = Boolean(transaction.category_id && transaction.category)
    && !(filters.categoryId === transaction.category_id && !filters.withSubcategories)
  const canFilterAccount = Boolean(transaction.account) && filters.accountId !== transaction.account_id

  return (
    <aside
      aria-labelledby="transaction-panel-title"
      className={cn('flex min-h-0 flex-col overflow-hidden rounded-2xl bg-card shadow-card', className)}
    >
      <header className="flex shrink-0 items-start justify-between gap-3 px-5 pt-4 pb-3">
        <div className="min-w-0">
          <h2 id="transaction-panel-title" className="text-base font-bold text-foreground">Transaction details</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{transactionLongDate(transaction)}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mr-2 shrink-0 text-muted-foreground"
          aria-label="Close details"
          onClick={() => { confirm.cancel(); onClose() }}
        >
          <X />
        </Button>
      </header>

      <div key={transaction.id} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-5">
        <TransactionDetailFacts
          transaction={transaction}
          confirmingDelete={confirm.confirming}
          deleteError={deleteError}
        />

        {(canFilterCategory || canFilterAccount) && (
          <div>
            <p className="mb-2 text-[0.8125rem] font-semibold text-muted-foreground">Show every transaction</p>
            <div className="flex flex-wrap gap-2">
              {canFilterCategory && (
                <Button
                  variant="outline"
                  size="sm"
                  className="max-w-full"
                  onClick={() => onFilter({ categoryId: transaction.category_id ?? '', withSubcategories: false })}
                >
                  <Tag />
                  <span className="truncate">In {transaction.category?.name}</span>
                </Button>
              )}
              {canFilterAccount && (
                <Button
                  variant="outline"
                  size="sm"
                  className="max-w-full"
                  onClick={() => onFilter({ accountId: transaction.account_id })}
                >
                  <WalletIcon className="size-3.5" />
                  <span className="truncate">From {transaction.account?.name}</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <footer className="flex shrink-0 items-center gap-2 border-t border-border px-5 py-4">
        <TransactionDetailActions
          transaction={transaction}
          confirmingDelete={confirm.confirming}
          onStartDelete={confirm.start}
          onCancelDelete={confirm.cancel}
          onDelete={onDelete}
          onEdit={onEdit}
          isDeleting={isDeleting}
        />
      </footer>
    </aside>
  )
}

function PanelOverview({
  largest, categories, onSelectId, className,
}: Pick<Props, 'largest' | 'onSelectId' | 'className'> & {
  categories: Array<{ id: string; color?: string | null }>
}) {
  const colorOf = new Map(categories.map(category => [category.id, category.color ?? null]))

  return (
    <aside
      aria-label="Transaction details"
      className={cn('flex min-h-0 flex-col overflow-y-auto overscroll-contain rounded-2xl bg-card shadow-card', className)}
    >
      <div className="px-5 pt-5 pb-4">
        <div className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <MousePointerClick className="size-5" aria-hidden="true" />
        </div>
        <h2 className="mt-3 text-base font-bold text-foreground">Select a transaction</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Its details appear here, ready to edit or delete.
        </p>
        <ul className="mt-4 grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-2 text-[0.8125rem] text-muted-foreground">
          <li className="contents">
            <span className="flex gap-1">
              <Key label="Up arrow"><ArrowUp className="size-3" aria-hidden="true" /></Key>
              <Key label="Down arrow"><ArrowDown className="size-3" aria-hidden="true" /></Key>
            </span>
            <span>Move through the list</span>
          </li>
          <li className="contents"><span><Key>Esc</Key></span><span>Clear the selection</span></li>
          <li className="contents"><span><Key>/</Key></span><span>Search</span></li>
        </ul>
      </div>

      {largest && largest.items.length > 0 && (
        <section aria-labelledby="largest-expenses" className="border-t border-border px-3 pt-4 pb-3">
          <div className="mb-1.5 flex items-baseline justify-between gap-3 px-2">
            <h3 id="largest-expenses" className="text-sm font-bold text-foreground">Largest expenses</h3>
            <p className="truncate text-xs text-muted-foreground">{largest.caption}</p>
          </div>
          <ol>
            {largest.items.map(tx => (
              <li key={tx.id}>
                <button
                  type="button"
                  onClick={() => onSelectId(tx.id)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <CategoryGlyph
                    name={tx.categoryName}
                    type="expense"
                    color={tx.categoryId ? colorOf.get(tx.categoryId) : null}
                    size="sm"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {tx.description || tx.categoryName || 'Transaction'}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {format(parseISO(tx.date), 'd MMM yyyy', { locale: idLocale })}
                      {tx.categoryName ? `, ${tx.categoryName}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-foreground">
                    {'\u2212'}{formatCurrency(tx.amount)}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </aside>
  )
}
