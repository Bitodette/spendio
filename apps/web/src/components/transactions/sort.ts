import { transactionTitle } from '@/components/transactions/day-groups'
import type { Transaction } from '@/lib/api/transactions'

export type SortKey = 'date' | 'amount' | 'description'
export type SortDirection = 'asc' | 'desc'
export interface TransactionSort {
  key: SortKey
  dir: SortDirection
}

/** The server's order: newest day first, then newest entry first. */
export const DEFAULT_SORT: TransactionSort = { key: 'date', dir: 'desc' }

export const SORT_OPTIONS: Array<{ value: string; label: string; sort: TransactionSort }> = [
  { value: 'date-desc', label: 'Newest first', sort: { key: 'date', dir: 'desc' } },
  { value: 'date-asc', label: 'Oldest first', sort: { key: 'date', dir: 'asc' } },
  { value: 'amount-desc', label: 'Largest amount', sort: { key: 'amount', dir: 'desc' } },
  { value: 'amount-asc', label: 'Smallest amount', sort: { key: 'amount', dir: 'asc' } },
  { value: 'description-asc', label: 'Description A\u2013Z', sort: { key: 'description', dir: 'asc' } },
  { value: 'description-desc', label: 'Description Z\u2013A', sort: { key: 'description', dir: 'desc' } },
]

export function sortValue(sort: TransactionSort): string {
  return `${sort.key}-${sort.dir}`
}

export function isDefaultSort(sort: TransactionSort): boolean {
  return sort.key === DEFAULT_SORT.key && sort.dir === DEFAULT_SORT.dir
}

const collator = new Intl.Collator('id', { sensitivity: 'base', numeric: true })

/**
 * Sorts the loaded transactions. Ties keep the server's order, so equal amounts
 * still read newest first.
 */
export function sortTransactions(transactions: Transaction[], sort: TransactionSort): Transaction[] {
  if (isDefaultSort(sort)) return transactions
  if (sort.key === 'date') return [...transactions].reverse()

  const indexed = transactions.map((tx, index) => ({ tx, index }))
  const sign = sort.dir === 'asc' ? 1 : -1
  indexed.sort((a, b) => {
    const order = sort.key === 'amount'
      ? a.tx.amount - b.tx.amount
      : collator.compare(transactionTitle(a.tx), transactionTitle(b.tx))
    return order === 0 ? a.index - b.index : order * sign
  })
  return indexed.map(item => item.tx)
}

/** Header clicks cycle a column: its natural direction, the other, then back to date order. */
export function nextColumnSort(current: TransactionSort, key: Exclude<SortKey, 'date'>): TransactionSort {
  const first: SortDirection = key === 'amount' ? 'desc' : 'asc'
  if (current.key !== key) return { key, dir: first }
  if (current.dir === first) return { key, dir: first === 'asc' ? 'desc' : 'asc' }
  return DEFAULT_SORT
}
