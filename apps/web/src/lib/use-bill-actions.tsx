'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { PayBillDialog, type PayFormOutput } from '@/components/forms/pay-bill-dialog'
import { ErrorNotice } from '@/components/ui/error-notice'
import { SuccessNotice } from '@/components/ui/success-notice'
import type { AccountOptionRow } from '@/lib/api/accounts'
import { payBill, skipBill, updateRecurring, type RecurringRow } from '@/lib/api/recurring'
import { deleteTransaction } from '@/lib/api/transactions'
import { invalidateRecurringQueries } from '@/lib/query-invalidation'

/** Long enough to read the notice and reach Undo. */
const NOTICE_MS = 8000

interface Notice {
  message: string
  undo?: () => Promise<void>
}

/**
 * Paying, skipping and undoing a bill, shared by the dashboard's Bills card
 * and the Recurring page. Render `dialog` once and `notice` where the page
 * shows its notices.
 */
export function useBillActions(accounts: AccountOptionRow[]) {
  const queryClient = useQueryClient()
  const [paying, setPaying] = useState<{ bill: RecurringRow; title: string } | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  const accountName = (id: string) => accounts.find(a => a.id === id)?.name ?? 'the account'

  const payMutation = useMutation({
    mutationFn: async ({ bill, values }: { bill: RecurringRow; title: string; values: PayFormOutput }) =>
      payBill(bill.id, { dueDate: bill.next_date, ...values }),
    onSuccess: async ({ transactionId }, { bill, title, values }) => {
      setPaying(null)
      const where = accountName(values.accountId)
      setNotice({
        message: bill.type === 'income' ? `${title} received in ${where}` : `${title} paid from ${where}`,
        undo: () => deleteTransaction(transactionId),
      })
      await invalidateRecurringQueries(queryClient)
    },
  })

  const skipMutation = useMutation({
    mutationFn: async ({ bill }: { bill: RecurringRow; title: string }) => skipBill(bill.id, bill.next_date),
    onSuccess: async (_data, { bill, title }) => {
      setNotice({
        message: `Skipped ${title} due ${format(parseISO(bill.next_date), 'd MMM')}`,
        undo: () => updateRecurring(bill.id, { nextDate: bill.next_date }),
      })
      await invalidateRecurringQueries(queryClient)
    },
  })

  const undoMutation = useMutation({
    mutationFn: async (undo: () => Promise<void>) => undo(),
    onSuccess: async () => {
      setNotice({ message: 'Undone' })
      await invalidateRecurringQueries(queryClient)
    },
  })

  function startPay(bill: RecurringRow, title: string) {
    payMutation.reset()
    setPaying({ bill, title })
  }

  function skip(bill: RecurringRow, title: string) {
    skipMutation.reset()
    skipMutation.mutate({ bill, title })
  }

  const dialog = (
    <PayBillDialog
      open={paying !== null}
      onOpenChange={open => {
        if (!open) {
          setPaying(null)
          payMutation.reset()
        }
      }}
      bill={paying?.bill ?? null}
      title={paying?.title ?? ''}
      accounts={accounts}
      onSubmit={values => paying && payMutation.mutate({ ...paying, values })}
      isPending={payMutation.isPending}
      error={payMutation.error}
    />
  )

  const actionError = skipMutation.error ?? undoMutation.error
  // Null when there is nothing to say, so callers can leave out the gap too.
  const noticeElement = !actionError && !notice ? null : (
    <div className="space-y-2">
      {actionError && <ErrorNotice error={actionError} />}
      <SuccessNotice
        message={notice?.message ?? null}
        action={notice?.undo
          ? {
              label: 'Undo',
              onClick: () => {
                undoMutation.reset()
                undoMutation.mutate(notice.undo!)
              },
              disabled: undoMutation.isPending,
            }
          : undefined}
      />
    </div>
  )

  return {
    startPay,
    skip,
    isSkipping: (id: string) => skipMutation.isPending && skipMutation.variables?.bill.id === id,
    dialog,
    notice: noticeElement,
  }
}
