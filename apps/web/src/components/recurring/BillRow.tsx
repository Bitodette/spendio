'use client'

import { format, parseISO } from 'date-fns'
import { MoreHorizontal, Pause, Pencil, Play, SkipForward, Trash2 } from 'lucide-react'
import { CategoryGlyph } from '@/components/category-glyph'
import { ink } from '@/components/insights/parts'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { InlineConfirm } from '@/components/ui/inline-confirm'
import type { CategoryRow } from '@/lib/api/categories'
import { billStatusLabel, FREQUENCY_LABELS, needsAction, payVerb, type UpcomingBill } from '@/lib/bills'
import { cn, formatCurrency } from '@/lib/utils'

const MENU_ITEM = 'min-h-11 gap-2.5 rounded-lg px-2.5 text-[0.9375rem] sm:min-h-9 sm:text-sm'

export interface BillRowActions {
  /** Opens the rule's detail sheet, which holds every action. */
  onOpen: () => void
  onPay: () => void
  onSkip: () => void
  onToggle: () => void
  onEdit: () => void
  onAskDelete: () => void
  onCancelDelete: () => void
  onDelete: () => void
}

/**
 * One recurring rule as a ledger row: what it is, where it stands, what it
 * costs, and Pay. Tapping the row opens its detail sheet with every other
 * action; lists 36rem wide or more also show them in a menu. In a narrow list
 * (phones, the desktop column beside the month panel) the amount rides on
 * the title line and the status leads the second line. Once the list itself
 * is 48rem wide (a container query on its `@container` list), status and
 * amount get their own columns and the list reads down like a table.
 */
