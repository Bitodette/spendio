/**
 * Pure maths behind the Insights "health" cards: budget pace, typical daily
 * spending and the month-end projection. No React, no API, no path aliases at
 * runtime, so the unit tests run without a bundler config.
 */
import {
  addMonths,
  addWeeks,
  addYears,
  endOfMonth,
  format,
  getDaysInMonth,
  parseISO,
  startOfMonth,
} from 'date-fns'

const iso = (date: Date) => format(date, 'yyyy-MM-dd')

/* ------------------------------------------------------------------------- */
/* Statistics                                                                 */
/* ------------------------------------------------------------------------- */

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/* ------------------------------------------------------------------------- */
/* The current month                                                          */
/* ------------------------------------------------------------------------- */

export interface MonthClock {
  /** yyyy-MM-dd */
  today: string
  tomorrow: string
  monthStart: string
  monthEnd: string
  /** yyyy-MM */
  month: string
  /** Day of the month, 1-based. */
  day: number
  daysInMonth: number
  /** Days after today until the month ends (0 on the last day). */
  daysLeft: number
  /** Share of the month gone, counting today: day / daysInMonth. */
  pace: number
}

export function monthClock(now: Date): MonthClock {
  const day = now.getDate()
  const daysInMonth = getDaysInMonth(now)
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), day + 1)
  return {
    today: iso(now),
    tomorrow: iso(tomorrow),
    monthStart: iso(startOfMonth(now)),
    monthEnd: iso(endOfMonth(now)),
    month: format(now, 'yyyy-MM'),
    day,
    daysInMonth,
    daysLeft: daysInMonth - day,
    pace: day / daysInMonth,
  }
}

/* ------------------------------------------------------------------------- */
/* Budgets                                                                    */
/* ------------------------------------------------------------------------- */

export type BudgetStatus = 'over' | 'ahead' | 'on-pace'

export interface BudgetHealth {
  status: BudgetStatus
  /** spent / limit; 1 = the whole budget. */
  ratio: number
  /** limit − spent; negative once over. */
  remaining: number
  /** What the month ends at if spending keeps this rate: spent / pace. */
  projected: number
  /** What can still go out per day, today included, to land on the limit. Null once over. */
  perDay: number | null
}

/**
 * "Over" once spending passes the limit; "Ahead of pace" when a larger share
 * of the budget is gone than of the month; otherwise "On pace".
 */
export function budgetHealth(spent: number, limit: number, clock: Pick<MonthClock, 'pace' | 'daysLeft'>): BudgetHealth {
  const ratio = limit > 0 ? spent / limit : spent > 0 ? Infinity : 0
  const remaining = limit - spent
  const status: BudgetStatus = spent > limit ? 'over' : ratio > clock.pace ? 'ahead' : 'on-pace'
  return {
    status,
    ratio,
    remaining,
    projected: clock.pace > 0 ? spent / clock.pace : spent,
    perDay: status === 'over' ? null : remaining / (clock.daysLeft + 1),
  }
}

const STATUS_RANK: Record<BudgetStatus, number> = { over: 0, ahead: 1, 'on-pace': 2 }

/** Most at risk first: over, then ahead of pace, then on pace; within each, the larger share spent first. */
export function rankBudgets<T extends { spent: number; amount: number }>(
  budgets: readonly T[],
  clock: Pick<MonthClock, 'pace' | 'daysLeft'>,
): Array<T & { health: BudgetHealth }> {
  return budgets
    .map(budget => ({ ...budget, health: budgetHealth(budget.spent, budget.amount, clock) }))
    .sort((a, b) =>
      STATUS_RANK[a.health.status] - STATUS_RANK[b.health.status] || b.health.ratio - a.health.ratio)
}

/* ------------------------------------------------------------------------- */
/* Recurring                                                                  */
/* ------------------------------------------------------------------------- */

/** The fields of a recurring rule the projection needs (a subset of RecurringRow). */
export interface RecurringRuleLike {
  id: string
  account_id: string
  type: 'income' | 'expense'
  amount: number
  frequency: 'weekly' | 'monthly' | 'yearly'
  next_date: string
  is_active: boolean
  total_installments: number | null
  paid_installments: number
}

