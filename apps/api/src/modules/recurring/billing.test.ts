import { describe, expect, it } from 'vitest'
import { HttpError } from '../../lib/http-error.js'
import { planPayment, planPaymentReversal, planSkip, type BillRule } from './billing.js'

const netflix: BillRule = {
  id: '11111111-1111-4111-8111-111111111111',
  accountId: '22222222-2222-4222-8222-222222222222',
  categoryId: '33333333-3333-4333-8333-333333333333',
  type: 'expense',
  amount: '186000.00',
  description: 'Netflix',
  frequency: 'monthly',
  nextDate: '2027-01-05',
  isActive: true,
  totalInstallments: null,
  paidInstallments: 0,
}

const kredivo: BillRule = {
  ...netflix,
  description: 'Cicilan HP (Kredivo)',
  amount: '850000.00',
  nextDate: '2027-01-28',
  totalInstallments: 6,
  paidInstallments: 4,
}

function codeOf(run: () => unknown): string | undefined {
  try {
    run()
  } catch (error) {
    return error instanceof HttpError ? error.code : 'not an HttpError'
  }
  return undefined
}

describe('planPayment', () => {
  it('pays the current due date from the rule account, dated today, and moves to the next period', () => {
    const plan = planPayment(netflix, { dueDate: '2027-01-05' }, '2027-01-03')

    expect(plan.transaction).toEqual({
      accountId: netflix.accountId,
      categoryId: netflix.categoryId,
      type: 'expense',
      amount: '186000.00',
      description: 'Netflix',
      date: '2027-01-03',
      recurringId: netflix.id,
      recurringDueDate: '2027-01-05',
    })
    // Paying early still keeps the schedule: the next bill is 5 Feb, not 3 Feb.
    expect(plan.rule).toEqual({ nextDate: '2027-02-05', paidInstallments: 0, isActive: true })
  })

  it('takes the amount, account and date the person changed', () => {
    const plan = planPayment(
      netflix,
      { dueDate: '2027-01-05', amount: '199000.00', accountId: '44444444-4444-4444-8444-444444444444', date: '2027-01-02' },
      '2027-01-09',
    )

    expect(plan.transaction.amount).toBe('199000.00')
    expect(plan.transaction.accountId).toBe('44444444-4444-4444-8444-444444444444')
    expect(plan.transaction.date).toBe('2027-01-02')
  })

  it('pays an overdue bill for the period it belonged to', () => {
    const plan = planPayment(netflix, { dueDate: '2027-01-05' }, '2027-01-20')

    expect(plan.transaction.recurringDueDate).toBe('2027-01-05')
    expect(plan.rule.nextDate).toBe('2027-02-05')
  })

  it('refuses a due date the rule has already moved past, so a double tap cannot pay twice', () => {
    expect(codeOf(() => planPayment(netflix, { dueDate: '2026-12-05' }, '2027-01-03'))).toBe(
      'RECURRING_ALREADY_SETTLED',
    )
  })

  it('refuses a payment dated in the future', () => {
    expect(
      codeOf(() => planPayment(netflix, { dueDate: '2027-01-05', date: '2027-01-05' }, '2027-01-03')),
    ).toBe('PAYMENT_DATE_IN_FUTURE')
  })

  it('accepts tomorrow by the server clock, for people east of Jakarta after midnight', () => {
    const plan = planPayment(netflix, { dueDate: '2027-01-05', date: '2027-01-04' }, '2027-01-03')
    expect(plan.transaction.date).toBe('2027-01-04')
  })

  it('refuses a paused rule', () => {
    expect(codeOf(() => planPayment({ ...netflix, isActive: false }, { dueDate: '2027-01-05' }, '2027-01-05'))).toBe(
      'RECURRING_INACTIVE',
    )
  })

  it('counts installments and ends the plan on the last one', () => {
    const fifth = planPayment(kredivo, { dueDate: '2027-01-28' }, '2027-01-28')
    expect(fifth.transaction.description).toBe('Cicilan HP (Kredivo) (installment 5 of 6)')
    expect(fifth.rule).toEqual({ nextDate: '2027-02-28', paidInstallments: 5, isActive: true })

    const last = planPayment({ ...kredivo, paidInstallments: 5, nextDate: '2027-02-28' }, { dueDate: '2027-02-28' }, '2027-02-28')
    expect(last.transaction.description).toBe('Cicilan HP (Kredivo) (installment 6 of 6)')
    expect(last.rule).toEqual({ nextDate: '2027-03-28', paidInstallments: 6, isActive: false })
  })

  it('refuses a plan that is already paid off', () => {
    const paidOff = { ...kredivo, paidInstallments: 6, isActive: false }
    expect(codeOf(() => planPayment(paidOff, { dueDate: paidOff.nextDate }, '2027-01-28'))).toBe(
      'INSTALLMENTS_COMPLETE',
    )
  })

  it('names an installment without a description by its count alone', () => {
    const plan = planPayment({ ...kredivo, description: '  ' }, { dueDate: '2027-01-28' }, '2027-01-28')
    expect(plan.transaction.description).toBe('(installment 5 of 6)')
  })

  it('leaves a bill without a description unnamed', () => {
    const plan = planPayment({ ...netflix, description: null }, { dueDate: '2027-01-05' }, '2027-01-05')
    expect(plan.transaction.description).toBeNull()
  })
})

