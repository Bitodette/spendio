import { sql, type AnyColumn, type SQL } from 'drizzle-orm'
import { centsToMoney, moneyToCents } from '@spendio/shared'

/**
 * Pure helpers behind GET /api/v1/insights. Dates are `yyyy-MM-dd` calendar
 * days and are computed in UTC so daylight-saving changes cannot shift them.
 * Money stays a decimal string, or integer cents while being added up.
 */

const DAY_MS = 86_400_000

function isoToUtc(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0')
}

function utcToIso(ms: number): string {
  const date = new Date(ms)
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

export function addDays(date: string, days: number): string {
  return utcToIso(isoToUtc(date) + days * DAY_MS)
}

/** Number of days from `from` to `to`, both inclusive. */
export function daysInclusive(from: string, to: string): number {
  return Math.round((isoToUtc(to) - isoToUtc(from)) / DAY_MS) + 1
}

/**
 * The period to compare against, ending the day before `from`.
 *
 * A run of whole calendar months (1 Dec – 31 Dec, 1 Jan – 31 Dec) compares
 * with the same number of whole months before it, so December reads against
 * November rather than "31 Oct – 30 Nov". Any other window compares with the
 * same number of days.
 */
export function previousRange(from: string, to: string): {
  previousFrom: string
  previousTo: string
  days: number
} {
  const days = daysInclusive(from, to)
  const months = wholeMonthsSpan(from, to)
  if (months !== null) {
    const [year, month] = from.split('-').map(Number)
    const startIndex = year * 12 + (month - 1) - months
    const startYear = Math.floor(startIndex / 12)
    const startMonth = (startIndex % 12) + 1
    return {
      previousFrom: `${String(startYear).padStart(4, '0')}-${String(startMonth).padStart(2, '0')}-01`,
      previousTo: addDays(from, -1),
      days,
    }
  }
  return {
    previousFrom: addDays(from, -days),
    previousTo: addDays(from, -1),
    days,
  }
}

/**
 * The window to compare against, cut to like-for-like when the period is
 * still running: with today inside `from`..`to`, only the days so far are
 * compared, against the same number of days from the start of the previous
 * window. 1–25 December reads against 1–25 November, not all of November.
 */
export function comparisonRange(from: string, to: string, today: string): {
  previousFrom: string
  previousTo: string
  days: number
  /** Days of the period compared: all of them, or those up to today. */
  comparedDays: number
  partial: boolean
} {
  const base = previousRange(from, to)
  if (today < from || today >= to) {
    return { ...base, comparedDays: base.days, partial: false }
  }
  const comparedDays = daysInclusive(from, today)
  const alignedEnd = addDays(base.previousFrom, comparedDays - 1)
  return {
    previousFrom: base.previousFrom,
    previousTo: alignedEnd < base.previousTo ? alignedEnd : base.previousTo,
    days: base.days,
    comparedDays,
    partial: true,
  }
}

/** How many whole calendar months `from`..`to` covers, or null if it is not whole months. */
export function wholeMonthsSpan(from: string, to: string): number | null {
  if (!from.endsWith('-01')) return null
  if (addDays(to, 1).slice(8) !== '01') return null
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  const span = (ty * 12 + tm) - (fy * 12 + fm) + 1
  return span > 0 ? span : null
}

/** Every calendar day from `from` to `to`, inclusive, oldest first. */
export function datesBetween(from: string, to: string): string[] {
  const dates: string[] = []
  for (let ms = isoToUtc(from), end = isoToUtc(to); ms <= end; ms += DAY_MS) {
    dates.push(utcToIso(ms))
  }
  return dates
}

/** `YYYY-MM` of a `yyyy-MM-dd` date. */
export function monthOf(date: string): string {
  return date.slice(0, 7)
}

export function firstDayOfMonth(month: string): string {
  return `${month}-01`
}

export function lastDayOfMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  // Day 0 of the next month is the last day of this one.
  return utcToIso(Date.UTC(year, monthNumber, 0))
}

/** The `count` calendar months ending with `month`, oldest first. */
export function monthsEndingWith(month: string, count: number): string[] {
  const [year, monthNumber] = month.split('-').map(Number)
  const months: string[] = []
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, monthNumber - 1 - offset, 1))
    months.push(`${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}`)
  }
  return months
}

/** Canonical two-decimal money string from a Postgres numeric (or null for an empty sum). */
export function toMoney(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '0.00'
  return centsToMoney(moneyToCents(value))
}

/** Descending order of two money strings, without float conversion. */
export function compareMoneyDesc(left: string, right: string): number {
  const a = moneyToCents(left)
  const b = moneyToCents(right)
  return a === b ? 0 : a > b ? -1 : 1
}

// --- Transfers --------------------------------------------------------------

/**
 * `transferBetweenAccounts` writes an uncategorised expense
 * "`note` → `to account`" and an income "`note` ← `from account`".
 */
export const TRANSFER_OUT_MARKER = ' → '
export const TRANSFER_IN_MARKER = ' ← '

export function isTransfer(row: {
  categoryId: string | null
  description: string | null
}): boolean {
  if (row.categoryId !== null || row.description === null) return false
  return (
    row.description.includes(TRANSFER_OUT_MARKER) ||
    row.description.includes(TRANSFER_IN_MARKER)
  )
}

/**
 * SQL twin of `isTransfer`. Never null: a null description yields false, so
 * `not (...)` keeps uncategorised rows without a description.
 */
