'use client'

import { useEffect, useRef, useState } from 'react'
import { Banknote, CreditCard, Landmark, type LucideIcon, Wallet } from 'lucide-react'
import { LATEST_MONTH, SAMPLE_ACCOUNTS, SAMPLE_MONTHS, SAMPLE_PAYLATER } from '@/lib/sample-year'
import { cn, formatCurrency } from '@/lib/utils'

const KIND_ICON: Record<(typeof SAMPLE_ACCOUNTS)[number]['kind'], LucideIcon> = {
  Bank: Landmark,
  'E-wallet': Wallet,
  Cash: Banknote,
}

const MINUS = '\u2212'
const digits = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const signed = (amount: number) => (amount < 0 ? `${MINUS}${formatCurrency(-amount)}` : formatCurrency(amount))

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The total eases to its new value when an account is left out or put back. */
function useTweenedTotal(initial: number) {
  const [shown, setShown] = useState(initial)
  const shownRef = useRef(initial)
  const frameRef = useRef(0)

  useEffect(() => {
    const frames = frameRef
    return () => cancelAnimationFrame(frames.current)
  }, [])

  const animateTo = (target: number) => {
    cancelAnimationFrame(frameRef.current)
    if (reducedMotion()) {
      shownRef.current = target
      setShown(target)
      return
    }
    const from = shownRef.current
    const start = performance.now()
    const duration = 420
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t)
      const next = Math.round(from + (target - from) * eased)
      shownRef.current = next
      setShown(next)
      if (t < 1) frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
  }

  return [shown, animateTo] as const
}

/**
 * "Every account, one number": the sample accounts set as an addition, the way
 * a receipt adds up. Each row is a toggle that leaves its account out of the sum.
 */
