import { describe, expect, it } from 'vitest'
import {
  budgetHealth,
  mean,
  median,
  monthClock,
  niceAxis,
  occurrencesThrough,
  projectMonthEnd,
  rankBudgets,
  scheduleToMonthEnd,
  typicalDailySpend,
  type RecurringRuleLike,
} from './health-math'

const christmas = monthClock(new Date(2026, 11, 25, 14, 30))

function rule(overrides: Partial<RecurringRuleLike>): RecurringRuleLike {
  return {
    id: 'r1',
    account_id: 'a1',
    type: 'expense',
    amount: 100_000,
    frequency: 'monthly',
    next_date: '2026-12-28',
    is_active: true,
    total_installments: null,
    paid_installments: 0,
    ...overrides,
  }
}

describe('median and mean', () => {
  it('takes the middle value, or the average of the two middle ones', () => {
    expect(median([5, 1, 3])).toBe(3)
    expect(median([4, 1, 3, 2])).toBe(2.5)
    expect(median([0, 0, 0, 2_500_000])).toBe(0)
  })

  it('is 0 for no values', () => {
    expect(median([])).toBe(0)
    expect(mean([])).toBe(0)
  })

  it('averages', () => {
    expect(mean([10, 20, 60])).toBe(30)
  })
})

describe('monthClock', () => {
  it('describes 25 December 2026', () => {
    expect(christmas).toMatchObject({
      today: '2026-12-25',
      tomorrow: '2026-12-26',
      monthStart: '2026-12-01',
      monthEnd: '2026-12-31',
      month: '2026-12',
      day: 25,
      daysInMonth: 31,
      daysLeft: 6,
    })
    expect(christmas.pace).toBeCloseTo(25 / 31)
  })

  it('handles a leap February and the last day of a month', () => {
    const leap = monthClock(new Date(2028, 1, 29))
    expect(leap).toMatchObject({ daysInMonth: 29, daysLeft: 0, pace: 1, tomorrow: '2028-03-01' })
  })
})

describe('budgetHealth', () => {
  const clock = { pace: 0.5, daysLeft: 14 }

  it('is on pace while the share spent is at or below the share of the month', () => {
    const health = budgetHealth(500_000, 1_000_000, clock)
    expect(health.status).toBe('on-pace')
    expect(health.remaining).toBe(500_000)
    expect(health.perDay).toBeCloseTo(500_000 / 15)
    expect(health.projected).toBe(1_000_000)
  })

  it('is ahead of pace when spending runs faster than the month', () => {
    const health = budgetHealth(600_000, 1_000_000, clock)
    expect(health.status).toBe('ahead')
    expect(health.projected).toBe(1_200_000)
  })

  it('is over once spending passes the limit, not when it reaches it', () => {
    expect(budgetHealth(1_000_000, 1_000_000, { pace: 1, daysLeft: 0 }).status).toBe('on-pace')
    const over = budgetHealth(1_200_000, 1_000_000, clock)
    expect(over.status).toBe('over')
    expect(over.remaining).toBe(-200_000)
    expect(over.perDay).toBeNull()
  })

  it('treats a zero limit with spending as over', () => {
    expect(budgetHealth(1, 0, clock).status).toBe('over')
    expect(budgetHealth(0, 0, clock).status).toBe('on-pace')
  })
})

describe('rankBudgets', () => {
  it('puts the most at risk first', () => {
    const ranked = rankBudgets(
      [
        { id: 'calm', spent: 100, amount: 1000 },
        { id: 'ahead-a', spent: 600, amount: 1000 },
        { id: 'over', spent: 1100, amount: 1000 },
        { id: 'ahead-b', spent: 900, amount: 1000 },
        { id: 'calmer', spent: 0, amount: 1000 },
      ],
      { pace: 0.5, daysLeft: 15 },
    )
    expect(ranked.map(b => b.id)).toEqual(['over', 'ahead-b', 'ahead-a', 'calm', 'calmer'])
    expect(ranked[0].health.status).toBe('over')
  })
})

describe('occurrencesThrough', () => {
  it('lists every weekly date up to the end date', () => {
    const dates = occurrencesThrough(rule({ frequency: 'weekly', next_date: '2026-12-10' }), '2026-12-31')
    expect(dates.map(d => d.date)).toEqual(['2026-12-10', '2026-12-17', '2026-12-24', '2026-12-31'])
  })

  it('stops when an installment plan runs out and numbers the installments', () => {
    const dates = occurrencesThrough(
      rule({ frequency: 'weekly', next_date: '2026-12-10', total_installments: 6, paid_installments: 4 }),
      '2026-12-31',
    )
    expect(dates).toEqual([
      { date: '2026-12-10', installment: 5 },
      { date: '2026-12-17', installment: 6 },
    ])
  })

  it('posts nothing for paused or paid-off rules, or a next date past the end', () => {
    expect(occurrencesThrough(rule({ is_active: false }), '2026-12-31')).toEqual([])
    expect(occurrencesThrough(rule({ total_installments: 3, paid_installments: 3 }), '2026-12-31')).toEqual([])
    expect(occurrencesThrough(rule({ next_date: '2027-01-01' }), '2026-12-31')).toEqual([])
  })

  it('keeps month-end dates from drifting', () => {
    const dates = occurrencesThrough(rule({ next_date: '2026-10-31' }), '2026-12-31')
    expect(dates.map(d => d.date)).toEqual(['2026-10-31', '2026-11-30', '2026-12-31'])
  })
})

