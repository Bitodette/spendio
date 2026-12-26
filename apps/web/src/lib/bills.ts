import { differenceInCalendarDays, format, parseISO } from 'date-fns'
// Type-only, so this file has no runtime imports and its tests need no alias.
import type { RecurringRow } from './api/recurring'

/**
 * Recurring rules are bills (or expected income). Nothing is recorded until
 * the person pays or receives one, so the app only says where each one stands.
 */
export type BillState = 'overdue' | 'today' | 'soon' | 'later' | 'paused' | 'done'

/** Bills due within this many days are listed on the dashboard. */
export const SOON_DAYS = 7

export interface BillStatus {
  state: BillState
  /** Calendar days until the due date; negative when overdue. */
  days: number
}

export function todayIso(now = new Date()): string {
  return format(now, 'yyyy-MM-dd')
}

export function billStatus(row: RecurringRow, today: string): BillStatus {
  const paidOff = row.total_installments !== null && row.paid_installments >= row.total_installments
  if (paidOff) return { state: 'done', days: 0 }
  if (!row.is_active) return { state: 'paused', days: 0 }

  const days = differenceInCalendarDays(parseISO(row.next_date), parseISO(today))
  if (days < 0) return { state: 'overdue', days }
  if (days === 0) return { state: 'today', days }
  if (days <= SOON_DAYS) return { state: 'soon', days }
  return { state: 'later', days }
}

/** Due today or overdue: the bills that wait on the person. */
export function needsAction(status: BillStatus): boolean {
  return status.state === 'overdue' || status.state === 'today'
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

export function billStatusLabel(row: RecurringRow, status: BillStatus): string {
  const income = row.type === 'income'
  switch (status.state) {
    case 'overdue':
      return income ? `${plural(-status.days, 'day')} late` : `Overdue by ${plural(-status.days, 'day')}`
    case 'today':
      return income ? 'Expected today' : 'Due today'
    case 'soon':
      if (status.days === 1) return income ? 'Expected tomorrow' : 'Due tomorrow'
      return `${income ? 'Expected' : 'Due'} in ${plural(status.days, 'day')}`
    case 'later':
      return `${income ? 'Expected' : 'Due'} ${format(parseISO(row.next_date), 'd MMM yyyy')}`
    case 'paused':
      return 'Paused'
    case 'done':
      return 'Paid off'
  }
}

export interface UpcomingBill {
  row: RecurringRow
  status: BillStatus
}

/** What needs paying now and what comes within SOON_DAYS, soonest first. */
export function upcomingBills(rows: RecurringRow[], today: string): UpcomingBill[] {
  return rows
    .map(row => ({ row, status: billStatus(row, today) }))
    .filter(({ status }) => needsAction(status) || status.state === 'soon')
    .sort((a, b) => a.row.next_date.localeCompare(b.row.next_date))
}

export function dueNowCount(rows: RecurringRow[], today: string): number {
  return rows.filter(row => needsAction(billStatus(row, today))).length
}

export function billTitle(row: RecurringRow, categoryName?: string | null): string {
  return row.description?.trim() || categoryName || (row.type === 'income' ? 'Expected income' : 'Bill')
}

/** "Pay" for a bill, "Receive" for expected income. */
export function payVerb(row: Pick<RecurringRow, 'type'>): string {
  return row.type === 'income' ? 'Receive' : 'Pay'
}
