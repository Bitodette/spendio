'use client'

import { differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { ink } from '@/components/insights/parts'
import { shortRupiah } from '@/components/marketing/month-calendar'
import { Button } from '@/components/ui/button'
import type { AccountRow } from '@/lib/api/accounts'
import type { BillPayment } from '@/lib/api/recurring'
import type { MonthOutlook, Occurrence } from '@/lib/bills'
import { cn, formatCurrency } from '@/lib/utils'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const DESCRIPTIONS: Record<MonthOutlook['kind'], string> = {
  current: 'Due dates still to pay or receive, and what is paid',
  future: 'Due dates ahead, if earlier bills are paid on time',
  past: 'What was paid, and what was left open',
}

function money(type: string, amount: number) {
  return `${type === 'income' ? '+' : '\u2212'}${formatCurrency(amount)}`
}

interface Props {
  outlook: MonthOutlook
  today: string
  /** A rule's display name, by its id. */
  titleOf: (recurringId: string) => string
  accountName: (accountId: string) => string | undefined
  /** With balances, for this month's check; empty when they could not load. */
  balances: AccountRow[]
  paymentsError: boolean
  onPrevious: () => void
  onNext: () => void
  onToday: () => void
  canPrevious: boolean
  canNext: boolean
}

/**
 * One month of bills, any month: a calendar of due dates (open, overdue,
 * paid), then what the month asks of each account (this month, against
 * today's balance), or for a past month the payments recorded in it.
 */
export function BillsMonthCard({
  outlook, today, titleOf, accountName, balances, paymentsError,
  onPrevious, onNext, onToday, canPrevious, canNext,
}: Props) {
  const start = parseISO(outlook.monthStart)
  const lead = differenceInCalendarDays(start, startOfWeek(start, { weekStartsOn: 1 }))
  const dayCount = Number(outlook.monthEnd.slice(8, 10))
  const monthName = format(start, 'MMMM')
  const monthEnd = format(parseISO(outlook.monthEnd), 'd MMM')
  // Before this month (current month) or left in it (a past month), still unpaid.
  const open = outlook.kind === 'past' ? [...outlook.days.values()].flat() : outlook.overdueBefore
  const payments = [...outlook.paid.values()].flat()

  return (
    <section aria-labelledby="month-heading" className="@container rounded-2xl bg-card p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="month-heading" aria-live="polite" className="min-w-0 truncate text-lg font-extrabold tracking-tight text-foreground">
          {format(start, 'MMMM yyyy')}
        </h2>
        <div className="flex shrink-0 items-center gap-1">
          {outlook.kind !== 'current' && (
            <Button variant="ghost" size="sm" onClick={onToday}>Today</Button>
          )}
          <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={onPrevious} disabled={!canPrevious}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Next month" onClick={onNext} disabled={!canNext}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      <p className="mt-0.5 mb-4 text-sm text-muted-foreground">{DESCRIPTIONS[outlook.kind]}</p>

      {open.length > 0 && (
        <div className="mb-4 rounded-xl bg-warning-soft px-3 py-2.5 text-[0.8125rem] text-warning">
          <p className="font-semibold">
            {outlook.kind === 'past' ? `Still open from ${monthName}` : `Still open from before ${monthName}`}
          </p>
          <ul className="mt-1 space-y-0.5">
            {open.map(o => (
              <li key={`${o.row.id}-${o.date}`} className="flex justify-between gap-3 tabular-nums">
                <span className="truncate">{titleOf(o.row.id)}, {format(parseISO(o.date), 'd MMM')}</span>
                <span className="shrink-0 font-semibold">{money(o.row.type, o.row.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-7 gap-1 pb-1.5 text-center text-[11px] font-semibold text-muted-foreground" aria-hidden="true">
        {WEEKDAYS.map(w => <span key={w}>{w}</span>)}
      </div>
      <ol className="grid grid-cols-7 gap-1" aria-label={`Due dates in ${monthName}`}>
        {Array.from({ length: lead }, (_, i) => <li key={`lead-${i}`} aria-hidden="true" />)}
        {Array.from({ length: dayCount }, (_, i) => {
          const date = `${outlook.monthStart.slice(0, 8)}${String(i + 1).padStart(2, '0')}`
          return (
            <DayCell
              key={date}
              date={date}
              today={today}
              open={outlook.days.get(date) ?? []}
              paid={outlook.paid.get(date) ?? []}
              titleOf={titleOf}
            />
          )
        })}
      </ol>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-muted-foreground" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-[4px]" style={{ backgroundColor: ink(8) }} /> Due
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-[4px] bg-warning-soft ring-1 ring-inset ring-warning/40" /> Overdue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Check className="size-3 text-foreground" strokeWidth={3} /> Paid
        </span>
      </div>

      {outlook.kind === 'past' ? (
        <PaidList
          monthName={monthName}
          payments={payments}
          paidOut={outlook.paidOut}
          paidIn={outlook.paidIn}
          titleOf={titleOf}
          accountName={accountName}
          failed={paymentsError}
        />
      ) : (
        <ByAccount
          outlook={outlook}
          monthEnd={monthEnd}
          monthName={monthName}
          balances={balances}
          accountName={accountName}
        />
      )}
    </section>
  )
}

function DayCell({
  date, today, open, paid, titleOf,
}: {
  date: string
  today: string
  open: Occurrence[]
  paid: BillPayment[]
  titleOf: (recurringId: string) => string
}) {
  const day = Number(date.slice(8, 10))
  const past = date < today
  const isToday = date === today
  const out = open.filter(o => o.row.type !== 'income').reduce((sum, o) => sum + o.row.amount, 0)
  const income = open.filter(o => o.row.type === 'income').reduce((sum, o) => sum + o.row.amount, 0)
  const hasOpen = open.length > 0
  const overdue = past && hasOpen
  const onlyPaid = !hasOpen && paid.length > 0
  const parts = [
    ...open.map(o => `${titleOf(o.row.id)} ${money(o.row.type, o.row.amount)}${overdue ? ', unpaid' : ''}`),
    ...paid.map(p => `${titleOf(p.recurring_id)} ${money(p.type, p.amount)}, paid ${format(parseISO(p.date), 'd MMM')}`),
  ]
  const label = parts.length > 0
    ? `${format(parseISO(date), 'd MMMM')}${isToday ? ', today' : ''}: ${parts.join('; ')}`
    : undefined

  return (
    <li
      aria-hidden={parts.length === 0 || undefined}
      aria-label={label}
      title={label}
      className={cn(
        // Square in a narrow card; flatter once the card is wide, so the month stays short.
        'flex aspect-square min-w-0 flex-col justify-between rounded-lg p-1 text-[11px] leading-none tabular-nums sm:p-1.5 @lg:aspect-[1.4]',
        overdue && 'bg-warning-soft text-warning',
        hasOpen && !overdue && 'text-foreground',
        onlyPaid && 'text-foreground ring-1 ring-inset ring-border',
        parts.length === 0 && (past ? 'text-muted-foreground/50' : 'text-muted-foreground'),
        isToday && 'ring-2 ring-inset ring-foreground/70',
      )}
      style={hasOpen && !overdue ? { backgroundColor: ink(8) } : undefined}
    >
      <span className={cn('font-semibold', isToday && 'font-extrabold')}>{day}</span>
      {hasOpen ? (
        // Unsigned like the app's other calendars; the cell's label spells out each bill.
        <span className="truncate text-[10.5px] font-bold tracking-tight">
          {out > 0 ? shortRupiah(out) : <span className="text-income">+{shortRupiah(income)}</span>}
        </span>
      ) : onlyPaid ? (
        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
      ) : null}
    </li>
  )
}

function ByAccount({
  outlook, monthEnd, monthName, balances, accountName,
}: {
  outlook: MonthOutlook
  monthEnd: string
  monthName: string
  balances: AccountRow[]
  accountName: (accountId: string) => string | undefined
}) {
  const current = outlook.kind === 'current'
  const byId = new Map(balances.map(a => [a.id, a]))
  // This month compares with today's balance; a later month only totals, since its balance is not known yet.
  const rows = outlook.accounts.filter(a => (current ? byId.has(a.accountId) : accountName(a.accountId)))

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h3 className="text-[0.9375rem] font-bold text-foreground">By account</h3>
      <p className="text-[0.8125rem] text-muted-foreground">
        {current ? `Left to pay by ${monthEnd}, against today’s balance` : `Due in ${monthName}`}
      </p>
      {rows.length === 0 ? (
        <p className="mt-3 text-[0.8125rem] text-muted-foreground">Nothing due in {monthName}.</p>
      ) : (
        <ul className="mt-2">
          {rows.map(a => {
            const account = byId.get(a.accountId)
            const short = account ? a.toPay - account.balance : 0
            return (
              <li key={a.accountId} className="border-b border-border py-2.5 last:border-b-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-[0.9375rem] font-semibold text-foreground">
                    {account?.name ?? accountName(a.accountId)}
                  </p>
                  {a.toPay > 0 && (
                    <p className="shrink-0 text-[0.9375rem] font-bold tabular-nums text-foreground">
                      {'\u2212'}{formatCurrency(a.toPay)}
                    </p>
                  )}
                </div>
                {current && account && (
                  <div className="mt-0.5 flex items-baseline justify-between gap-3 text-[0.8125rem] tabular-nums">
                    <p className="truncate text-muted-foreground">Balance {formatCurrency(account.balance)}</p>
                    {a.toPay > 0 && (
                      short > 0
                        ? <p className="shrink-0 font-semibold text-warning">Short by {formatCurrency(short)}</p>
                        : <p className="shrink-0 text-muted-foreground">Covered</p>
                    )}
                  </div>
                )}
                {a.toReceive > 0 && (
                  <p className="mt-0.5 text-[0.8125rem] font-semibold tabular-nums text-income">
                    +{formatCurrency(a.toReceive)} expected
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function PaidList({
  monthName, payments, paidOut, paidIn, titleOf, accountName, failed,
}: {
  monthName: string
  payments: BillPayment[]
  paidOut: number
  paidIn: number
  titleOf: (recurringId: string) => string
  accountName: (accountId: string) => string | undefined
  failed: boolean
}) {
  const totals = [
    paidOut > 0 ? `${formatCurrency(paidOut)} paid` : null,
    paidIn > 0 ? `+${formatCurrency(paidIn)} received` : null,
  ].filter(Boolean).join(', ')

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h3 className="text-[0.9375rem] font-bold text-foreground">Paid in {monthName}</h3>
      <p className="text-[0.8125rem] tabular-nums text-muted-foreground">
        {failed ? 'Payments could not load. Try again in a moment.' : totals || `No bill payments recorded for ${monthName}.`}
      </p>
      {payments.length > 0 && (
        <ul className="mt-2">
          {payments.map(p => (
            <li key={p.transaction_id} className="border-b border-border py-2.5 last:border-b-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-[0.9375rem] font-semibold text-foreground">{titleOf(p.recurring_id)}</p>
                <p className={cn('shrink-0 text-[0.9375rem] font-bold tabular-nums', p.type === 'income' ? 'text-income' : 'text-foreground')}>
                  {money(p.type, p.amount)}
                </p>
              </div>
              <p className="mt-0.5 truncate text-[0.8125rem] tabular-nums text-muted-foreground">
                {[
                  `Due ${format(parseISO(p.due_date), 'd MMM')}`,
                  `${p.type === 'income' ? 'received' : 'paid'} ${format(parseISO(p.date), 'd MMM')}`,
                  accountName(p.account_id),
                ].filter(Boolean).join(', ')}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
