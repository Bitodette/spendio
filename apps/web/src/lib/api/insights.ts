import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfYear,
  subMonths,
  subYears,
} from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import type { InsightsResponse, TxType } from '@spendio/shared'
import { apiFetch } from '@/lib/api/client'
import { fromMoney } from '@/lib/api/money'

/* ------------------------------------------------------------------------- */
/* Periods                                                                    */
/* ------------------------------------------------------------------------- */

export const PERIOD_PRESETS = [
  { id: 'this-month', label: 'This month' },
  { id: 'last-month', label: 'Last month' },
  { id: '3m', label: 'Last 3 months' },
  { id: '6m', label: 'Last 6 months' },
  { id: '12m', label: 'Last 12 months' },
  { id: 'this-year', label: 'This year' },
  { id: 'last-year', label: 'Last year' },
] as const

export type PeriodPreset = (typeof PERIOD_PRESETS)[number]['id']

export interface Period {
  /** Inclusive, yyyy-MM-dd. */
  from: string
  /** Inclusive, yyyy-MM-dd. */
  to: string
}

const iso = (date: Date) => format(date, 'yyyy-MM-dd')

export function isPeriodPreset(value: string | null): value is PeriodPreset {
  return PERIOD_PRESETS.some(p => p.id === value)
}

/** A preset resolved against today. Month-based presets end at the end of the current month. */
export function resolvePeriod(preset: PeriodPreset, now = new Date()): Period {
  switch (preset) {
    case 'this-month':
      return { from: iso(startOfMonth(now)), to: iso(endOfMonth(now)) }
    case 'last-month': {
      const last = subMonths(now, 1)
      return { from: iso(startOfMonth(last)), to: iso(endOfMonth(last)) }
    }
    case '3m':
      return { from: iso(startOfMonth(subMonths(now, 2))), to: iso(endOfMonth(now)) }
    case '6m':
      return { from: iso(startOfMonth(subMonths(now, 5))), to: iso(endOfMonth(now)) }
    case '12m':
      return { from: iso(startOfMonth(subMonths(now, 11))), to: iso(endOfMonth(now)) }
    case 'this-year':
      return { from: iso(startOfYear(now)), to: iso(endOfYear(now)) }
    case 'last-year': {
      const last = subYears(now, 1)
      return { from: iso(startOfYear(last)), to: iso(endOfYear(last)) }
    }
  }
}

/** One calendar month as a period, from a yyyy-MM key. */
export function monthPeriod(month: string): Period {
  const start = parseISO(`${month}-01`)
  return { from: iso(start), to: iso(endOfMonth(start)) }
}

/** "1 Dec – 31 Dec 2026", or "Dec 2026" for one whole month. */
export function periodLabel({ from, to }: Period): string {
  const start = parseISO(from)
  const end = parseISO(to)
  if (from === iso(startOfMonth(start)) && to === iso(endOfMonth(start))) {
    return format(start, 'MMMM yyyy', { locale: idLocale })
  }
  if (from === to) return format(start, 'd MMM yyyy', { locale: idLocale })
  const sameYear = start.getFullYear() === end.getFullYear()
  return `${format(start, sameYear ? 'd MMM' : 'd MMM yyyy', { locale: idLocale })} – ${format(end, 'd MMM yyyy', { locale: idLocale })}`
}

/** The days of a period that have already happened (at least 1). */
export function elapsedDays(period: Period, now = new Date()): number {
  const start = parseISO(period.from)
  const end = parseISO(period.to)
  const today = parseISO(iso(now))
  if (today < start) return 1
  const last = today < end ? today : end
  return differenceInCalendarDays(last, start) + 1
}

export function periodDays(period: Period): number {
  return differenceInCalendarDays(parseISO(period.to), parseISO(period.from)) + 1
}

export { addDays }

/* ------------------------------------------------------------------------- */
/* Data                                                                       */
/* ------------------------------------------------------------------------- */

export interface PeriodTotals {
  income: number
  expense: number
  net: number
  count: number
}

export interface InsightsCategoryRow {
  categoryId: string | null
  type: TxType
  current: number
  previous: number
  count: number
}

