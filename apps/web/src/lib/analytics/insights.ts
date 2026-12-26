import { getDay, parseISO } from 'date-fns'
import type { TxType } from '@/types/database'
import type { InsightsData } from '@/lib/api/insights'

export interface CategoryMeta {
  id: string
  name: string
  color: string | null
  icon: string | null
  parent_id: string | null
  type: TxType
}

export interface CategoryChildRow {
  /** null = uncategorised. */
  id: string | null
  name: string
  current: number
  previous: number
  count: number
}

export interface CategoryGroup {
  /** The top-level category id, or null for uncategorised money. */
  id: string | null
  name: string
  color: string | null
  icon: string | null
  current: number
  previous: number
  count: number
  share: number
  /** Every stored category id that rolls up into this group. */
  memberIds: Array<string | null>
  children: CategoryChildRow[]
}

export const UNCATEGORISED = 'Uncategorized'

/**
 * Leaf rows from the API rolled up to their top-level category, biggest first.
 * A category whose parent is missing stands on its own.
 */
export function groupCategories(
  rows: InsightsData['categories'],
  categories: CategoryMeta[],
  type: TxType,
): CategoryGroup[] {
  const byId = new Map(categories.map(c => [c.id, c]))
  const groups = new Map<string, CategoryGroup>()

  for (const row of rows) {
    if (row.type !== type) continue
    const meta = row.categoryId ? byId.get(row.categoryId) : undefined
    const parent = meta?.parent_id ? byId.get(meta.parent_id) ?? meta : meta
    const key = parent?.id ?? '∅'
    let group = groups.get(key)
    if (!group) {
      group = {
        id: parent?.id ?? null,
        name: parent?.name ?? UNCATEGORISED,
        color: parent?.color ?? null,
        icon: parent?.icon ?? null,
        current: 0,
        previous: 0,
        count: 0,
        share: 0,
        memberIds: [],
        children: [],
      }
      groups.set(key, group)
    }
    group.current += row.current
    group.previous += row.previous
    group.count += row.count
    group.memberIds.push(row.categoryId)
    group.children.push({
      id: row.categoryId,
      name: meta?.name ?? UNCATEGORISED,
      current: row.current,
      previous: row.previous,
      count: row.count,
    })
  }

  const list = [...groups.values()]
  const total = list.reduce((sum, g) => sum + g.current, 0)
  for (const group of list) {
    group.share = total > 0 ? group.current / total : 0
    group.children.sort((a, b) => b.current - a.current || b.previous - a.previous)
  }
  // Groups with nothing this period but something last period still matter
  // ("you stopped spending on X"), so they sort to the end instead of vanishing.
  return list.sort((a, b) => b.current - a.current || b.previous - a.previous)
}

/** Spending per month for one group, oldest first, zero-filled over `months`. */
export function groupMonthly(
  categoryMonthly: InsightsData['categoryMonthly'],
  memberIds: Array<string | null>,
  months: string[],
): Array<{ month: string; expense: number }> {
  const members = new Set(memberIds)
  const sums = new Map<string, number>()
  for (const row of categoryMonthly) {
    if (!members.has(row.categoryId)) continue
    sums.set(row.month, (sums.get(row.month) ?? 0) + row.expense)
  }
  return months.map(month => ({ month, expense: sums.get(month) ?? 0 }))
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
export const WEEKDAY_NAMES = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'] as const

/** Monday-first weekday index (0 = Monday). */
export function weekdayIndex(date: string): number {
  return (getDay(parseISO(date)) + 6) % 7
}

/**
 * Average spending per weekday over the days that have happened. A weekday
 * that never occurred yet in the range averages to 0 with `days` 0.
 */
export function weekdayAverages(
  daily: InsightsData['daily'],
  today: string,
): Array<{ weekday: number; label: string; average: number; total: number; days: number }> {
  const totals = Array.from({ length: 7 }, () => ({ total: 0, days: 0 }))
  for (const day of daily) {
    if (day.date > today) continue
    const slot = totals[weekdayIndex(day.date)]
    slot.total += day.expense
    slot.days += 1
  }
  return totals.map((slot, weekday) => ({
    weekday,
    label: WEEKDAYS[weekday],
    total: slot.total,
    days: slot.days,
    average: slot.days > 0 ? slot.total / slot.days : 0,
  }))
}

/**
 * Five intensity steps for the spending calendar, from the spread of days with
 * spending: 0 for none, then quartiles, so one huge day does not wash out the rest.
 */
export function intensityScale(values: number[]): (value: number) => 0 | 1 | 2 | 3 | 4 {
  const spent = values.filter(v => v > 0).sort((a, b) => a - b)
  if (spent.length === 0) return () => 0
  const at = (q: number) => spent[Math.min(spent.length - 1, Math.floor(q * spent.length))]
  const q1 = at(0.25)
  const q2 = at(0.5)
  const q3 = at(0.75)
  return value => {
    if (value <= 0) return 0
    if (value <= q1) return 1
    if (value <= q2) return 2
    if (value <= q3) return 3
    return 4
  }
}

export function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}
