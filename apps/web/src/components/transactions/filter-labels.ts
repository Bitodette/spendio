import { format, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { hasCustomWindow, type DateRange, type TransactionFilters } from '@/lib/api/transactions'
import type { CategoryRef } from '@/types/database'

export const RANGE_LABELS: Record<DateRange, string> = {
  today: 'Today',
  week: 'Last 7 days',
  month: 'This month',
  all: 'All time',
}

function day(date: string, pattern: string): string {
  return format(parseISO(date), pattern, { locale: idLocale })
}

/** "1 – 31 Des 2026", "15 Nov – 14 Des 2026", "28 Des 2025 – 3 Jan 2026", "Since 1 Des 2026". */
export function windowLabel(from: string, to: string): string {
  if (from && to) {
    if (from === to) return day(from, 'd MMM yyyy')
    const sameMonth = from.slice(0, 7) === to.slice(0, 7)
    const sameYear = from.slice(0, 4) === to.slice(0, 4)
    const start = day(from, sameMonth ? 'd' : sameYear ? 'd MMM' : 'd MMM yyyy')
    return `${start} \u2013 ${day(to, 'd MMM yyyy')}`
  }
  if (from) return `Since ${day(from, 'd MMM yyyy')}`
  if (to) return `Until ${day(to, 'd MMM yyyy')}`
  return ''
}

/** The period the list and its summary cover: a preset, or the custom window. */
export function periodLabel(filters: Pick<TransactionFilters, 'range' | 'from' | 'to'>): string {
  return hasCustomWindow(filters) ? windowLabel(filters.from, filters.to) : RANGE_LABELS[filters.range]
}

/** Parents first, each followed by its subcategories; orphans last. */
export function orderCategories<T extends CategoryRef>(categories: T[]): T[] {
  const roots = categories.filter(category => category.parent_id === null)
  const children = categories.filter(category => category.parent_id !== null)
  return [
    ...roots.flatMap(root => [
      root,
      ...children.filter(child => child.parent_id === root.id),
    ]),
    ...children.filter(child => !roots.some(root => root.id === child.parent_id)),
  ]
}

export function hasSubcategories(categories: CategoryRef[], id: string): boolean {
  return Boolean(id) && categories.some(category => category.parent_id === id)
}