describe('scheduleToMonthEnd', () => {
  const rules = [
    rule({ id: 'salary', type: 'income', amount: 8_000_000, next_date: '2026-12-28' }),
    rule({ id: 'netflix', amount: 186_000, next_date: '2026-12-27' }),
    rule({ id: 'gym', amount: 50_000, frequency: 'weekly', next_date: '2026-12-18' }),
    rule({ id: 'today', amount: 20_000, next_date: '2026-12-25' }),
    rule({ id: 'january', amount: 300_000, next_date: '2027-01-05' }),
    rule({ id: 'other-account', account_id: 'a2', amount: 75_000, next_date: '2026-12-30' }),
    rule({ id: 'paused', is_active: false, next_date: '2026-12-29' }),
  ]

  it('splits what is still to post into upcoming and overdue', () => {
    const schedule = scheduleToMonthEnd(rules, christmas)
    expect(schedule.upcoming.map(i => [i.rule.id, i.occurrences.map(o => o.date)])).toEqual([
      ['netflix', ['2026-12-27']],
      ['salary', ['2026-12-28']],
      ['other-account', ['2026-12-30']],
    ])
    // The weekly gym rule is a week behind: 18 and 25 Dec are due, nothing after the 31st.
    expect(schedule.overdue.map(i => [i.rule.id, i.total])).toEqual([
      ['gym', 100_000],
      ['today', 20_000],
    ])
  })

  it('keeps to one account when asked', () => {
    const schedule = scheduleToMonthEnd(rules, christmas, 'a2')
    expect(schedule.upcoming.map(i => i.rule.id)).toEqual(['other-account'])
    expect(schedule.overdue).toEqual([])
  })
})

describe('typicalDailySpend', () => {
  const december = Array.from({ length: 31 }, (_, i) => ({
    date: `2026-12-${String(i + 1).padStart(2, '0')}`,
    // Rent on the 1st, 50k on even days, nothing on odd days, a big spend today.
    expense: i === 0 ? 3_000_000 : i === 24 ? 900_000 : i % 2 === 1 ? 50_000 : 0,
  }))

  it("averages this month's finished days, leaving today out", () => {
    const typical = typicalDailySpend(december, christmas)
    expect(typical.method).toBe('month')
    expect(typical.days).toBe(24)
    // Rent 3,000k plus 12 days of 50k over 24 days; today's 900k is not counted.
    expect(typical.amount).toBe(150_000)
  })

  it('is not zero for someone who spends only on some days', () => {
    const sparse = [
      { date: '2026-12-01', expense: 0 },
      { date: '2026-12-02', expense: 0 },
      { date: '2026-12-03', expense: 90_000 },
    ]
    expect(typicalDailySpend(sparse, monthClock(new Date(2026, 11, 4))).amount).toBe(30_000)
  })

  it('falls back to the picked period when it leaves this month out', () => {
    const november = Array.from({ length: 30 }, (_, i) => ({
      date: `2026-11-${String(i + 1).padStart(2, '0')}`,
      expense: i < 10 ? 90_000 : 0,
    }))
    expect(typicalDailySpend(november, christmas)).toEqual({ amount: 30_000, method: 'period', days: 30 })
  })

  it('ignores days that have not happened yet', () => {
    const firstOfMonth = monthClock(new Date(2026, 11, 1))
    expect(typicalDailySpend(december, firstOfMonth)).toEqual({ amount: 3_000_000, method: 'period', days: 1 })
  })

  it('is zero with no data', () => {
    expect(typicalDailySpend([], christmas)).toEqual({ amount: 0, method: 'period', days: 0 })
  })
})

