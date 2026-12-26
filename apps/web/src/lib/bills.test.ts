import { describe, expect, it } from 'vitest'
import type { BillPayment, RecurringRow } from './api/recurring'
import {
  billStatus, billStatusLabel, billTitle, dueNowCount, groupBills, monthOutlook, nextDue,
  occurrencesUntil, payVerb, upcomingBills,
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

describe('nextDue', () => {
  it('steps from the previous due date, as the API does', () => {
    expect(nextDue('2027-01-31', 'monthly')).toBe('2027-02-28')
    expect(nextDue('2027-02-28', 'monthly')).toBe('2027-03-28')
    expect(nextDue('2027-01-05', 'weekly')).toBe('2027-01-12')
    expect(nextDue('2028-02-29', 'yearly')).toBe('2029-02-28')
  })
})

describe('occurrencesUntil', () => {
  it('lists every unpaid date up to the end, overdue ones included', () => {
    const futsal = bill({ frequency: 'weekly', next_date: '2027-01-01' })
    expect(occurrencesUntil(futsal, '2027-01-31', TODAY).map(o => o.date))
      .toEqual(['2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29'])
  })

  it('stops at the installments left and skips rules set aside', () => {
    const plan = bill({ frequency: 'weekly', next_date: '2027-01-06', total_installments: 6, paid_installments: 4 })
    expect(occurrencesUntil(plan, '2027-01-31', TODAY)).toHaveLength(2)
    expect(occurrencesUntil(bill({ is_active: false }), '2027-01-31', TODAY)).toEqual([])
  })
})

describe('monthOutlook', () => {
  const rows = [
    bill({ id: 'netflix', amount: 186000, next_date: '2026-12-20' }),
    bill({ id: 'pln', amount: 450000, next_date: '2027-01-05' }),
    bill({ id: 'kredivo', account_id: 'gopay', amount: 850000, next_date: '2027-01-11', total_installments: 6, paid_installments: 2 }),
    bill({ id: 'salary', type: 'income', amount: 8500000, next_date: '2027-01-25' }),
    bill({ id: 'spotify', amount: 54990, next_date: '2027-02-02' }),
    bill({ id: 'gym', amount: 350000, next_date: '2027-01-07', is_active: false }),
  ]
  const outlook = monthOutlook(rows, TODAY)

  it('adds up what is left to pay and receive by the month end', () => {
    // Netflix twice (20 Dec overdue, 20 Jan), PLN, Kredivo; Spotify falls in February.
    expect(outlook.monthEnd).toBe('2027-01-31')
    expect(outlook.toPay).toBe(186000 * 2 + 450000 + 850000)
    expect(outlook.toReceive).toBe(8500000)
  })

  it('keeps last month’s unpaid bills apart from this month’s days', () => {
    expect(outlook.overdueBefore.map(o => [o.row.id, o.date])).toEqual([['netflix', '2026-12-20']])
    expect([...outlook.days.keys()].sort()).toEqual(['2027-01-05', '2027-01-11', '2027-01-20', '2027-01-25'])
  })

  it('totals each account, the biggest payer first', () => {
    // GoPay's 850.000 is more than BCA's 822.000.
    expect(outlook.accounts).toEqual([
      { accountId: 'gopay', toPay: 850000, toReceive: 0 },
      { accountId: 'bca', toPay: 186000 * 2 + 450000, toReceive: 8500000 },
    ])
  })
})

describe('monthOutlook for other months', () => {
  const rows = [
    bill({ id: 'netflix', amount: 186000, next_date: '2026-12-20' }),
    bill({ id: 'kredivo', account_id: 'gopay', amount: 850000, next_date: '2027-01-11', total_installments: 6, paid_installments: 4 }),
  ]
  const payment = (dueDate: string, date: string): BillPayment => ({
    transaction_id: `tx-${dueDate}`, recurring_id: 'netflix', account_id: 'bca', type: 'expense', amount: 186000, date, due_date: dueDate,
  })

  it('reads a future month as its own due dates, earlier ones assumed paid', () => {
    const feb = monthOutlook(rows, TODAY, '2027-02-01')
    expect(feb.kind).toBe('future')
    expect(feb.overdueBefore).toEqual([])
    expect([...feb.days.keys()].sort()).toEqual(['2027-02-11', '2027-02-20'])
    expect(feb.toPay).toBe(186000 + 850000)
    // Kredivo has two payments left (January and February), so March has none of it.
    expect([...monthOutlook(rows, TODAY, '2027-03-15').days.keys()]).toEqual(['2027-03-20'])
  })

  it('shows a past month’s payments, and the bills it left open', () => {
    const nov = monthOutlook(rows, TODAY, '2026-11-01', [payment('2026-11-20', '2026-11-22'), payment('2026-12-20', '2026-12-01')])
    expect(nov.kind).toBe('past')
    expect([...nov.paid.keys()]).toEqual(['2026-11-20'])
    expect(nov.paidOut).toBe(186000)
    expect(nov.days.size).toBe(0)

    const dec = monthOutlook(rows, '2027-01-05', '2026-12-01')
    expect(dec.kind).toBe('past')
    expect([...dec.days.keys()]).toEqual(['2026-12-20'])
  })
})

describe('groupBills', () => {
  it('splits rules into due now, coming up and set aside', () => {
    const groups = groupBills([
      bill({ id: 'later', next_date: '2027-03-01' }),
      bill({ id: 'today' }),
      bill({ id: 'done', description: 'Akulaku', total_installments: 3, paid_installments: 3, is_active: false }),
      bill({ id: 'paused', description: 'Gym', is_active: false }),
      bill({ id: 'overdue', next_date: '2027-01-01' }),
      bill({ id: 'soon', next_date: '2027-01-07' }),
    ], TODAY)
    expect(groups.dueNow.map(b => b.row.id)).toEqual(['overdue', 'today'])
    expect(groups.comingUp.map(b => b.row.id)).toEqual(['soon', 'later'])
    expect(groups.inactive.map(b => b.row.id)).toEqual(['paused', 'done'])
  })
})