export interface Occurrence {
  date: string
  /** 1-based installment number for a plan, null for an open-ended rule. */
  installment: number | null
}

const MAX_OCCURRENCES = 120

/**
 * Every date a rule will post from its next date up to `through` (inclusive),
 * stopping when an installment plan runs out. Paused and paid-off rules post nothing.
 */
export function occurrencesThrough(rule: RecurringRuleLike, through: string): Occurrence[] {
  if (!rule.is_active) return []
  const left = rule.total_installments === null
    ? Infinity
    : rule.total_installments - rule.paid_installments
  const start = parseISO(rule.next_date)
  const out: Occurrence[] = []
  for (let i = 0; i < MAX_OCCURRENCES && out.length < left; i++) {
    // Step from the start date each time so a 31st does not drift to the 28th.
    const date = iso(
      rule.frequency === 'weekly' ? addWeeks(start, i)
        : rule.frequency === 'monthly' ? addMonths(start, i)
          : addYears(start, i),
    )
    if (date > through) break
    out.push({
      date,
      installment: rule.total_installments === null ? null : rule.paid_installments + out.length + 1,
    })
  }
  return out
}

export interface ScheduledItem<R extends RecurringRuleLike = RecurringRuleLike> {
  rule: R
  occurrences: Occurrence[]
  /** amount × occurrences, in whole rupiah */
  total: number
  /** Dated today or earlier but not posted yet. */
  overdue: boolean
}

export interface MonthEndSchedule<R extends RecurringRuleLike = RecurringRuleLike> {
  /** Next date from tomorrow to the end of the month. */
  upcoming: Array<ScheduledItem<R>>
  /** Due today or earlier and not posted yet; they still land before the month ends. */
  overdue: Array<ScheduledItem<R>>
}

/**
 * What the active recurring rules will still post this month, split into
 * upcoming (tomorrow → month end) and overdue (due, not posted yet). A rule
 * can appear in both when a weekly rule has fallen behind.
 */
export function scheduleToMonthEnd<R extends RecurringRuleLike>(
  rules: readonly R[],
  clock: Pick<MonthClock, 'today' | 'monthEnd'>,
  accountId?: string,
): MonthEndSchedule<R> {
  const upcoming: Array<ScheduledItem<R>> = []
  const overdue: Array<ScheduledItem<R>> = []
  for (const rule of rules) {
    if (accountId && rule.account_id !== accountId) continue
    const all = occurrencesThrough(rule, clock.monthEnd)
    const past = all.filter(o => o.date <= clock.today)
    const ahead = all.filter(o => o.date > clock.today)
    // Whole rupiah per line, so the lines the ledger prints add up to its totals.
    if (past.length > 0) overdue.push({ rule, occurrences: past, total: Math.round(rule.amount * past.length), overdue: true })
    if (ahead.length > 0) upcoming.push({ rule, occurrences: ahead, total: Math.round(rule.amount * ahead.length), overdue: false })
  }
  const byDate = (a: ScheduledItem<R>, b: ScheduledItem<R>) =>
    a.occurrences[0].date.localeCompare(b.occurrences[0].date) || b.total - a.total
  return { upcoming: upcoming.sort(byDate), overdue: overdue.sort(byDate) }
}

/* ------------------------------------------------------------------------- */
/* Typical day and projection                                                 */
/* ------------------------------------------------------------------------- */

export interface TypicalDay {
  amount: number
  /** month: this month's finished days; period: the picked period, which leaves this month out. */
  method: 'month' | 'period'
  /** How many days the figure is drawn from. */
  days: number
}

/**
 * The daily average to project with. When `daily` reaches into this month,
 * this month's spending so far divided by its finished days (today is still
 * running). Otherwise the average of every day in `daily` up to today.
 *
 * An average, not a median: the projection estimates a total, and people who
 * do not spend every day would get a median of zero and a projection that
 * assumes they stop spending.
 */
