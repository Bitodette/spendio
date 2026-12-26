'use client'

import { ArrowUpDown, Check, ListTree, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CategoryOptions, categoryValue } from '@/components/forms/category-options'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CustomWindowChip } from '@/components/transactions/TransactionFiltersBar'
import { RANGE_LABELS, hasSubcategories } from '@/components/transactions/filter-labels'
import { SORT_OPTIONS, sortValue, type TransactionSort } from '@/components/transactions/sort'
import {
  EMPTY_FILTERS, hasCustomWindow, type AccountOption, type TransactionFilters, type TransactionSummary,
} from '@/lib/api/transactions'
import { cn, formatCurrency } from '@/lib/utils'
import type { CategoryRef } from '@/types/database'

interface Props {
  filters: TransactionFilters
  searchValue: string
  onSearchChange: (value: string, immediate?: boolean) => void
  onChange: (patch: Partial<TransactionFilters>) => void
  accounts: AccountOption[]
  categories: CategoryRef[]
  hasActiveFilters: boolean
  onClearFilters: () => void
  searchRef?: React.Ref<HTMLInputElement>
  summary?: TransactionSummary
  sort: TransactionSort
  onSortChange: (sort: TransactionSort) => void
  /** How many rows are in, and what the sort covers. */
  status: string
}

function Figure({ label, value, tone }: { label: string; value: string; tone: 'income' | 'ink' }) {
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      <dt className="text-[0.8125rem] text-muted-foreground">{label}</dt>
      <dd className={cn(
        'truncate text-[0.9375rem] font-extrabold tabular-nums',
        tone === 'income' ? 'text-income' : 'text-foreground',
      )}>
        {value}
      </dd>
    </div>
  )
}

/** Desktop: search, period, account, category, the period's totals and the sort, in one band above the table. */
export function TransactionToolbar({
  filters, searchValue, onSearchChange, onChange, accounts, categories, hasActiveFilters, onClearFilters,
  searchRef, summary, sort, onSortChange, status,
}: Props) {
  const income = summary?.income ?? 0
  const expense = summary?.expense ?? 0
  const net = summary?.net ?? 0

  return (
    <section aria-label="Filters and totals" className="shrink-0 rounded-2xl bg-card shadow-card">
      <div className="flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-40 flex-1 xl:min-w-48">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            placeholder="Search transactions..."
            aria-label="Search transactions"
            aria-keyshortcuts="/"
            value={searchValue}
            onChange={event => onSearchChange(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') onSearchChange(searchValue, true)
              if (event.key === 'Escape' && searchValue) {
                event.preventDefault()
                onSearchChange('')
              }
            }}
            className="peer pr-10 pl-9"
          />
          {searchValue ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange('')}
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3 flex h-6 min-w-6 -translate-y-1/2 items-center justify-center rounded-md border border-border bg-card px-1.5 font-sans text-[0.6875rem] font-bold text-muted-foreground peer-focus-visible:hidden"
            >
              /
            </kbd>
          )}
        </div>

        {hasCustomWindow(filters) ? (
          <CustomWindowChip
            from={filters.from}
            to={filters.to}
            onClear={() => onChange({ from: '', to: '', range: EMPTY_FILTERS.range })}
            className="max-w-64"
          />
        ) : (
          <Select
            value={filters.range}
            onValueChange={range => onChange({ range: range as TransactionFilters['range'], from: '', to: '' })}
          >
            <SelectTrigger className="w-36 xl:w-40" aria-label="Date range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(RANGE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select
          value={filters.accountId || 'all'}
          onValueChange={value => onChange({ accountId: value === 'all' ? '' : value })}
        >
          <SelectTrigger
            className={cn('w-36 xl:w-40', filters.accountId && 'border-input bg-card font-semibold')}
            aria-label="Account"
          >
            <SelectValue placeholder="All accounts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All accounts</SelectItem>
            {accounts.map(account => (
              <SelectItem key={account.id} value={account.id}>{account.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.categoryId || 'all'}
          onValueChange={value => onChange({ categoryId: value === 'all' ? '' : value, withSubcategories: false })}
        >
          <SelectTrigger
            // From xl it grows to fit "Parent › Subcategory" and the search field gives way; narrower, it names the subcategory alone.
            className={cn('w-36 xl:w-fit xl:min-w-40 xl:max-w-64', filters.categoryId && 'border-input bg-card font-semibold')}
            aria-label="Category"
          >
            <SelectValue placeholder="All categories">
              {categoryValue(categories, filters.categoryId, { dots: false, parentClassName: 'max-xl:hidden' })}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            <CategoryOptions categories={categories} dots={false} />
          </SelectContent>
        </Select>

        {hasSubcategories(categories, filters.categoryId) && (
          <Button
            variant="outline"
            aria-pressed={filters.withSubcategories}
            onClick={() => onChange({ withSubcategories: !filters.withSubcategories })}
            className="sm:h-11 aria-pressed:border-primary/40 aria-pressed:bg-accent aria-pressed:text-accent-foreground"
          >
            {filters.withSubcategories ? <Check /> : <ListTree />} Subcategories
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-border py-2 pr-3 pl-4">
        <dl className="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-1 xl:gap-x-6">
          <Figure label="Income" value={`${income > 0 ? '+' : ''}${formatCurrency(income)}`} tone="income" />
          <Figure label="Spending" value={`${expense > 0 ? '\u2212' : ''}${formatCurrency(expense)}`} tone="ink" />
          <Figure
            label="Net"
            value={`${net > 0 ? '+' : net < 0 ? '\u2212' : ''}${formatCurrency(Math.abs(net))}`}
            tone={net > 0 ? 'income' : 'ink'}
          />
        </dl>

        <div className="ml-auto flex items-center gap-3">
          <p className="text-[0.8125rem] text-muted-foreground" aria-live="polite">{status}</p>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onClearFilters}>
              <X /> Clear filters
            </Button>
          )}
          <Select
            value={sortValue(sort)}
            onValueChange={value => {
              const option = SORT_OPTIONS.find(item => item.value === value)
              if (option) onSortChange(option.sort)
            }}
          >
            <SelectTrigger size="sm" className="gap-1.5 bg-transparent font-semibold" aria-label="Sort transactions">
              <ArrowUpDown className="text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {SORT_OPTIONS.map(option => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </section>
  )
}
