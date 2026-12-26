'use client'

import {
  Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  TransactionDetailActions, TransactionDetailFacts, transactionLongDate, useDeleteConfirm,
} from '@/components/transactions/TransactionDetailBody'
import type { Transaction } from '@/lib/api/transactions'

interface Props {
  transaction: Transaction | null
  onClose: () => void
  onEdit: (tx: Transaction) => void
  onDelete: (tx: Transaction) => void
  deleteError?: unknown
  isDeleting?: boolean
}

/** Phones: a transaction's details in a dialog. Desktop shows the same body in a side panel. */
export function TransactionDetailDialog({
  transaction,
  onClose,
  onEdit,
  onDelete,
  deleteError,
  isDeleting,
}: Props) {
  const confirm = useDeleteConfirm(transaction)
  const closeDialog = () => {
    confirm.cancel()
    onClose()
  }

  return (
    <Dialog open={Boolean(transaction)} onOpenChange={open => { if (!open) closeDialog() }}>
      <DialogContent className="sm:max-w-md">
        {transaction && (
          <>
            <DialogHeader>
              <DialogTitle>Transaction details</DialogTitle>
              <DialogDescription>{transactionLongDate(transaction)}</DialogDescription>
            </DialogHeader>

            <DialogBody className="space-y-4">
              <TransactionDetailFacts
                transaction={transaction}
                confirmingDelete={confirm.confirming}
                deleteError={deleteError}
              />
            </DialogBody>

            <DialogFooter>
              <TransactionDetailActions
                transaction={transaction}
                confirmingDelete={confirm.confirming}
                onStartDelete={confirm.start}
                onCancelDelete={confirm.cancel}
                onDelete={onDelete}
                onEdit={onEdit}
                isDeleting={isDeleting}
              />
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
