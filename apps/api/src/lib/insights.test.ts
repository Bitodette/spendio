import { describe, expect, it } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'
import { transactionFiltersSchema } from '@spendio/shared'
import { transactions } from '../db/schema.js'
import {
  addDays,
  balanceHistory,
  compareMoneyDesc,
  datesBetween,
  daysInclusive,
  descriptionKey,
  fillDaily,
  fillMonthly,
  isTransfer,
  lastDayOfMonth,
  monthsEndingWith,
  previousRange,
  comparisonRange,
  rankDescriptions,
  toMoney,
  transferCondition,
  type DescriptionGroupRow,
} from './insights.js'

describe('comparisonRange', () => {
  it('compares the days so far of a running month with the same days of the month before', () => {
    expect(comparisonRange('2026-12-01', '2026-12-31', '2026-12-25')).toEqual({
      previousFrom: '2026-11-01',
      previousTo: '2026-11-25',
      days: 31,
      comparedDays: 25,
      partial: true,
    })
  })

  it('never runs past the end of a shorter previous month', () => {
    expect(comparisonRange('2026-03-01', '2026-03-31', '2026-03-30').previousTo).toBe('2026-02-28')
  })

  it('compares whole periods once they are over, or on their last day', () => {
    expect(comparisonRange('2026-11-01', '2026-11-30', '2026-12-25')).toMatchObject({
      previousFrom: '2026-10-01', previousTo: '2026-10-31', comparedDays: 30, partial: false,
    })
    expect(comparisonRange('2026-12-01', '2026-12-31', '2026-12-31').partial).toBe(false)
  })

  it('cuts a running year to the same days of last year', () => {
    expect(comparisonRange('2026-01-01', '2026-12-31', '2026-12-25')).toMatchObject({
      previousFrom: '2025-01-01', previousTo: '2025-12-25', comparedDays: 359, partial: true,
    })
  })
})

describe('previousRange', () => {
  it('compares a whole calendar month with the month before it', () => {
    expect(previousRange('2026-12-01', '2026-12-31')).toEqual({
      previousFrom: '2026-11-01',
      previousTo: '2026-11-30',
      days: 31,
    })
    expect(previousRange('2026-03-01', '2026-03-31')).toEqual({
      previousFrom: '2026-02-01',
      previousTo: '2026-02-28',
      days: 31,
    })
  })

  it('compares several whole months with the same number of months before', () => {
    expect(previousRange('2026-10-01', '2026-12-31')).toEqual({
      previousFrom: '2026-07-01',
      previousTo: '2026-09-30',
      days: 92,
    })
    expect(previousRange('2026-01-01', '2026-06-30').previousFrom).toBe('2025-07-01')
  })

  it('uses the same number of days for a window that is not whole months', () => {
    expect(previousRange('2026-12-10', '2026-12-31')).toEqual({
      previousFrom: '2026-11-18',
      previousTo: '2026-12-09',
      days: 22,
    })
  })

  it('crosses a year boundary', () => {
    expect(previousRange('2026-01-01', '2026-01-31')).toEqual({
      previousFrom: '2025-12-01',
      previousTo: '2025-12-31',
      days: 31,
    })
    expect(previousRange('2026-01-01', '2026-12-31')).toEqual({
      previousFrom: '2025-01-01',
      previousTo: '2025-12-31',
      days: 365,
    })
  })

  it('counts leap days', () => {
    expect(previousRange('2024-03-01', '2024-03-31')).toEqual({
      previousFrom: '2024-02-01',
      previousTo: '2024-02-29',
      days: 31,
    })
    expect(previousRange('2024-01-01', '2024-12-31').days).toBe(366)
    expect(previousRange('2024-01-01', '2024-12-31').previousFrom).toBe('2023-01-01')
    expect(previousRange('2024-03-05', '2024-03-05').previousFrom).toBe('2024-03-04')
  })

  it('handles a single day', () => {
    expect(previousRange('2024-03-01', '2024-03-01')).toEqual({
      previousFrom: '2024-02-29',
      previousTo: '2024-02-29',
      days: 1,
    })
    expect(previousRange('2026-01-01', '2026-01-01')).toEqual({
      previousFrom: '2025-12-31',
      previousTo: '2025-12-31',
      days: 1,
    })
  })
})

