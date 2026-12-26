'use client'

import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { ArrowDownLeft, ArrowUpRight, Edit, Trash2, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorNotice } from '@/components/ui/error-notice'
import { cn, formatCurrency } from '@/lib/utils'
import type { Transaction } from '@/lib/api/transactions'

/** "Kamis, 25 Desember 2026": the line under the details title. */
export function transactionLongDate(transaction: Transaction): string {
  return format(parseISO(transaction.date), 'EEEE, d MMMM yyyy', { locale: idLocale })
}

/** Delete asks once before it runs; the question belongs to one transaction only. */
export function useDeleteConfirm(transaction: Transaction | null) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  return {
    confirming: Boolean(transaction && confirmingId === transaction.id),
    start: () => setConfirmingId(transaction?.id ?? null),
    cancel: () => setConfirmingId(null),
  }
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium break-words text-foreground">{children}</dd>
    </div>
  )
}

/**
 * The amount, the facts and the delete question. Shared by the phone dialog and the desktop panel,
 * so it sits flat on whichever surface holds it: no box of its own.
 */
export function TransactionDetailFacts({
  transaction,
  confirmingDelete,
  deleteError,
}: {
  transaction: Transaction
  confirmingDelete: boolean
  deleteError?: unknown
}) {
  const income = transaction.type === 'income'
  return (
    <>
      <div>
        <p className={cn(
          'inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold',
          income ? 'text-income' : 'text-muted-foreground',
        )}>
          {income
            ? <ArrowDownLeft className="size-3.5" aria-hidden="true" />
            : <ArrowUpRight className="size-3.5" aria-hidden="true" />}
          {income ? 'Income' : 'Expense'}
        </p>
        <p className={cn(
          'mt-1 font-heading text-3xl font-extrabold tracking-tight tabular-nums',
          income ? 'text-income' : 'text-expense',
        )}>
          {income ? '+' : '\u2212'}{formatCurrency(transaction.amount)}
        </p>
        {transaction.description && (
          <p className="mt-1 text-[0.9375rem] break-words text-foreground">
            {transaction.description}
          </p>
        )}
      </div>

      <dl className="divide-y divide-border border-y border-border">
        <DetailRow label="Account">{transaction.account?.name || '\u2014'}</DetailRow>
        <DetailRow label="Category">{transaction.category?.name || 'Uncategorized'}</DetailRow>
        <DetailRow label="Recorded">
          <span className="font-normal text-muted-foreground">
            {format(new Date(transaction.created_at), 'd MMM yyyy, HH:mm', { locale: idLocale })}
          </span>
        </DetailRow>
      </dl>

      <ErrorNotice error={deleteError} className="text-xs" />

      {confirmingDelete && (
        <div className="flex items-start gap-2.5">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-foreground">Delete this transaction?</p>
            <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">This action can’t be undone.</p>
          </div>
        </div>
      )}
    </>
  )
}

/** Delete and Edit, or Cancel and the confirmed delete. The caller supplies the row they sit in. */
export function TransactionDetailActions({
  transaction,
  confirmingDelete,
  onStartDelete,
  onCancelDelete,
  onDelete,
  onEdit,
  isDeleting,
}: {
  transaction: Transaction
  confirmingDelete: boolean
  onStartDelete: () => void
  onCancelDelete: () => void
  onDelete: (tx: Transaction) => void
  onEdit: (tx: Transaction) => void
  isDeleting?: boolean
}) {
  if (confirmingDelete) {
    return (
      <>
        <Button
          variant="outline"
          className="flex-1"
          onClick={onCancelDelete}
          disabled={isDeleting}
        >
          Cancel
        </Button>
        <Button
          variant="destructive"
          className="flex-1"
          onClick={() => onDelete(transaction)}
          disabled={isDeleting}
        >
          {isDeleting ? 'Deleting...' : 'Delete transaction'}
        </Button>
      </>
    )
  }

  return (
    <>
      <Button
        variant="outline"
        className="flex-1 gap-2 text-destructive hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
        onClick={onStartDelete}
      >
        <Trash2 className="h-4 w-4" /> Delete
      </Button>
      <Button className="flex-1 gap-2" onClick={() => onEdit(transaction)}>
        <Edit className="h-4 w-4" /> Edit
      </Button>
    </>
  )
}