export function AccountsSum() {
  const month = SAMPLE_MONTHS[LATEST_MONTH]
  const [included, setIncluded] = useState<boolean[]>(() => SAMPLE_ACCOUNTS.map(() => true))
  const [touched, setTouched] = useState(false)
  const total = SAMPLE_ACCOUNTS.reduce((sum, account, i) => (included[i] ? sum + account.amount : sum), 0)
  const [shown, animateTo] = useTweenedTotal(total)
  const counted = included.filter(Boolean).length

  const toggle = (index: number) => {
    const next = included.map((value, i) => (i === index ? !value : value))
    setIncluded(next)
    setTouched(true)
    animateTo(SAMPLE_ACCOUNTS.reduce((sum, account, i) => (next[i] ? sum + account.amount : sum), 0))
  }

  return (
    <section
      id="accounts"
      aria-labelledby="accounts-title"
      className="mx-auto w-full max-w-[1680px] scroll-mt-20 px-5 py-16 sm:px-8 sm:py-24 lg:px-16"
    >
      <div className="grid gap-8 sm:gap-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-0">
        <header className="lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:pt-6">
          <h2
            id="accounts-title"
            className="text-3xl leading-[1.05] font-extrabold tracking-[-0.035em] text-foreground sm:text-5xl"
          >
            Every account, one number.
          </h2>
          <p className="mt-4 max-w-[38ch] text-lg text-muted-foreground">
            Bank accounts, e-wallets and cash, added up into one balance, with what you still owe on paylater kept beside it.
          </p>
        </header>

        <div className="lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <p id="accounts-hint" className="mb-3 px-1 text-[0.9375rem] text-muted-foreground">
            Press an account to leave it out of the sum.
          </p>
          <div className="rounded-3xl bg-card p-5 shadow-card sm:p-8 lg:p-10">
            <ul aria-label="Accounts in the total" aria-describedby="accounts-hint" className="-mx-3 sm:-mx-4">
              {SAMPLE_ACCOUNTS.map((account, i) => {
                const Icon = KIND_ICON[account.kind]
                const on = included[i]
                return (
                  <li key={account.name} className="border-b border-border last:border-b-0">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`${account.name}, ${account.kind}, ${signed(account.amount)}`}
                      onClick={() => toggle(i)}
                      className={cn(
                        'group my-1 flex w-full touch-manipulation items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors sm:gap-4 sm:px-4 sm:py-4',
                        'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex size-10 shrink-0 items-center justify-center rounded-xl transition-[opacity,filter] sm:size-12 sm:rounded-2xl',
                          !on && 'opacity-40 grayscale',
                        )}
                        style={{
                          backgroundColor: `color-mix(in oklab, ${account.color} 14%, var(--card))`,
                          color: `color-mix(in oklab, ${account.color} 78%, var(--foreground))`,
                        }}
                      >
                        <Icon className="size-5 sm:size-[1.375rem]" strokeWidth={1.9} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
                        <span
                          className={cn(
                            'truncate text-base font-bold tracking-[-0.01em] sm:text-lg',
                            on ? 'text-foreground' : 'text-muted-foreground',
                          )}
                        >
                          {account.name}
                        </span>
                        <span className="truncate text-[0.8125rem] text-muted-foreground sm:text-[0.9375rem]">
                          {on ? account.kind : `${account.kind}, left out`}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1.5">
                        <span
                          data-money
                          className={cn(
                            'text-lg font-extrabold tracking-[-0.025em] tabular-nums transition-colors sm:text-2xl lg:text-[1.625rem]',
                            on ? 'text-foreground' : 'text-muted-foreground line-through decoration-2',
                          )}
                        >
                          {signed(account.amount)}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <div aria-hidden="true" className="mt-2 flex items-center gap-3 sm:gap-4">
              <span className="w-5 text-center text-3xl leading-none font-extrabold text-foreground">+</span>
              <span className="h-0.5 flex-1 rounded-full bg-foreground" />
            </div>

            <div className="mt-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
              <p className="text-base font-bold text-muted-foreground sm:pb-2">
                Total balance
                {counted < SAMPLE_ACCOUNTS.length && (
                  <span className="font-semibold">, {counted} of {SAMPLE_ACCOUNTS.length} accounts</span>
                )}
              </p>
              <p
                data-money
                className={cn(
                  'text-[2.5rem] leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:text-[3.5rem] lg:text-[4rem]',
                  shown < 0 ? 'text-destructive' : 'text-foreground',
                )}
              >
                {shown < 0 && MINUS}
                <span className="mr-[0.12em] text-[0.5em] tracking-[-0.02em]">Rp</span>
                {digits.format(Math.abs(shown))}
              </p>
            </div>
            <p className="sr-only" aria-live="polite">
              {touched ? `Total balance ${signed(total)}, ${counted} of ${SAMPLE_ACCOUNTS.length} accounts` : ''}
            </p>

            <PaylaterLine />

            <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border pt-4 sm:mt-8">
              <p className="text-[0.9375rem] font-semibold tabular-nums text-foreground">
                <span className="text-income">+{formatCurrency(month.income)} in</span>, {MINUS}
                {formatCurrency(month.expense)} out in {month.name}
              </p>
              <span className="rounded-full border border-border px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                Sample figures
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4 text-[0.9375rem] leading-relaxed text-muted-foreground lg:col-span-4 lg:col-start-9 lg:row-start-2 lg:self-start lg:pt-12">
          <p className="max-w-[44ch]">
            <strong className="font-bold text-foreground">Paylater, to the last installment.</strong> Each plan shows how
            many installments are paid and how much is left.
          </p>
          <p className="max-w-[44ch]">
            <strong className="font-bold text-foreground">Transfers aren’t spending.</strong> Moving money from BCA to
            GoPay changes both balances, and stays out of your spending totals.
          </p>
        </div>
      </div>
    </section>
  )
}

/** Paylater sits beside the balance, as in the app: a schedule of what is still owed, not an account in the sum. */
function PaylaterLine() {
  const p = SAMPLE_PAYLATER
  const left = (p.of - p.paid) * p.perInstallment
  return (
    <div className="mt-6 flex items-center gap-3 rounded-2xl border border-border px-3 py-3 sm:gap-4 sm:px-4">
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-xl sm:size-11"
        style={{
          backgroundColor: `color-mix(in oklab, ${p.color} 14%, var(--card))`,
          color: `color-mix(in oklab, ${p.color} 78%, var(--foreground))`,
        }}
      >
        <CreditCard className="size-5" strokeWidth={1.9} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.9375rem] font-bold text-foreground">
          {p.plan}, {p.provider}
        </span>
        <span className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground tabular-nums">
          {p.paid} of {p.of} paid, {formatCurrency(p.perInstallment)} a month
          <span
            aria-hidden="true"
            className="h-1.5 w-14 overflow-hidden rounded-full"
            style={{ background: 'color-mix(in oklab, var(--color-foreground) 9%, var(--color-card))' }}
          >
            <span className="block h-full rounded-full bg-foreground" style={{ width: `${(p.paid / p.of) * 100}%` }} />
          </span>
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span data-money className="block text-base font-extrabold tabular-nums text-foreground sm:text-lg">
          {formatCurrency(left)}
        </span>
        <span className="block text-xs text-muted-foreground">still to pay</span>
      </span>
    </div>
  )
}
