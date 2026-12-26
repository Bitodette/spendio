import { endOfMonth, format, startOfMonth, subDays } from 'date-fns'
import { apiDownload, apiFetch } from '@/lib/api/client'
import { fromMoney } from '@/lib/api/money'
import { listAccountOptions } from '@/lib/api/accounts'
import { listCategories, type CategoryRow } from '@/lib/api/categories'
import type { AccountType, TxType } from '@/types/database'
import type { CreateTransactionInput, UpdateTransactionInput } from '@spendio/shared'

export type DateRange = 'today' | 'week' | 'month' | 'all'

export interface TransactionFilters {
  search: string
  accountId: string
  categoryId: string
  range: DateRange
  /** A custom window as `yyyy-MM-dd`, both ends inclusive. When either is set it replaces `range`. */
  from: string
  to: string
  /** With `categoryId`, also include that category's subcategories. */
  withSubcategories: boolean
}

export const EMPTY_FILTERS: TransactionFilters = {
  search: '',
  accountId: '',
  categoryId: '',
  range: 'month',
  from: '',
  to: '',
  withSubcategories: false,
}

const DATE_RANGES: readonly DateRange[] = ['today', 'week', 'month', 'all']
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isIsoDate(value: string | null): value is string {
  if (!value || !ISO_DATE_RE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function hasCustomWindow(filters: Pick<TransactionFilters, 'from' | 'to'>): boolean {
  return Boolean(filters.from || filters.to)
}

/**
 * Reads the Transactions page filters from its URL:
 * `?from=yyyy-MM-dd&to=yyyy-MM-dd&account=<uuid>&category=<uuid>&sub=1&q=<text>&range=week`.
 * Anything malformed is ignored rather than sent to the API.
 */
export function filtersFromSearchParams(params: URLSearchParams): TransactionFilters {
  let from = params.get('from')
  let to = params.get('to')
  from = isIsoDate(from) ? from : ''
  to = isIsoDate(to) ? to : ''
  if (from && to && from > to) [from, to] = [to, from]
  const range = params.get('range') as DateRange | null
  const account = params.get('account')
  const category = params.get('category')
  const categoryId = category && UUID_RE.test(category) ? category : ''

  return {
    search: (params.get('q') ?? '').slice(0, 200),
    accountId: account && UUID_RE.test(account) ? account : '',
    categoryId,
    range: range && DATE_RANGES.includes(range) ? range : EMPTY_FILTERS.range,
    from,
    to,
    withSubcategories: Boolean(categoryId) && params.get('sub') === '1',
  }
}

/** The inverse of `filtersFromSearchParams`; defaults are left out so a plain visit keeps a clean URL. */
export function filtersToSearchParams(filters: TransactionFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  if (!hasCustomWindow(filters) && filters.range !== EMPTY_FILTERS.range) params.set('range', filters.range)
  if (filters.accountId) params.set('account', filters.accountId)
  if (filters.categoryId) {
    params.set('category', filters.categoryId)
    if (filters.withSubcategories) params.set('sub', '1')
  }
  if (filters.search) params.set('q', filters.search)
  return params
}

/** A link to the Transactions page with these filters applied, e.g. from Insights. */
export function transactionsHref(filters: Partial<TransactionFilters> = {}): string {
  const query = filtersToSearchParams({ ...EMPTY_FILTERS, ...filters }).toString()
  return query ? `/transactions?${query}` : '/transactions'
}

export interface Transaction {
  id: string
  account_id: string
  category_id: string | null
  type: TxType
  amount: number
  description: string | null
  date: string
  created_at: string
  category: { name: string } | null
  account: { name: string } | null
}

export interface AccountOption {
  id: string
  name: string
  type: AccountType
}

export type TransactionInput = CreateTransactionInput

interface TransactionDto {
  id: string
  accountId: string
  categoryId: string | null
  type: TxType
  amount: string
  description: string | null
  date: string
  createdAt: string
  category: { name: string } | null
  account: { name: string } | null
}

interface TransactionSummaryDto {
  income: string
  expense: string
  net: string
  /** Rows matching the filters, across every page. Not every API version sends it. */
  count?: number | string
  transferCount?: number | string
}

interface TransactionListResponse {
  items: TransactionDto[]
  nextCursor: string | null
  summary: TransactionSummaryDto
}

export interface TransactionSummary {
  income: number
  expense: number
  net: number
  /** Rows matching the filters across every page; `null` when the API doesn't say. */
  count: number | null
  /** Of `count`, the transfer rows; totals leave these out. */
  transferCount: number
}

export interface TransactionPage {
  items: Transaction[]
  nextCursor: string | null
  summary: TransactionSummary
}

interface MutationDto {
  id: string
}

const PAGE_SIZE = 50

function toTransaction(dto: TransactionDto): Transaction {
  return {
    id: dto.id,
    account_id: dto.accountId,
    category_id: dto.categoryId,
    type: dto.type,
    amount: fromMoney(dto.amount),
    description: dto.description,
    date: dto.date,
    created_at: dto.createdAt,
    category: dto.category,
    account: dto.account,
  }
}

export async function fetchTransactionPage(
  filters: TransactionFilters,
  cursor: string | null,
): Promise<TransactionPage> {
  const query = new URLSearchParams({ limit: String(PAGE_SIZE) })
  // A custom window replaces the preset range on the server.
  if (hasCustomWindow(filters)) {
    if (filters.from) query.set('from', filters.from)
    if (filters.to) query.set('to', filters.to)
  } else {
    query.set('range', filters.range)
  }
  if (filters.search) query.set('search', filters.search)
  if (filters.accountId) query.set('accountId', filters.accountId)
  if (filters.categoryId) {
    query.set('categoryId', filters.categoryId)
    if (filters.withSubcategories) query.set('withSubcategories', 'true')
  }
  if (cursor) query.set('cursor', cursor)

  const response = await apiFetch<TransactionListResponse>(`/api/v1/transactions?${query}`)

  return {
    items: response.items.map(toTransaction),
    nextCursor: response.nextCursor,
    summary: {
      income: fromMoney(response.summary.income),
      expense: fromMoney(response.summary.expense),
      net: fromMoney(response.summary.net),
      count: response.summary.count == null ? null : Number(response.summary.count),
      transferCount: Number(response.summary.transferCount ?? 0),
    },
  }
}

/** One transaction, for the detail panel when it isn't among the loaded rows. */
export async function fetchTransaction(id: string): Promise<Transaction> {
  return toTransaction(await apiFetch<TransactionDto>(`/api/v1/transactions/${id}`))
}

/**
 * The inclusive `yyyy-MM-dd` window the list covers, as the API resolves it.
 * `null` for windows with no useful bounds (all time, or a custom window open at one end).
 */
export function filterWindow(
  filters: Pick<TransactionFilters, 'range' | 'from' | 'to'>,
  now = new Date(),
): { from: string; to: string } | null {
  if (hasCustomWindow(filters)) return filters.from && filters.to ? { from: filters.from, to: filters.to } : null
  const iso = (date: Date) => format(date, 'yyyy-MM-dd')
  switch (filters.range) {
    case 'today':
      return { from: iso(now), to: iso(now) }
    case 'week':
      return { from: iso(subDays(now, 7)), to: iso(now) }
    case 'month':
      return { from: iso(startOfMonth(now)), to: iso(endOfMonth(now)) }
    case 'all':
      return null
  }
}

export function fetchAccountOptions(): Promise<AccountOption[]> {
  return listAccountOptions()
}

export function fetchCategories(): Promise<CategoryRow[]> {
  return listCategories()
}

export async function createTransaction(input: TransactionInput): Promise<string> {
  const created = await apiFetch<MutationDto>('/api/v1/transactions', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return created.id
}

export async function updateTransaction(id: string, input: UpdateTransactionInput): Promise<void> {
  await apiFetch(`/api/v1/transactions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export async function deleteTransaction(id: string): Promise<void> {
  await apiFetch(`/api/v1/transactions/${id}`, { method: 'DELETE' })
}

/** Downloads every transaction in a `YYYY-MM` month as CSV. */
export function downloadTransactionsCsv(month: string): Promise<void> {
  return apiDownload(
    `/api/v1/transactions/export?${new URLSearchParams({ month })}`,
    `spendio-${month}.csv`,
  )
}

/**
 * A transfer between the owner's own accounts, as the API writes it: an
 * uncategorised pair whose description carries " → " (out) or " ← " (in).
 * Totals leave these out; the list still shows them.
 */
export function isTransfer(tx: { category_id: string | null; description: string | null }): boolean {
  if (tx.category_id !== null || !tx.description) return false
  return tx.description.includes(' \u2192 ') || tx.description.includes(' \u2190 ')
}
