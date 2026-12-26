import { addDays, format, parseISO } from 'date-fns'
import type { Frequency, TxType } from '@spendio/shared'
import { nextFrequencyDate } from '../../lib/dates.js'
import { conflict, unprocessable } from '../../lib/http-error.js'

/**
 * Recurring rules are bills (or expected income). Nothing is recorded on its
 * own: the person pays a bill, early or late, and only then does a transaction
 * reach the account. These functions decide what a payment, a skip or an
 * undo changes; the routes apply the result inside one database transaction.
 */
export interface BillRule {
  id: string
  accountId: string
  categoryId: string | null
  type: TxType
  amount: string
  description: string | null
  frequency: Frequency
  nextDate: string
  isActive: boolean
  totalInstallments: number | null
  paidInstallments: number
}

export interface PaymentInput {
  dueDate: string
  amount?: string
  accountId?: string
  date?: string
}

export interface RuleChange {
  nextDate: string
  paidInstallments: number
  isActive: boolean
}

export interface PaymentPlan {
  transaction: {
    accountId: string
    categoryId: string | null
    type: TxType
    amount: string
    description: string | null
    date: string
    recurringId: string
    recurringDueDate: string
  }
  rule: RuleChange
}

function isInstallment(rule: BillRule): rule is BillRule & { totalInstallments: number } {
  return rule.totalInstallments !== null
}

function assertOpen(rule: BillRule, dueDate: string): void {
  if (isInstallment(rule) && rule.paidInstallments >= rule.totalInstallments) {
    throw conflict('INSTALLMENTS_COMPLETE', 'This installment plan is already paid off')
  }
  if (!rule.isActive) {
    throw conflict('RECURRING_INACTIVE', 'This recurring transaction is paused')
  }
  // The client names the due date it saw. If the rule has moved on, this bill
  // was already settled (a double tap, or another tab), so nothing is posted.
  if (dueDate !== rule.nextDate) {
    throw conflict(
      'RECURRING_ALREADY_SETTLED',
      'This bill was already paid or skipped. Refresh to see the next one.',
    )
  }
}

export function planPayment(rule: BillRule, input: PaymentInput, today: string): PaymentPlan {
  assertOpen(rule, input.dueDate)

  const date = input.date ?? today
  // `today` is the server's date (TZ, Asia/Jakarta in production). A person in
  // WITA or WIT is already on the next day for an hour or two after their
  // midnight, so one day ahead is allowed; the app itself offers no later date.
  if (date > format(addDays(parseISO(today), 1), 'yyyy-MM-dd')) {
    throw unprocessable('PAYMENT_DATE_IN_FUTURE', 'The payment date cannot be in the future')
  }

  const paidInstallments = isInstallment(rule) ? rule.paidInstallments + 1 : rule.paidInstallments
  const base = rule.description?.trim() || null
  const description = isInstallment(rule)
    ? [base, `(installment ${paidInstallments} of ${rule.totalInstallments})`].filter(Boolean).join(' ')
    : base

  return {
    transaction: {
      accountId: input.accountId ?? rule.accountId,
      categoryId: rule.categoryId,
      type: rule.type,
      amount: input.amount ?? rule.amount,
      description,
      date,
      recurringId: rule.id,
      recurringDueDate: rule.nextDate,
    },
    rule: {
      nextDate: nextFrequencyDate(rule.nextDate, rule.frequency),
      paidInstallments,
      // The last installment ends the plan.
      isActive: !(isInstallment(rule) && paidInstallments >= rule.totalInstallments),
    },
  }
}

export function planSkip(rule: BillRule, dueDate: string): RuleChange {
  assertOpen(rule, dueDate)
  if (isInstallment(rule)) {
    throw conflict(
      'INSTALLMENTS_CANNOT_SKIP',
      'An installment cannot be skipped. Pay it, or edit the plan.',
    )
  }
  return {
    nextDate: nextFrequencyDate(rule.nextDate, rule.frequency),
    paidInstallments: rule.paidInstallments,
    isActive: rule.isActive,
  }
}

/**
 * Deleting the latest payment of a bill reopens that bill: the rule goes back
 * to the due date the payment settled. Older payments leave the rule alone,
 * because later periods have been paid or skipped since.
 */
export function planPaymentReversal(
  rule: BillRule,
  payment: { recurringDueDate: string | null },
): RuleChange | null {
  if (!payment.recurringDueDate) return null
  if (nextFrequencyDate(payment.recurringDueDate, rule.frequency) !== rule.nextDate) return null

  if (!isInstallment(rule)) {
    return { nextDate: payment.recurringDueDate, paidInstallments: rule.paidInstallments, isActive: rule.isActive }
  }

  const wasPaidOff = rule.paidInstallments >= rule.totalInstallments
  return {
    nextDate: payment.recurringDueDate,
    paidInstallments: Math.max(0, rule.paidInstallments - 1),
    // A plan that ended with this payment is open again; a plan the person
    // paused stays paused.
    isActive: wasPaidOff ? true : rule.isActive,
  }
}
