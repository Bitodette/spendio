import { format, isToday, isYesterday, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import type { Transaction } from '@/lib/api/transactions'

export function dayLabel(date: string): string {
  const parsed = parseISO(date)
  if (isToday(parsed)) return 'Today'
  if (isYesterday(parsed)) return 'Yesterday'
  return format(parsed, 'EEEE, d MMM yyyy', { locale: idLocale })
}

/** Consecutive transactions grouped by their day, in the order given. */
export function groupByDay(transactions: Transaction[]): Array<[string, Transaction[]]> {
  const groups = new Map<string, Transaction[]>()
  for (const transaction of transactions) {
    const day = groups.get(transaction.date)
    if (day) day.push(transaction)
    else groups.set(transaction.date, [transaction])
  }
  return Array.from(groups.entries())
}

/** Income minus spending. */
export function netOf(transactions: Transaction[]): number {
  return transactions.reduce(
    (sum, tx) => sum + (tx.type === 'income' ? tx.amount : -tx.amount),
    0,
  )
}

export function transactionTitle(tx: Transaction): string {
  return tx.description || tx.category?.name || 'Transaction'
}