export function BillRow({
  bill,
  title,
  category,
  accountName,
  actions,
  confirming,
  deleting,
  skipping,
  toggling,
  payDisabled,
}: {
  bill: UpcomingBill
  title: string
  category?: CategoryRow
  accountName?: string
  actions: BillRowActions
  confirming: boolean
  deleting: boolean
  skipping: boolean
  toggling: boolean
  payDisabled: boolean
}) {
  const { row, status } = bill
  const income = row.type === 'income'
  const urgent = needsAction(status)
  const setAside = status.state === 'paused' || status.state === 'done'
  const installment = row.total_installments !== null
  const canSkip = !setAside && !installment
  const due = format(parseISO(row.next_date), 'd MMM')
  const amount = `${income ? '+' : '\u2212'}${formatCurrency(row.amount)}`
  const statusText = billStatusLabel(row, status)
  const meta = [FREQUENCY_LABELS[row.frequency], accountName, category?.name].filter(Boolean).join(', ')
  const lastPaid = row.last_payment
    ? `${income ? 'Last received' : 'Last paid'} ${format(parseISO(row.last_payment.date), 'd MMM')}`
    : null
  // "Due 5 Feb 2027" carries its date; the near ones only say "in 4 days".
  const nearDate = status.state === 'overdue' || status.state === 'soon'
  const statusWithDate = nearDate ? `${statusText}, ${due}` : statusText
  // The table layout's second status line: the date of a near bill, else the last payment.
  const statusDetail = nearDate || status.state === 'today'
    ? format(parseISO(row.next_date), 'EEE d MMM yyyy')
    : lastPaid

  const amountClass = cn(
    'shrink-0 text-[0.9375rem] font-bold tabular-nums',
    setAside ? 'text-muted-foreground' : income ? 'text-income' : 'text-foreground',
  )

  return (
    <li className="border-b border-border transition-colors last:border-b-0 hover:bg-muted/50">
      <div className="flex min-h-16 items-center">
        <button
          type="button"
          onClick={actions.onOpen}
          aria-haspopup="dialog"
          className="flex min-w-0 flex-1 items-center gap-3 self-stretch py-3 pr-3 pl-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring @3xl:gap-4"
        >
          <CategoryGlyph
            name={category?.name}
            type={row.type}
            color={category?.color}
            icon={category?.icon}
            className={cn(setAside && 'opacity-55')}
          />

          {/* Spans only: this is all inside the row's button. */}
          <span className="block min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3">
              <span className={cn('truncate text-[0.9375rem] font-semibold', setAside ? 'text-muted-foreground' : 'text-foreground')}>
                {title}
              </span>
              <span className={cn(amountClass, '@3xl:hidden')}>{amount}</span>
            </span>
            {/* Narrow lists: where it stands first, then what it is. */}
            <span className="mt-0.5 block truncate text-[0.8125rem] text-muted-foreground @3xl:hidden">
              <span className={cn(urgent && 'font-semibold text-warning')}>{statusWithDate}</span>
              {meta ? `, ${meta}` : ''}
            </span>
            <span className="mt-0.5 hidden truncate text-[0.8125rem] text-muted-foreground @3xl:block">{meta}</span>

            {installment && (
              <InstallmentMeter
                paid={row.paid_installments}
                total={row.total_installments!}
                left={row.amount * (row.total_installments! - row.paid_installments)}
              />
            )}
          </span>

          <span className="hidden w-48 shrink-0 @3xl:block">
            <span className={cn(
              'block truncate text-[0.8125rem]',
              urgent ? 'font-semibold text-warning' : setAside ? 'font-medium text-muted-foreground' : 'font-medium text-foreground',
            )}>
              {statusText}
            </span>
            {statusDetail && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{statusDetail}</span>}
          </span>
          <span className={cn(amountClass, 'hidden w-32 text-right @3xl:block')}>{amount}</span>
        </button>

        <div className="flex shrink-0 items-center gap-1 pr-4 @3xl:w-[8.75rem] @3xl:justify-end">
          {!setAside && (
            <Button
              variant="outline"
              size="sm"
              className="@xl:min-w-[4.75rem]"
              aria-label={`${payVerb(row)} ${title}`}
              onClick={actions.onPay}
              disabled={payDisabled}
            >
              {payVerb(row)}
            </Button>
          )}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="hidden text-muted-foreground @xl:inline-flex"
                aria-label={`More for ${title}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-xl border border-border p-1.5 shadow-lg ring-0">
              {canSkip && (
                <DropdownMenuItem className={MENU_ITEM} disabled={skipping} onSelect={actions.onSkip}>
                  <SkipForward /> Skip {due}
                </DropdownMenuItem>
              )}
              {status.state !== 'done' && (
                <DropdownMenuItem className={MENU_ITEM} disabled={toggling} onSelect={actions.onToggle}>
                  {row.is_active ? <><Pause /> Pause</> : <><Play /> Resume</>}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className={MENU_ITEM} onSelect={actions.onEdit}>
                <Pencil /> Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className={MENU_ITEM} variant="destructive" onSelect={actions.onAskDelete}>
                <Trash2 /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {confirming && (
        <InlineConfirm
          className="mx-4 mb-3"
          title={`Delete “${title}”?`}
          description="Its schedule and reminders stop. Payments already recorded are kept."
          onCancel={actions.onCancelDelete}
          onConfirm={actions.onDelete}
          isPending={deleting}
        />
      )}
    </li>
  )
}

function InstallmentMeter({ paid, total, left }: { paid: number; total: number; left: number }) {
  return (
    <span className="mt-2 flex items-center gap-3">
      <span
        className="block h-1.5 w-full max-w-40 overflow-hidden rounded-full"
        style={{ backgroundColor: ink(9) }}
        role="progressbar"
        aria-label={`${paid} of ${total} installments paid`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={paid}
      >
        <span className="block h-full rounded-full" style={{ width: `${(paid / total) * 100}%`, backgroundColor: ink(70) }} />
      </span>
      <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
        {paid} of {total} paid{left > 0 ? `, ${formatCurrency(left)} left` : ''}
      </span>
    </span>
  )
}