describe('calendar helpers', () => {
  it('adds days and counts inclusive spans', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29')
    expect(daysInclusive('2026-03-28', '2026-03-30')).toBe(3)
  })

  it('lists every day across month and leap boundaries', () => {
    expect(datesBetween('2024-02-27', '2024-03-02')).toEqual([
      '2024-02-27',
      '2024-02-28',
      '2024-02-29',
      '2024-03-01',
      '2024-03-02',
    ])
    expect(datesBetween('2026-12-25', '2026-12-25')).toEqual(['2026-12-25'])
    expect(datesBetween('2026-01-01', '2026-12-31')).toHaveLength(365)
  })

  it('finds the last day of a month', () => {
    expect(lastDayOfMonth('2024-02')).toBe('2024-02-29')
    expect(lastDayOfMonth('2023-02')).toBe('2023-02-28')
    expect(lastDayOfMonth('2000-02')).toBe('2000-02-29')
    expect(lastDayOfMonth('2100-02')).toBe('2100-02-28')
    expect(lastDayOfMonth('2026-12')).toBe('2026-12-31')
  })

  it('lists the months ending with a month, oldest first', () => {
    expect(monthsEndingWith('2026-03', 12)).toEqual([
      '2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09',
      '2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03',
    ])
    expect(monthsEndingWith('2026-12', 6)).toEqual([
      '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12',
    ])
    expect(monthsEndingWith('2026-01', 1)).toEqual(['2026-01'])
  })
})

describe('money output', () => {
  it('canonicalises Postgres numeric text and empty sums', () => {
    expect(toMoney('0')).toBe('0.00')
    expect(toMoney(null)).toBe('0.00')
    expect(toMoney(undefined)).toBe('0.00')
    expect(toMoney('75000.00')).toBe('75000.00')
    expect(toMoney('12.5')).toBe('12.50')
    expect(toMoney('-0.30')).toBe('-0.30')
    expect(toMoney('99999999999999999.99')).toBe('99999999999999999.99')
  })

  it('orders money strings exactly', () => {
    expect(compareMoneyDesc('0.30', '0.29')).toBe(-1)
    expect(compareMoneyDesc('10.00', '9.99')).toBe(-1)
    expect(compareMoneyDesc('5.00', '5')).toBe(0)
  })
})

describe('transfer detection', () => {
  // The same templates transferBetweenAccounts writes.
  const out = { categoryId: null, description: 'Top up → GoPay' }
  const incoming = { categoryId: null, description: 'Top up ← BCA' }

  it('recognises both sides of an uncategorised transfer', () => {
    expect(isTransfer(out)).toBe(true)
    expect(isTransfer(incoming)).toBe(true)
    expect(isTransfer({ categoryId: null, description: 'Transfer → Jago' })).toBe(true)
  })

  it('keeps categorised, plain and blank rows', () => {
    expect(isTransfer({ categoryId: '00000000-0000-4000-8000-000000000001', description: 'Top up → GoPay' })).toBe(false)
    expect(isTransfer({ categoryId: null, description: 'Makan siang' })).toBe(false)
    expect(isTransfer({ categoryId: null, description: 'A->B' })).toBe(false)
    expect(isTransfer({ categoryId: null, description: null })).toBe(false)
  })

  it('builds a null-safe SQL predicate with the markers as parameters', () => {
    const query = new PgDialect().sqlToQuery(
      transferCondition(transactions.categoryId, transactions.description),
    )
    expect(query.sql).toContain('"transactions"."category_id" is null')
    expect(query.sql).toContain('coalesce(')
    expect(query.params).toEqual([' → ', ' ← '])
  })
})

