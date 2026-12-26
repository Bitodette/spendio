'use client'

import { useEffect, useRef } from 'react'
import { format, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { CategoryGlyph } from '@/components/category-glyph'
import { dayLabel, groupByDay, netOf, transactionTitle } from '@/components/transactions/day-groups'
import {
  SORT_OPTIONS, nextColumnSort, sortValue, type SortKey, type TransactionSort,
} from '@/components/transactions/sort'
import { useLastSavedTransaction } from '@/lib/last-saved'
import { cn, formatCurrency } from '@/lib/utils'
import type { Transaction } from '@/lib/api/transactions'

interface Props {
  /** In display order. */
  transactions: Transaction[]
  sort: TransactionSort
  onSortChange: (sort: TransactionSort) => void
  categories?: Array<{ id: string; name: string; parent_id: string | null; color?: string | null }>
  selectedId: string | null
  onSelect: (tx: Transaction | null) => void
}

/*
 * Columns follow the table's own width, not the window's, so the layout holds
 * whatever the sidebar and detail panel leave. Narrow: description and amount,
 * with category and account on the sub-line. From 36rem the category gets a
 * column, from 40rem the account too.
 */
const COLUMNS = cn(
  'grid-cols-[minmax(0,1fr)_auto]',
  '@xl:grid-cols-[minmax(0,1fr)_fit-content(10rem)_auto]',
  '@min-[40rem]:grid-cols-[minmax(0,1fr)_fit-content(10rem)_fit-content(9rem)_auto]',
)
const ROW = 'col-span-full grid grid-cols-subgrid items-center px-4'
const SUB_LINE = 'mt-0.5 truncate text-[0.8125rem] text-muted-foreground'

function findRow(grid: HTMLElement | null, id: string): HTMLElement | null {
  return grid?.querySelector<HTMLElement>(`[data-tx-id="${CSS.escape(id)}"]`) ?? null
}

function signed(tx: Transaction): string {
  return `${tx.type === 'income' ? '+' : '\u2212'}${formatCurrency(tx.amount)}`
}

function SortHeader({
  label, column, sort, onSortChange, align = 'start',
}: {
  label: string
  column: Exclude<SortKey, 'date'>
  sort: TransactionSort
  onSortChange: (sort: TransactionSort) => void
  align?: 'start' | 'end'
}) {
  const active = sort.key === column
  const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown
  return (
    <button
      type="button"
      onClick={() => onSortChange(nextColumnSort(sort, column))}
      className={cn(
        '-mx-1.5 inline-flex h-8 items-center gap-1 rounded-md px-1.5 transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        align === 'end' && 'flex-row-reverse',
        active ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      {label}
      <Icon
        aria-hidden="true"
        className={cn('size-3.5', active ? 'text-foreground' : 'text-muted-foreground')}
      />
    </button>
  )
}

/** Desktop: the transactions as a dense, sortable table. One row is selected at a time. */
export function TransactionTable({
  transactions, sort, onSortChange, categories = [], selectedId, onSelect,
}: Props) {
  const gridRef = useRef<HTMLDivElement>(null)
  const lastSaved = useLastSavedTransaction()
  const byId = new Map(categories.map(category => [category.id, category]))
  const grouped = sort.key === 'date'
  const groups: Array<[string | null, Transaction[]]> = grouped ? groupByDay(transactions) : [[null, transactions]]
  const selectedLoaded = transactions.some(tx => tx.id === selectedId)
  const tabbableId = selectedLoaded ? selectedId : transactions[0]?.id

  // Keep the selected row in view, however it was chosen: keys, the panel, after a delete,
  // or once the page holding it has loaded.
  useEffect(() => {
    if (selectedId && selectedLoaded) findRow(gridRef.current, selectedId)?.scrollIntoView({ block: 'nearest' })
  }, [selectedId, selectedLoaded])

  const ariaSort = (column: SortKey) =>
    sort.key !== column ? undefined : sort.dir === 'asc' ? 'ascending' as const : 'descending' as const

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const id = (event.target as HTMLElement).dataset.txId
    if (!id || event.altKey || event.ctrlKey || event.metaKey) return
    const index = transactions.findIndex(tx => tx.id === id)
    if (index === -1) return

    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }
    let next: number | null = null
    if (event.key in steps) next = Math.min(Math.max(index + steps[event.key], 0), transactions.length - 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = transactions.length - 1
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(transactions[index])
      return
    } else if (event.key === 'Escape' && selectedId) {
      event.preventDefault()
      onSelect(null)
      return
    }
    if (next === null) return

    event.preventDefault()
    const target = transactions[next]
    onSelect(target)
    const row = findRow(gridRef.current, target.id)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div
      ref={gridRef}
      role="grid"
      aria-label={`Transactions, ${SORT_OPTIONS.find(option => option.value === sortValue(sort))?.label.toLowerCase()}`}
      aria-readonly="true"
      onKeyDown={handleKeyDown}
      className={cn(
        'grid gap-x-4 text-sm',
        COLUMNS,
        '[&>[role=rowgroup]:last-child>[role=row]:last-child]:border-b-0',
      )}
    >
      <div role="row" className={cn(ROW, 'sticky top-0 z-20 h-10 border-b border-border bg-card text-[0.8125rem] font-semibold text-muted-foreground')}>
        <div role="columnheader" aria-sort={ariaSort('description')}>
          <SortHeader label="Description" column="description" sort={sort} onSortChange={onSortChange} />
        </div>
        <div role="columnheader" className="hidden @xl:block">Category</div>
        <div role="columnheader" className="hidden @min-[40rem]:block">Account</div>
        <div role="columnheader" aria-sort={ariaSort('amount')} className="flex justify-end">
          <SortHeader label="Amount" column="amount" sort={sort} onSortChange={onSortChange} align="end" />
        </div>
      </div>

      {groups.map(([date, items]) => {
        const dayNet = netOf(items)
        return (
          <div key={date ?? 'all'} role="rowgroup" className="col-span-full grid grid-cols-subgrid">
            {date && (
              <div role="row" className={cn(ROW, 'sticky top-10 z-10 border-b border-border bg-secondary py-2')}>
                <div role="gridcell" className="col-span-full flex items-center justify-between gap-3 text-[0.8125rem]">
                  <span className="font-bold text-foreground">{dayLabel(date)}</span>
                  <span className="flex items-center gap-3 tabular-nums text-muted-foreground">
                    <span>{items.length} {items.length === 1 ? 'transaction' : 'transactions'}</span>
                    <span className={cn('font-semibold', dayNet >= 0 ? 'text-income' : 'text-foreground')}>
                      {dayNet >= 0 ? '+' : '\u2212'}{formatCurrency(Math.abs(dayNet))}
                    </span>
                  </span>
                </div>
              </div>
            )}

            {items.map(tx => {
              const title = transactionTitle(tx)
              const category = tx.category_id ? byId.get(tx.category_id) : undefined
              const parent = category?.parent_id ? byId.get(category.parent_id) : undefined
              const categoryName = tx.category?.name ?? 'Uncategorized'
              const day = grouped ? null : format(parseISO(tx.date), 'EEE, d MMM yyyy', { locale: idLocale })
              // What the sub-line carries depends on which columns fit.
              const narrow = [day, categoryName, tx.account?.name].filter(Boolean).join(', ')
              const medium = [day, tx.account?.name].filter(Boolean).join(', ')
              const selected = tx.id === selectedId
              const fresh = tx.id === lastSaved.id

              return (
                <div
                  key={tx.id}
                  role="row"
                  data-tx-id={tx.id}
                  tabIndex={tx.id === tabbableId ? 0 : -1}
                  aria-selected={selected}
                  onClick={() => onSelect(tx)}
                  onAnimationEnd={fresh ? lastSaved.clear : undefined}
                  className={cn(
                    ROW,
                    'min-h-12 scroll-mt-20 scroll-mb-2 border-b border-border py-2 outline-none transition-colors',
                    'hover:bg-muted aria-selected:bg-accent aria-selected:inset-ring aria-selected:inset-ring-primary/25 aria-selected:hover:bg-accent',
                    'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                    fresh && 'animate-fresh-row',
                  )}
                >
                  <div role="gridcell" className="flex min-w-0 items-center gap-3">
                    <CategoryGlyph
                      name={tx.category?.name}
                      type={tx.type}
                      color={category?.color ?? null}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground" title={title}>{title}</p>
                      {narrow && <p className={cn(SUB_LINE, '@xl:hidden')}>{narrow}</p>}
                      {medium && <p className={cn(SUB_LINE, 'hidden @xl:block @min-[40rem]:hidden')}>{medium}</p>}
                      {day && <p className={cn(SUB_LINE, 'hidden @min-[40rem]:block')}>{day}</p>}
                    </div>
                  </div>
                  <div
                    role="gridcell"
                    className={cn('hidden truncate @xl:block', tx.category ? 'text-foreground' : 'text-muted-foreground')}
                    title={parent ? `${parent.name} \u203a ${categoryName}` : categoryName}
                  >
                    {categoryName}
                  </div>
                  <div role="gridcell" className="hidden truncate text-muted-foreground @min-[40rem]:block">
                    {tx.account?.name ?? '\u2014'}
                  </div>
                  <div
                    role="gridcell"
                    className={cn(
                      'text-right font-bold whitespace-nowrap tabular-nums',
                      tx.type === 'income' ? 'text-income' : 'text-foreground',
                    )}
                  >
                    {signed(tx)}
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