describe('planSkip', () => {
  it('moves to the next period without changing anything else', () => {
    expect(planSkip(netflix, '2027-01-05')).toEqual({ nextDate: '2027-02-05', paidInstallments: 0, isActive: true })
  })

  it('refuses an installment', () => {
    expect(codeOf(() => planSkip(kredivo, '2027-01-28'))).toBe('INSTALLMENTS_CANNOT_SKIP')
  })

  it('refuses a due date the rule has already moved past', () => {
    expect(codeOf(() => planSkip(netflix, '2026-12-05'))).toBe('RECURRING_ALREADY_SETTLED')
  })
})

describe('planPaymentReversal', () => {
  it('reopens the bill when its latest payment is deleted', () => {
    const afterPay = { ...netflix, nextDate: '2027-02-05' }
    expect(planPaymentReversal(afterPay, { recurringDueDate: '2027-01-05' })).toEqual({
      nextDate: '2027-01-05',
      paidInstallments: 0,
      isActive: true,
    })
  })

  it('restores a month-end due date exactly, even though the next one was clamped', () => {
    const afterPay = { ...netflix, nextDate: '2027-02-28' }
    expect(planPaymentReversal(afterPay, { recurringDueDate: '2027-01-31' })?.nextDate).toBe('2027-01-31')
  })

  it('leaves the rule alone for an older payment', () => {
    const later = { ...netflix, nextDate: '2027-03-05' }
    expect(planPaymentReversal(later, { recurringDueDate: '2027-01-05' })).toBeNull()
  })

  it('ignores transactions that did not pay a bill', () => {
    expect(planPaymentReversal(netflix, { recurringDueDate: null })).toBeNull()
  })

  it('takes one installment back and reopens a plan that the payment had ended', () => {
    const ended = { ...kredivo, paidInstallments: 6, isActive: false, nextDate: '2027-03-28' }
    expect(planPaymentReversal(ended, { recurringDueDate: '2027-02-28' })).toEqual({
      nextDate: '2027-02-28',
      paidInstallments: 5,
      isActive: true,
    })
  })

  it('keeps a plan the person paused paused', () => {
    const paused = { ...kredivo, paidInstallments: 5, isActive: false, nextDate: '2027-02-28' }
    expect(planPaymentReversal(paused, { recurringDueDate: '2027-01-28' })).toEqual({
      nextDate: '2027-01-28',
      paidInstallments: 4,
      isActive: false,
    })
  })
})