describe('series zero-filling', () => {
  it('fills every day of a range, across a month boundary', () => {
    const daily = fillDaily('2026-11-29', '2026-12-02', [
      { date: '2026-11-30', income: '0', expense: '25000.00', count: 1 },
      { date: '2026-12-01', income: '8000000.00', expense: '0', count: 1 },
    ])
    expect(daily).toEqual([
      { date: '2026-11-29', income: '0.00', expense: '0.00', count: 0 },
      { date: '2026-11-30', income: '0.00', expense: '25000.00', count: 1 },
      { date: '2026-12-01', income: '8000000.00', expense: '0.00', count: 1 },
      { date: '2026-12-02', income: '0.00', expense: '0.00', count: 0 },
    ])
  })

  it('returns zeros when there is no data', () => {
    expect(fillDaily('2026-12-25', '2026-12-25', [])).toEqual([
      { date: '2026-12-25', income: '0.00', expense: '0.00', count: 0 },
    ])
    expect(fillMonthly(['2026-11', '2026-12'], [])).toEqual([
      { month: '2026-11', income: '0.00', expense: '0.00' },
      { month: '2026-12', income: '0.00', expense: '0.00' },
    ])
  })

  it('fills months across a year boundary', () => {
    const months = monthsEndingWith('2027-01', 3)
    expect(fillMonthly(months, [{ month: '2026-12', income: '10', expense: '2.5' }])).toEqual([
      { month: '2026-11', income: '0.00', expense: '0.00' },
      { month: '2026-12', income: '10.00', expense: '2.50' },
      { month: '2027-01', income: '0.00', expense: '0.00' },
    ])
  })
})

describe('description ranking', () => {
  const food = '00000000-0000-4000-8000-0000000000f0'
  const transport = '00000000-0000-4000-8000-0000000000f1'

  function row(partial: Partial<DescriptionGroupRow> & Pick<DescriptionGroupRow, 'description'>): DescriptionGroupRow {
    return { categoryId: null, count: 1, total: '10.00', lastSeen: '2026-12-01 00:00:00', ...partial }
  }

  it('groups trimmed, case-insensitive spellings and keeps the newest one', () => {
    const ranked = rankDescriptions([
      row({ description: 'kopi', count: 2, total: '30000.00', lastSeen: '2026-12-02 08:00:00', categoryId: food }),
      row({ description: '  Kopi ', count: 1, total: '15000.00', lastSeen: '2026-12-20 08:00:00', categoryId: food }),
      row({ description: 'KOPI', count: 1, total: '15000.00', lastSeen: '2026-12-10 08:00:00' }),
    ])
    expect(ranked).toEqual([
      { label: 'Kopi', count: 4, total: '60000.00', categoryId: food },
    ])
  })

  it('ranks by frequency, then total, then recency', () => {
    const ranked = rankDescriptions([
      row({ description: 'Parkir', count: 3, total: '6000.00' }),
      row({ description: 'Bensin', count: 3, total: '300000.00' }),
      row({ description: 'Ojek', count: 5, total: '50000.00', categoryId: transport }),
      row({ description: 'Pulsa', count: 3, total: '6000.00', lastSeen: '2026-12-05 00:00:00' }),
    ])
    expect(ranked.map(entry => entry.label)).toEqual(['Ojek', 'Bensin', 'Pulsa', 'Parkir'])
  })

  it('picks the most used category, the most recent one on a tie', () => {
    const [entry] = rankDescriptions([
      row({ description: 'Grab', count: 2, categoryId: food, lastSeen: '2026-12-01 00:00:00' }),
      row({ description: 'grab', count: 2, categoryId: transport, lastSeen: '2026-12-09 00:00:00' }),
      row({ description: 'GRAB', count: 1, categoryId: null, lastSeen: '2026-12-10 00:00:00' }),
    ])
    expect(entry).toMatchObject({ label: 'GRAB', count: 5, categoryId: transport })
  })

  it('skips blank descriptions, limits the list and handles empty data', () => {
    expect(descriptionKey('   ')).toBeNull()
    expect(descriptionKey(null)).toBeNull()
    expect(rankDescriptions([row({ description: '  ' }), row({ description: null })])).toEqual([])
    expect(rankDescriptions([])).toEqual([])

    const many = Array.from({ length: 12 }, (_, index) =>
      row({ description: `Item ${index}`, count: index + 1 }),
    )
    const ranked = rankDescriptions(many, 10)
    expect(ranked).toHaveLength(10)
    expect(ranked[0]).toMatchObject({ label: 'Item 11', count: 12 })
  })
})