export function typicalDailySpend(
  daily: ReadonlyArray<{ date: string; expense: number }>,
  clock: Pick<MonthClock, 'today' | 'monthStart'>,
): TypicalDay {
  const thisMonth = daily.filter(d => d.date >= clock.monthStart && d.date < clock.today)
  if (thisMonth.length > 0) {
    return { amount: mean(thisMonth.map(d => d.expense)), method: 'month', days: thisMonth.length }
  }
  const past = daily.filter(d => d.date <= clock.today)
  return { amount: mean(past.map(d => d.expense)), method: 'period', days: past.length }
}

/**
 * Every figure is whole rupiah and the projection is the sum of exactly those
 * figures, so each line the ledger prints reconciles with its total.
 */
export interface Projection {
  balanceNow: number
  income: number
  expense: number
  overdueIncome: number
  overdueExpense: number
  /** The typical day, rounded to whole rupiah before it is multiplied. */
  perDay: number
  /** perDay × daysLeft */
  everyday: number
  projected: number
  /** projected − balanceNow */
  change: number
}

export function projectMonthEnd({
  balanceNow,
  schedule,
  typical,
  daysLeft,
}: {
  balanceNow: number
  schedule: MonthEndSchedule
  typical: number
  daysLeft: number
}): Projection {
  const sum = (items: ScheduledItem[], type: 'income' | 'expense') =>
    items.filter(item => item.rule.type === type).reduce((total, item) => total + Math.round(item.total), 0)
  const now = Math.round(balanceNow)
  const income = sum(schedule.upcoming, 'income')
  const expense = sum(schedule.upcoming, 'expense')
  const overdueIncome = sum(schedule.overdue, 'income')
  const overdueExpense = sum(schedule.overdue, 'expense')
  // `|| 0` keeps −0 out, which Intl prints as "-Rp 0".
  const perDay = Math.round(typical) || 0
  const everyday = perDay * daysLeft
  const projected = now + income + overdueIncome - expense - overdueExpense - everyday
  return {
    balanceNow: now,
    income,
    expense,
    overdueIncome,
    overdueExpense,
    perDay,
    everyday,
    projected,
    change: projected - now,
  }
}

/* ------------------------------------------------------------------------- */
/* Chart axis                                                                 */
/* ------------------------------------------------------------------------- */

const NICE_STEPS = [1, 2, 2.5, 5]

/** The smallest clean number (1, 2, 2.5 or 5 × 10ⁿ) at or above a positive value. */
function niceCeil(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(value))
  for (const factor of [...NICE_STEPS, 10]) {
    if (factor * magnitude >= value) return factor * magnitude
  }
  return 10 * magnitude
}

/**
 * A y-axis that hugs the data. Ticks are the finest clean step (1, 2, 2.5 or
 * 5 × 10ⁿ) that fits in `maxTicks`, always including 0. The top is the first
 * tick at or above max(0, highest). The bottom is min(0, lowest) rounded down
 * to a clean value, and never more than one step, so a small dip below zero
 * (a paylater account, an overdrawn month) costs a sliver, not a whole step.
 */
export function niceAxis(lowest: number, highest: number, maxTicks = 8): { domain: [number, number]; ticks: number[] } {
  const min = Math.min(0, lowest)
  const max = Math.max(0, highest)
  const span = max - min
  if (!Number.isFinite(span) || span <= 0) return { domain: [0, 1], ticks: [0, 1] }

  const base = 10 ** Math.floor(Math.log10(span / maxTicks))
  for (const magnitude of [base, base * 10, base * 100]) {
    for (const factor of NICE_STEPS) {
      const step = factor * magnitude
      const top = clean(Math.ceil(max / step) * step)
      const bottom = min < 0 ? clean(Math.max(Math.floor(min / step) * step, -niceCeil(-min))) : 0
      const first = clean(Math.ceil(bottom / step) * step)
      const count = Math.round((top - first) / step) + 1
      if (count > maxTicks) continue
      const ticks = Array.from({ length: count }, (_, i) => clean(first + i * step))
      return { domain: [bottom, top], ticks }
    }
  }
  return { domain: [min, max], ticks: [min, 0, max].filter((v, i, all) => all.indexOf(v) === i) }
}

/** Strip floating-point dust (2.5 × 0.1 = 0.25000000000000006) and −0. */
function clean(value: number): number {
  return Number(value.toPrecision(12)) || 0
}
