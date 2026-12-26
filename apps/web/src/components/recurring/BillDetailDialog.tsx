'use client'

import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Pause, Pencil, Play, SkipForward, Trash2 } from 'lucide-react'
import { CategoryGlyph } from '@/components/category-glyph'
import { ink } from '@/components/insights/parts'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { ErrorNotice } from '@/components/ui/error-notice'
import { InlineConfirm } from '@/components/ui/inline-confirm'
import type { CategoryRow } from '@/lib/api/categories'
import { billStatusLabel, FREQUENCY_LABELS, needsAction, payVerb, type UpcomingBill } from '@/lib/bills'
import { cn, formatCurrency } from '@/lib/utils'

interface Props {
  bill: UpcomingBill | null
  title: string
  category?: CategoryRow
  accountName?: string
  onOpenChange: (open: boolean) => void
  onPay: () => void
  onSkip: () => void
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
  deleting: boolean
  toggling: boolean
  payDisabled: boolean
  /** A failed pause, resume or delete, shown here since the sheet covers the page. */
  error?: unknown
}

/**
 * Everything about one rule and everything you can do with it, opened by
 * tapping its row. A bottom sheet on phones, where the row has no room for
 * a menu; a dialog from 640px. Give it a `key` per rule so a half-made
 * delete confirmation never carries over to the next one.
 */
export function BillDetailDialog({
  bill, title, category, accountName, onOpenChange, onPay, onSkip, onToggle, onEdit, onDelete,
  deleting, toggling, payDisabled, error,
}: Props) {
  const [confirming, setConfirming] = useState(false)
  if (!bill) return null

  const { row, status } = bill
  const income = row.type === 'income'
  const urgent = needsAction(status)
  const setAside = status.state === 'paused' || status.state === 'done'
  const installment = row.total_installments !== null
  const due = format(parseISO(row.next_date), 'd MMM')
  const meta = [FREQUENCY_LABELS[row.frequency], category?.name].filter(Boolean).join(', ')

  const facts: Array<[string, React.ReactNode]> = [
    [setAside ? 'Schedule' : income ? 'Expected on' : 'Due on',
      status.state === 'done' ? 'Finished' : format(parseISO(row.next_date), 'EEEE d MMMM yyyy')],
    [income ? 'Into' : 'From', accountName ?? 'Unknown account'],
    [income ? 'Last received' : 'Last paid', row.last_payment
      ? `${formatCurrency(row.last_payment.amount)} on ${format(parseISO(row.last_payment.date), 'd MMM yyyy')}`
      : 'Not yet'],
  ]

  const actions = [
    !setAside && !installment && { key: 'skip', icon: SkipForward, label: `Skip ${due}`, onClick: onSkip },
    status.state !== 'done' && {
      key: 'toggle',
      icon: row.is_active ? Pause : Play,
      label: row.is_active ? 'Pause' : 'Resume',
      onClick: onToggle,
      disabled: toggling,
    },
    { key: 'edit', icon: Pencil, label: 'Edit', onClick: onEdit },
    { key: 'delete', icon: Trash2, label: 'Delete', onClick: () => setConfirming(true), destructive: true },
  ].filter(Boolean) as Array<{
    key: string
    icon: React.ComponentType<{ className?: string }>
    label: string
    onClick: () => void
    disabled?: boolean
    destructive?: boolean
  }>

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <CategoryGlyph name={category?.name} type={row.type} color={category?.color} icon={category?.icon} />
            <div className="min-w-0">
              <DialogTitle className="truncate">{title}</DialogTitle>
              <DialogDescription className="truncate">{meta}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <DialogBody className="space-y-4">
          <div>
            <p className={cn(
              'text-[1.75rem] leading-tight font-extrabold tracking-tight tabular-nums',
              setAside ? 'text-muted-foreground' : income ? 'text-income' : 'text-foreground',
            )}>
              {income ? '+' : '\u2212'}{formatCurrency(row.amount)}
            </p>
            <p className={cn('mt-1 text-sm', urgent ? 'font-semibold text-warning' : 'text-muted-foreground')}>
              {billStatusLabel(row, status)}
            </p>
            {installment && (
              <div className="mt-3">
                <div
                  className="h-2 overflow-hidden rounded-full"
                  style={{ backgroundColor: ink(9) }}
                  role="progressbar"
                  aria-label={`${row.paid_installments} of ${row.total_installments} installments paid`}
                  aria-valuemin={0}
                  aria-valuemax={row.total_installments!}
                  aria-valuenow={row.paid_installments}
                >
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(row.paid_installments / row.total_installments!) * 100}%`, backgroundColor: ink(70) }}
                  />
                </div>
                <p className="mt-1.5 flex justify-between text-xs font-semibold tabular-nums text-muted-foreground">
                  <span>{row.paid_installments} of {row.total_installments} paid</span>
                  <span>{formatCurrency(row.amount * (row.total_installments! - row.paid_installments))} left</span>
                </p>
              </div>
            )}
          </div>

          <dl className="overflow-hidden rounded-2xl bg-secondary">
            {facts.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 border-b border-border px-4 py-3 text-sm last:border-b-0">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 truncate text-right font-semibold tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <ul className="overflow-hidden rounded-2xl bg-secondary">
            {actions.map(action => (
              <li key={action.key} className="border-b border-border last:border-b-0">
                <button
                  type="button"
                  onClick={action.onClick}
                  disabled={action.disabled}
                  className={cn(
                    'flex min-h-14 w-full touch-manipulation items-center gap-3 px-4 text-left text-[0.9375rem] font-semibold transition-colors hover:bg-muted active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50 sm:min-h-12',
                    action.destructive ? 'text-destructive' : 'text-foreground',
                  )}
                >
                  <span className="flex size-9 items-center justify-center rounded-xl bg-card" aria-hidden="true">
                    <action.icon className="size-[1.125rem]" />
                  </span>
                  {action.label}
                </button>
              </li>
            ))}
          </ul>

          {Boolean(error) && <ErrorNotice error={error} />}

          {confirming && (
            <InlineConfirm
              title={`Delete “${title}”?`}
              description="Its schedule and reminders stop. Payments already recorded are kept."
              onCancel={() => setConfirming(false)}
              onConfirm={onDelete}
              isPending={deleting}
            />
          )}
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {!setAside && (
            <Button onClick={onPay} disabled={payDisabled}>
              {payVerb(row)} {formatCurrency(row.amount)}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
