import { describe, expect, it } from 'vitest'
import type { RecurringRow } from './api/recurring'
import {
  billStatus, billStatusLabel, billTitle, dueNowCount, payVerb, upcomingBills,
} from './bills'

const TODAY = '2027-01-05'

function bill(overrides: Partial<RecurringRow> = {}): RecurringRow {
  return {
    id: 'netflix',
    account_id: 'bca',
    category_id: null,
    type: 'expense',
    amount: 186000,
    description: 'Netflix',
    frequency: 'monthly',
    next_date: TODAY,
    is_active: true,
    total_installments: null,
    paid_installments: 0,
    last_payment: null,
    created_at: '2026-12-01T00:00:00.000Z',
    ...overrides,
  }
}

const label = (row: RecurringRow) => billStatusLabel(row, billStatus(row, TODAY))

describe('billStatus', () => {
  it('reads the due date against today', () => {
    expect(billStatus(bill({ next_date: '2027-01-02' }), TODAY)).toEqual({ state: 'overdue', days: -3 })
    expect(billStatus(bill(), TODAY)).toEqual({ state: 'today', days: 0 })
    expect(billStatus(bill({ next_date: '2027-01-12' }), TODAY)).toEqual({ state: 'soon', days: 7 })
    expect(billStatus(bill({ next_date: '2027-01-13' }), TODAY)).toEqual({ state: 'later', days: 8 })
  })

  it('puts paused and paid-off rules aside whatever their date', () => {
    expect(billStatus(bill({ is_active: false, next_date: '2026-12-01' }), TODAY).state).toBe('paused')
    expect(
      billStatus(bill({ total_installments: 6, paid_installments: 6, is_active: false }), TODAY).state,
    ).toBe('done')
  })
})

describe('billStatusLabel', () => {
  it('says how a bill stands', () => {
    expect(label(bill({ next_date: '2027-01-04' }))).toBe('Overdue by 1 day')
    expect(label(bill({ next_date: '2027-01-02' }))).toBe('Overdue by 3 days')
    expect(label(bill())).toBe('Due today')
    expect(label(bill({ next_date: '2027-01-06' }))).toBe('Due tomorrow')
    expect(label(bill({ next_date: '2027-01-09' }))).toBe('Due in 4 days')
    expect(label(bill({ next_date: '2027-02-05' }))).toBe('Due 5 Feb 2027')
  })

  it('speaks of expected income, not bills', () => {
    const salary = { type: 'income' as const, description: 'Gaji' }
    expect(label(bill({ ...salary, next_date: '2027-01-03' }))).toBe('2 days late')
    expect(label(bill(salary))).toBe('Expected today')
    expect(label(bill({ ...salary, next_date: '2027-01-06' }))).toBe('Expected tomorrow')
    expect(payVerb(bill(salary))).toBe('Receive')
    expect(payVerb(bill())).toBe('Pay')
  })
})

describe('upcomingBills and dueNowCount', () => {
  const rows = [
    bill({ id: 'later', next_date: '2027-02-01' }),
    bill({ id: 'soon', next_date: '2027-01-08' }),
    bill({ id: 'overdue', next_date: '2026-12-28' }),
    bill({ id: 'today' }),
    bill({ id: 'paused', next_date: '2026-12-20', is_active: false }),
  ]

  it('lists what needs paying now and this week, soonest first', () => {
    expect(upcomingBills(rows, TODAY).map(b => b.row.id)).toEqual(['overdue', 'today', 'soon'])
  })

  it('counts only bills that wait on the person', () => {
    expect(dueNowCount(rows, TODAY)).toBe(2)
  })
})

describe('billTitle', () => {
  it('falls back from the description to the category, then to a plain name', () => {
    expect(billTitle(bill())).toBe('Netflix')
    expect(billTitle(bill({ description: ' ' }), 'Langganan')).toBe('Langganan')
    expect(billTitle(bill({ description: null }))).toBe('Bill')
    expect(billTitle(bill({ description: null, type: 'income' }))).toBe('Expected income')
  })
})