export interface InsightsData {
  range: InsightsResponse['range']
  current: PeriodTotals
  previous: PeriodTotals
  transfers: { count: number; amount: number }
  categories: InsightsCategoryRow[]
  monthly: Array<{ month: string; income: number; expense: number; net: number }>
  categoryMonthly: Array<{ month: string; categoryId: string | null; expense: number }>
  daily: Array<{ date: string; income: number; expense: number; count: number }>
  topTransactions: Array<{
    id: string
    date: string
    description: string | null
    amount: number
    categoryId: string | null
    accountId: string
  }>
  topDescriptions: Array<{ label: string; count: number; total: number; categoryId: string | null }>
  accountHistory: Array<{
    accountId: string
    name: string
    color: string | null
    current: number
    points: Array<{ month: string; balance: number }>
  }>
}

function totals(t: InsightsResponse['totals']['current']): PeriodTotals {
  const income = fromMoney(t.income)
  const expense = fromMoney(t.expense)
  return { income, expense, net: income - expense, count: t.count }
}

export async function fetchInsights(period: Period, accountId?: string): Promise<InsightsData> {
  const params = new URLSearchParams({ from: period.from, to: period.to })
  if (accountId) params.set('accountId', accountId)
  const dto = await apiFetch<InsightsResponse>(`/api/v1/insights?${params}`)

  return {
    range: dto.range,
    current: totals(dto.totals.current),
    previous: totals(dto.totals.previous),
    transfers: { count: dto.totals.transfers.count, amount: fromMoney(dto.totals.transfers.amount) },
    categories: dto.categories.map(row => ({
      categoryId: row.categoryId,
      type: row.type,
      current: fromMoney(row.current),
      previous: fromMoney(row.previous),
      count: row.count,
    })),
    monthly: dto.monthly.map(row => {
      const income = fromMoney(row.income)
      const expense = fromMoney(row.expense)
      return { month: row.month, income, expense, net: income - expense }
    }),
    categoryMonthly: dto.categoryMonthly.map(row => ({
      month: row.month,
      categoryId: row.categoryId,
      expense: fromMoney(row.expense),
    })),
    daily: dto.daily.map(row => ({
      date: row.date,
      income: fromMoney(row.income),
      expense: fromMoney(row.expense),
      count: row.count,
    })),
    topTransactions: dto.topTransactions.map(row => ({ ...row, amount: fromMoney(row.amount) })),
    topDescriptions: dto.topDescriptions.map(row => ({ ...row, total: fromMoney(row.total) })),
    accountHistory: dto.accountHistory.map(row => ({
      accountId: row.accountId,
      name: row.name,
      color: row.color,
      current: fromMoney(row.current),
      points: row.points.map(p => ({ month: p.month, balance: fromMoney(p.balance) })),
    })),
  }
}

/** Link into the Transactions page with the same window and filters. */
export function transactionsHref(
  period: Period,
  filters: { accountId?: string; categoryId?: string | null; withSubcategories?: boolean; search?: string } = {},
): string {
  const params = new URLSearchParams({ from: period.from, to: period.to })
  if (filters.accountId) params.set('account', filters.accountId)
  if (filters.categoryId) params.set('category', filters.categoryId)
  if (filters.categoryId && filters.withSubcategories) params.set('sub', '1')
  if (filters.search) params.set('q', filters.search)
  return `/transactions?${params}`
}

/** Percentage change, or null when there is nothing to compare against. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return ((current - previous) / Math.abs(previous)) * 100
}

export interface CategoryTransaction {
  id: string
  date: string
  description: string | null
  amount: number
  type: TxType
  categoryId: string | null
  accountId: string
}

/** The latest few transactions in one category (and its subcategories) within a period. */
export async function fetchCategoryTransactions(
  period: Period,
  categoryId: string,
  accountId?: string,
  limit = 5,
): Promise<CategoryTransaction[]> {
  const params = new URLSearchParams({
    from: period.from,
    to: period.to,
    categoryId,
    withSubcategories: 'true',
    limit: String(limit),
  })
  if (accountId) params.set('accountId', accountId)
  const page = await apiFetch<{
    items: Array<{
      id: string
      date: string
      description: string | null
      amount: string
      type: TxType
      categoryId: string | null
      accountId: string
    }>
  }>(`/api/v1/transactions?${params}`)
  return page.items.map(item => ({
    id: item.id,
    date: item.date,
    description: item.description,
    amount: fromMoney(item.amount),
    type: item.type,
    categoryId: item.categoryId,
    accountId: item.accountId,
  }))
}