describe('balanceHistory', () => {
  const months = monthsEndingWith('2026-12', 12)

  it('walks the stored balance back through each month end', () => {
    const points = balanceHistory({
      balance: '7925000.00',
      months,
      today: '2026-12-25',
      monthlyNet: [
        { month: '2026-11', net: '-100000.00' },
        { month: '2026-12', net: '7925000.00' },
      ],
    })
    expect(points[0]).toEqual({ month: '2026-01', balance: '100000.00' })
    expect(points.find(point => point.month === '2026-10')).toEqual({ month: '2026-10', balance: '100000.00' })
    expect(points.find(point => point.month === '2026-11')).toEqual({ month: '2026-11', balance: '0.00' })
    expect(points.at(-1)).toEqual({ month: '2026-12', balance: '7925000.00' })
  })

  it('uses the balance now for months that are not over, and counts future-dated rows', () => {
    const points = balanceHistory({
      balance: '500.00',
      months: monthsEndingWith('2027-02', 4),
      today: '2026-12-31',
      monthlyNet: [{ month: '2027-01', net: '-200.00' }, { month: '2026-12', net: '100.00' }],
    })
    expect(points).toEqual([
      // 2026-11 ends before today: 500 − (100 − 200).
      { month: '2026-11', balance: '600.00' },
      { month: '2026-12', balance: '500.00' },
      { month: '2027-01', balance: '500.00' },
      { month: '2027-02', balance: '500.00' },
    ])
  })

  it('reconstructs across a year boundary without float drift', () => {
    const points = balanceHistory({
      balance: '0.30',
      months: ['2025-12', '2026-01', '2026-02'],
      today: '2026-03-15',
      monthlyNet: [
        { month: '2026-01', net: '0.10' },
        { month: '2026-02', net: '0.20' },
        { month: '2026-03', net: '-0.10' },
      ],
    })
    expect(points).toEqual([
      { month: '2025-12', balance: '0.10' },
      { month: '2026-01', balance: '0.20' },
      { month: '2026-02', balance: '0.40' },
    ])
  })

  it('keeps a flat line for an account with no movement', () => {
    const points = balanceHistory({ balance: '1000000.00', months, today: '2026-12-25', monthlyNet: [] })
    expect(points.every(point => point.balance === '1000000.00')).toBe(true)
    expect(points).toHaveLength(12)
  })
})

describe('transaction filters', () => {
  it('parses withSubcategories from query strings without coercing "false"', () => {
    expect(transactionFiltersSchema.parse({ withSubcategories: 'true' }).withSubcategories).toBe(true)
    expect(transactionFiltersSchema.parse({ withSubcategories: 'false' }).withSubcategories).toBe(false)
    expect(transactionFiltersSchema.parse({}).withSubcategories).toBeUndefined()
    expect(transactionFiltersSchema.safeParse({ withSubcategories: 'yes' }).success).toBe(false)
  })

  it('accepts an inclusive custom window', () => {
    const parsed = transactionFiltersSchema.parse({ from: '2026-12-01', to: '2026-12-31' })
    expect(parsed).toMatchObject({ from: '2026-12-01', to: '2026-12-31', range: 'month' })
    expect(transactionFiltersSchema.safeParse({ from: '2026-02-30' }).success).toBe(false)
  })
})
