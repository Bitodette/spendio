import { apiFetch } from '@/lib/api/client'
import { fromMoney } from '@/lib/api/money'
import type { TxType } from '@/types/database'
import type {
  CreateRecurringInput, PayRecurringInput, RecurringPaymentDto, UpdateRecurringInput,
} from '@spendio/shared'

export type Frequency = 'weekly' | 'monthly' | 'yearly'

export interface RecurringRow {
  id: string
  account_id: string
  category_id: string | null
  type: TxType
  amount: number
  description: string | null
  frequency: Frequency
  next_date: string
  is_active: boolean
  /** Installment plans (paylater). Null for an open-ended rule. */
  total_installments: number | null
  paid_installments: number
  /** The latest payment recorded through Pay, if any. */
  last_payment: {
    transaction_id: string
    date: string
    amount: number
    due_date: string
  } | null
  created_at: string
}

/** True once every installment of a plan has been posted. */
export function isPaidOff(row: RecurringRow): boolean {
  return row.total_installments !== null && row.paid_installments >= row.total_installments
}

export type RecurringInput = CreateRecurringInput

interface RecurringDto {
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
  lastPayment: { transactionId: string; date: string; amount: string; dueDate: string } | null
  createdAt: string
}

function toRecurringRow(dto: RecurringDto): RecurringRow {
  return {
    id: dto.id,
    account_id: dto.accountId,
    category_id: dto.categoryId,
    type: dto.type,
    amount: fromMoney(dto.amount),
    description: dto.description,
    frequency: dto.frequency,
    next_date: dto.nextDate,
    is_active: dto.isActive,
    total_installments: dto.totalInstallments,
    paid_installments: dto.paidInstallments,
    last_payment: dto.lastPayment
      ? {
          transaction_id: dto.lastPayment.transactionId,
          date: dto.lastPayment.date,
          amount: fromMoney(dto.lastPayment.amount),
          due_date: dto.lastPayment.dueDate,
        }
      : null,
    created_at: dto.createdAt,
  }
}

export async function listRecurring(): Promise<RecurringRow[]> {
  const rows = await apiFetch<RecurringDto[]>('/api/v1/recurring')
  return rows.map(toRecurringRow)
}

export async function createRecurring(input: RecurringInput): Promise<void> {
  await apiFetch('/api/v1/recurring', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function updateRecurring(id: string, input: UpdateRecurringInput): Promise<void> {
  await apiFetch(`/api/v1/recurring/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export async function deleteRecurring(id: string): Promise<void> {
  await apiFetch(`/api/v1/recurring/${id}`, { method: 'DELETE' })
}

export async function setRecurringActive(id: string, isActive: boolean): Promise<void> {
  await apiFetch(`/api/v1/recurring/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  })
}

export type PayBillInput = PayRecurringInput

/** A recorded payment of a bill, placed by the due date it settled. */
export interface BillPayment {
  transaction_id: string
  recurring_id: string
  account_id: string
  type: TxType
  amount: number
  /** When it was paid. */
  date: string
  due_date: string
}

/** Payments whose due date falls between `from` and `to` (inclusive, at most 92 days). */
export async function listBillPayments(from: string, to: string): Promise<BillPayment[]> {
  const params = new URLSearchParams({ from, to })
  const rows = await apiFetch<RecurringPaymentDto[]>(`/api/v1/recurring/payments?${params}`)
  return rows.map(row => ({
    transaction_id: row.transactionId,
    recurring_id: row.recurringId,
    account_id: row.accountId,
    type: row.type as TxType,
    amount: fromMoney(row.amount),
    date: row.date,
    due_date: row.dueDate,
  }))
}

/**
 * Pays (or receives) the bill due on `input.dueDate`. The API records the
 * transaction, changes the balance and moves the rule to its next due date in
 * one database transaction, and refuses a due date that is already settled,
 * so a double tap cannot pay twice. Returns the new transaction's id for Undo.
 */
export async function payBill(id: string, input: PayBillInput): Promise<{ transactionId: string }> {
  const result = await apiFetch<{ transaction: { id: string } }>(`/api/v1/recurring/${id}/pay`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return { transactionId: result.transaction.id }
}

/** Moves past the bill due on `dueDate` without recording anything. */
export async function skipBill(id: string, dueDate: string): Promise<void> {
  await apiFetch(`/api/v1/recurring/${id}/skip`, {
    method: 'POST',
    body: JSON.stringify({ dueDate }),
  })
}