export function transferCondition(
  categoryId: AnyColumn | SQL,
  description: AnyColumn | SQL,
): SQL {
  return sql`(${categoryId} is null and coalesce(strpos(${description}, ${TRANSFER_OUT_MARKER}) > 0 or strpos(${description}, ${TRANSFER_IN_MARKER}) > 0, false))`
}

// --- Series -----------------------------------------------------------------

export interface DailyPoint {
  date: string
  income: string
  expense: string
  count: number
}

export function fillDaily(
  from: string,
  to: string,
  rows: Array<{ date: string; income: string | null; expense: string | null; count: number }>,
): DailyPoint[] {
  const byDate = new Map(rows.map(row => [row.date, row]))
  return datesBetween(from, to).map(date => {
    const row = byDate.get(date)
    return {
      date,
      income: toMoney(row?.income),
      expense: toMoney(row?.expense),
      count: row?.count ?? 0,
    }
  })
}

export interface MonthlyPoint {
  month: string
  income: string
  expense: string
}

export function fillMonthly(
  months: string[],
  rows: Array<{ month: string; income: string | null; expense: string | null }>,
): MonthlyPoint[] {
  const byMonth = new Map(rows.map(row => [row.month, row]))
  return months.map(month => {
    const row = byMonth.get(month)
    return { month, income: toMoney(row?.income), expense: toMoney(row?.expense) }
  })
}

// --- Descriptions -----------------------------------------------------------

/** Grouping key: trimmed and case-insensitive. Blank descriptions have none. */
export function descriptionKey(description: string | null): string | null {
  const key = description?.trim().toLowerCase() ?? ''
  return key === '' ? null : key
}

/** Expenses sharing one exact description and category, as SQL groups them. */
export interface DescriptionGroupRow {
  description: string | null
  categoryId: string | null
  count: number
  total: string
  /** Sortable recency of the newest row: `yyyy-MM-dd` date, then creation time. */
  lastSeen: string
}

export interface DescriptionRank {
  label: string
  count: number
  total: string
  categoryId: string | null
}

interface DescriptionBucket {
  label: string
  lastSeen: string
  count: number
  total: bigint
  categories: Map<string | null, { count: number; lastSeen: string }>
}

/**
 * Merges exact groups into trimmed, case-insensitive ones and returns the
 * `limit` most frequent, ties broken by total, then recency, then label.
 * `label` is the spelling of the newest row; `categoryId` the category used
 * most often in the group (ties: the most recently used).
 */
export function rankDescriptions(
  rows: DescriptionGroupRow[],
  limit = 10,
): DescriptionRank[] {
  const buckets = new Map<string, DescriptionBucket>()

  for (const row of rows) {
    const key = descriptionKey(row.description)
    if (key === null || row.count <= 0) continue

    const spelling = row.description!.trim()
    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = { label: spelling, lastSeen: row.lastSeen, count: 0, total: 0n, categories: new Map() }
      buckets.set(key, bucket)
    } else if (row.lastSeen > bucket.lastSeen) {
      bucket.label = spelling
      bucket.lastSeen = row.lastSeen
    }

    bucket.count += row.count
    bucket.total += moneyToCents(row.total)

    const category = bucket.categories.get(row.categoryId)
    if (category) {
      category.count += row.count
      if (row.lastSeen > category.lastSeen) category.lastSeen = row.lastSeen
    } else {
      bucket.categories.set(row.categoryId, { count: row.count, lastSeen: row.lastSeen })
    }
  }

  return [...buckets.values()]
    .sort((a, b) =>
      b.count - a.count ||
      (a.total === b.total ? 0 : a.total > b.total ? -1 : 1) ||
      (a.lastSeen === b.lastSeen ? 0 : a.lastSeen > b.lastSeen ? -1 : 1) ||
      a.label.localeCompare(b.label),
    )
    .slice(0, limit)
    .map(bucket => ({
      label: bucket.label,
      count: bucket.count,
      total: centsToMoney(bucket.total),
      categoryId: mostUsedCategory(bucket.categories),
    }))
}

function mostUsedCategory(
  categories: Map<string | null, { count: number; lastSeen: string }>,
): string | null {
  let best: { id: string | null; count: number; lastSeen: string } | null = null
  for (const [id, usage] of categories) {
    if (
      !best ||
      usage.count > best.count ||
      (usage.count === best.count && usage.lastSeen > best.lastSeen)
    ) {
      best = { id, ...usage }
    }
  }
  return best?.id ?? null
}

// --- Account balances -------------------------------------------------------

/**
 * Closing balance at the end of each month, reconstructed backwards from the
 * stored balance: balance now − signed sum of everything dated after the
 * month's last day. A month that is not over yet (its last day is today or
 * later) reports the balance now.
 *
 * `monthlyNet` is the signed (income +, expense −) sum per month of the
 * account's transactions; it must cover every month after the first one in
 * `months`, future months included.
 */
export function balanceHistory(input: {
  balance: string
  months: string[]
  today: string
  monthlyNet: Array<{ month: string; net: string | null }>
}): Array<{ month: string; balance: string }> {
  const current = moneyToCents(toMoney(input.balance))
  const net = input.monthlyNet
    .map(row => ({ month: row.month, cents: moneyToCents(toMoney(row.net)) }))
    .sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : 0))

  return input.months.map(month => {
    if (lastDayOfMonth(month) >= input.today) {
      return { month, balance: centsToMoney(current) }
    }
    let after = 0n
    for (const row of net) {
      if (row.month > month) after += row.cents
    }
    return { month, balance: centsToMoney(current - after) }
  })
}