describe('projectMonthEnd', () => {
  it('adds income, subtracts bills and everyday spending', () => {
    const schedule = scheduleToMonthEnd(
      [
        rule({ id: 'salary', type: 'income', amount: 8_000_000, next_date: '2026-12-28' }),
        rule({ id: 'netflix', amount: 186_000, next_date: '2026-12-27' }),
        rule({ id: 'late', amount: 14_000, next_date: '2026-12-20' }),
      ],
      christmas,
    )
    const projection = projectMonthEnd({ balanceNow: 10_000_000, schedule, typical: 120_000, daysLeft: 6 })
    expect(projection).toEqual({
      balanceNow: 10_000_000,
      income: 8_000_000,
      expense: 186_000,
      overdueIncome: 0,
      overdueExpense: 14_000,
      perDay: 120_000,
      everyday: 720_000,
      projected: 10_000_000 + 8_000_000 - 186_000 - 14_000 - 720_000,
      change: 8_000_000 - 186_000 - 14_000 - 720_000,
    })
  })

  it('works from a negative balance', () => {
    const projection = projectMonthEnd({
      balanceNow: -1_500_000,
      schedule: { upcoming: [], overdue: [] },
      typical: 0,
      daysLeft: 3,
    })
    expect(projection.projected).toBe(-1_500_000)
    expect(projection.change).toBe(0)
    expect(Object.is(projection.everyday, -0)).toBe(false)
  })

  it('reconciles to the rupiah: every printed line adds up to the projection', () => {
    // The review case: Rp 61.847.340 − Rp 900.000 − 6 × a Rp 625.986,83 day.
    const schedule = scheduleToMonthEnd(
      [
        rule({ id: 'rent', amount: 900_000, next_date: '2026-12-28' }),
        rule({ id: 'odd', amount: 54_990.5, frequency: 'weekly', next_date: '2026-12-26', account_id: 'a2' }),
        rule({ id: 'tip', type: 'income', amount: 0.4, next_date: '2026-12-27' }),
      ],
      christmas,
      'a1',
    )
    const projection = projectMonthEnd({
      balanceNow: 61_847_340.4,
      schedule,
      typical: 625_986.83,
      daysLeft: 6,
    })
    const lines = [
      projection.balanceNow,
      projection.income,
      projection.overdueIncome,
      -projection.expense,
      -projection.overdueExpense,
      -projection.everyday,
    ]
    for (const line of lines) expect(Number.isInteger(line)).toBe(true)
    expect(projection.perDay).toBe(625_987)
    expect(projection.everyday).toBe(625_987 * 6)
    expect(projection.everyday).toBe(3_755_922)
    expect(projection.projected).toBe(lines.reduce((a, b) => a + b, 0))
    expect(projection.projected).toBe(61_847_340 - 900_000 - 3_755_922)
    expect(projection.change).toBe(projection.projected - projection.balanceNow)
    // Each item the ledger lists is whole rupiah too, and the group total is their sum.
    const expenseItems = schedule.upcoming.filter(item => item.rule.type === 'expense')
    expect(expenseItems.reduce((sum, item) => sum + item.total, 0)).toBe(projection.expense)
  })

  it('rounds a multi-payment line once, not per payment', () => {
    const schedule = scheduleToMonthEnd(
      [rule({ amount: 54_990.5, frequency: 'weekly', next_date: '2026-12-26' })],
      monthClock(new Date(2026, 11, 1)),
    )
    // 26 Dec only (2 Jan is next month): 54.990,5 rounds to 54.991.
    expect(schedule.upcoming[0].total).toBe(54_991)
  })
})

describe('niceAxis', () => {
  it('spends only a sliver on a small dip below zero', () => {
    // The demo account: GoPay was −Rp 230.870 in January, net worth is Rp 61,8 jt now.
    expect(niceAxis(-230_870, 61_847_340)).toEqual({
      domain: [-250_000, 70_000_000],
      ticks: [0, 10_000_000, 20_000_000, 30_000_000, 40_000_000, 50_000_000, 60_000_000, 70_000_000],
    })
  })

  it('rounds a larger negative down to a clean value', () => {
    expect(niceAxis(-2_100_000, 21_695_000)).toEqual({
      domain: [-2_500_000, 25_000_000],
      ticks: [0, 5_000_000, 10_000_000, 15_000_000, 20_000_000, 25_000_000],
    })
  })

  it('starts at zero when every value is positive', () => {
    expect(niceAxis(1_000_000, 9_900_000)).toEqual({
      domain: [0, 10_000_000],
      ticks: [0, 2_000_000, 4_000_000, 6_000_000, 8_000_000, 10_000_000],
    })
  })

  it('ends at zero when every value is negative', () => {
    const axis = niceAxis(-2_100_000, -150_000)
    expect(axis.domain).toEqual([-2_500_000, 0])
    expect(axis.ticks.at(-1)).toBe(0)
  })

  it('never wastes more than one step at either end, and always shows zero', () => {
    for (const [lo, hi] of [[-312_000, 48_700_000], [0, 95_000], [-25_000, 1_230_000], [0, 61_847_340], [-9_800_000, 2_000_000]] as const) {
      const { domain, ticks } = niceAxis(lo, hi)
      const step = ticks[1] - ticks[0]
      expect(ticks.length).toBeLessThanOrEqual(8)
      expect(ticks).toContain(0)
      expect(domain[0]).toBeLessThanOrEqual(Math.min(0, lo))
      expect(Math.min(0, lo) - domain[0]).toBeLessThan(step)
      expect(domain[1]).toBeGreaterThanOrEqual(hi)
      expect(domain[1] - hi).toBeLessThan(step)
    }
  })

  it('copes with an all-zero chart', () => {
    expect(niceAxis(0, 0)).toEqual({ domain: [0, 1], ticks: [0, 1] })
  })
})
