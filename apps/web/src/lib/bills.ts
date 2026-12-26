import {
  addMonths, addWeeks, addYears, differenceInCalendarDays, endOfMonth, format, parseISO, startOfMonth,
} from 'date-fns'
// Type-only, so this file has no runtime imports and its tests need no alias.
import type { BillPayment, Frequency, RecurringRow } from './api/recurring'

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

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
}

/**
 * The due date after `date`, stepped the way the API steps a rule (from the
 * previous due date, so 31 Jan, then 28 Feb, then 28 Mar).
 */
export function nextDue(date: string, frequency: Frequency): string {
  const current = parseISO(date)
  const next = frequency === 'weekly' ? addWeeks(current, 1) : frequency === 'monthly' ? addMonths(current, 1) : addYears(current, 1)
  return format(next, 'yyyy-MM-dd')
}

export interface Occurrence {
  row: RecurringRow
  date: string
}

/** The unpaid due dates of one rule up to `end`, including any already overdue. */
export function occurrencesUntil(row: RecurringRow, end: string, today: string): Occurrence[] {
  const { state } = billStatus(row, today)
  if (state === 'paused' || state === 'done') return []
  const left = row.total_installments === null
    ? Number.POSITIVE_INFINITY
    : row.total_installments - row.paid_installments
  const out: Occurrence[] = []
  // A weekly rule left unpaid for years is still a few hundred dates at most.
  for (let date = row.next_date; date <= end && out.length < left && out.length < 600; date = nextDue(date, row.frequency)) {
    out.push({ row, date })
  }
  return out
}

export interface AccountOutlook {
  accountId: string
  toPay: number
  toReceive: number
}

export type MonthKind = 'past' | 'current' | 'future'

export interface MonthOutlook {
  kind: MonthKind
  monthStart: string
  monthEnd: string
  /**
   * Unpaid in this month. For the current month that also counts bills still
   * open from before it; a future month assumes earlier ones are paid on time.
   */
  toPay: number
  toReceive: number
  /** Bills still unpaid from before this month (current month only). */
  overdueBefore: Occurrence[]
  /** Unpaid due dates in this month, by day. */
  days: Map<string, Occurrence[]>
  /** Recorded payments, by the due date each one settled. */
  paid: Map<string, BillPayment[]>
  paidOut: number
  paidIn: number
  /** Accounts with something unpaid, the biggest payer first. */
  accounts: AccountOutlook[]
}

/**
 * One month of bills: what is still unpaid (and from which account) and what
 * was paid. `month` is any date in the month to show; it defaults to today's.
 */
export function monthOutlook(
  rows: RecurringRow[],
  today: string,
  month: string = today,
  payments: BillPayment[] = [],
): MonthOutlook {
  const monthStart = format(startOfMonth(parseISO(month)), 'yyyy-MM-dd')
  const monthEnd = format(endOfMonth(parseISO(month)), 'yyyy-MM-dd')
  const thisMonth = format(startOfMonth(parseISO(today)), 'yyyy-MM-dd')
  const kind: MonthKind = monthStart < thisMonth ? 'past' : monthStart > thisMonth ? 'future' : 'current'
  const days = new Map<string, Occurrence[]>()
  const overdueBefore: Occurrence[] = []
  const byAccount = new Map<string, AccountOutlook>()
  let toPay = 0
  let toReceive = 0

  for (const row of rows) {
    for (const occurrence of occurrencesUntil(row, monthEnd, today)) {
      const before = occurrence.date < monthStart
      // Before this month counts only when this month is the current one.
      if (before && kind !== 'current') continue

      const income = row.type === 'income'
      if (income) toReceive += row.amount
      else toPay += row.amount

      const account = byAccount.get(row.account_id) ?? { accountId: row.account_id, toPay: 0, toReceive: 0 }
      if (income) account.toReceive += row.amount
      else account.toPay += row.amount
      byAccount.set(row.account_id, account)

      if (before) overdueBefore.push(occurrence)
      else days.set(occurrence.date, [...(days.get(occurrence.date) ?? []), occurrence])
    }
  }

  const paid = new Map<string, BillPayment[]>()
  let paidOut = 0
  let paidIn = 0
  for (const payment of payments) {
    if (payment.due_date < monthStart || payment.due_date > monthEnd) continue
    paid.set(payment.due_date, [...(paid.get(payment.due_date) ?? []), payment])
    if (payment.type === 'income') paidIn += payment.amount
    else paidOut += payment.amount
  }

  return {
    kind,
    monthStart,
    monthEnd,
    toPay,
    toReceive,
    overdueBefore,
    days,
    paid,
    paidOut,
    paidIn,
    accounts: [...byAccount.values()].sort((a, b) => b.toPay - a.toPay || b.toReceive - a.toReceive),
  }
}

export interface BillGroups {
  dueNow: UpcomingBill[]
  comingUp: UpcomingBill[]
  inactive: UpcomingBill[]
}

/** The Recurring page's three lists: what waits on the person, what comes next, and what is set aside. */
export function groupBills(rows: RecurringRow[], today: string): BillGroups {
  const groups: BillGroups = { dueNow: [], comingUp: [], inactive: [] }
  for (const row of rows) {
    const status = billStatus(row, today)
    const bill = { row, status }
    if (needsAction(status)) groups.dueNow.push(bill)
    else if (status.state === 'soon' || status.state === 'later') groups.comingUp.push(bill)
    else groups.inactive.push(bill)
  }
  const byDate = (a: UpcomingBill, b: UpcomingBill) => a.row.next_date.localeCompare(b.row.next_date)
  groups.dueNow.sort(byDate)
  groups.comingUp.sort(byDate)
  // Paused before paid off, each by name.
  groups.inactive.sort((a, b) =>
    Number(a.status.state === 'done') - Number(b.status.state === 'done') ||
    (a.row.description ?? '').localeCompare(b.row.description ?? ''))
  return groups
}
