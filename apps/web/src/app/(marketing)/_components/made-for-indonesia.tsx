import { Banknote, Landmark, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'

/** Small tinted tiles, the way accounts are marked in the app. */
function Tile({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-7 shrink-0 items-center justify-center rounded-lg"
      style={{
        backgroundColor: `color-mix(in oklab, ${color} 14%, var(--card))`,
        color: `color-mix(in oklab, ${color} 78%, var(--foreground))`,
      }}
    >
      {children}
    </span>
  )
}

const SPECIFICS: Array<{ term: ReactNode; detail: ReactNode }> = [
  {
    term: 'Rupiah, written the way you write it',
    detail: (
      <>
        <span className="font-bold text-foreground tabular-nums">Rp 1.250.000</span>, with dots for thousands and no
        sen to type.
      </>
    ),
  },
  {
    term: (
      <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex gap-1">
          <Tile color="#1d4ed8"><Landmark className="size-4" strokeWidth={2} /></Tile>
          <Tile color="#10b981"><Wallet className="size-4" strokeWidth={2} /></Tile>
          <Tile color="#64748b"><Banknote className="size-4" strokeWidth={2} /></Tile>
        </span>
        Bank, e-wallet and cash
      </span>
    ),
    detail: 'BCA, Jago, GoPay and the cash in your pocket, side by side, each with its own balance.',
  },
  {
    term: 'Paylater, to the last installment',
    detail: 'Each plan shows how many installments are paid, what is left, and when the next one is due.',
  },
  {
    term: 'THR and bonuses as their own income',
    detail: 'Give them their own category, so a THR month reads apart from your salary.',
  },
  {
    term: 'Transfers left out of spending',
    detail: 'Moving money from BCA to GoPay changes both balances and never counts as money spent.',
  },
  {
    term: 'Export to CSV whenever you like',
    detail: 'Download your transactions as a spreadsheet file. The data is yours.',
  },
]

/**
 * "Made for how Indonesia pays": a quiet, typographic list of the specifics,
 * after the denser demo sections above it.
 */
export function MadeForIndonesia() {
  return (
    <section
      id="indonesia"
      aria-labelledby="indonesia-title"
      className="mx-auto w-full max-w-[1680px] scroll-mt-20 px-5 py-16 sm:px-8 sm:py-24 lg:px-16"
    >
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-x-8">
        <div className="lg:col-span-4">
          <h2
            id="indonesia-title"
            className="text-3xl leading-[1.05] font-extrabold tracking-[-0.035em] text-foreground sm:text-5xl"
          >
            Made for how Indonesia pays.
          </h2>
          <p className="mt-4 max-w-[38ch] text-lg text-muted-foreground">
            Rupiah, e-wallets, cash and paylater are where Spendio starts.
          </p>
        </div>

        <div className="lg:col-span-7 lg:col-start-6">
          <dl className="grid gap-x-10 sm:grid-cols-2">
            {SPECIFICS.map((item, i) => (
              <div key={i} className="border-t border-border py-5 sm:py-6">
                <dt className="text-lg leading-snug font-extrabold tracking-[-0.015em] text-foreground">{item.term}</dt>
                <dd className="mt-1.5 max-w-[40ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>
          <p className="border-t-2 border-foreground pt-5 text-xl leading-snug font-extrabold tracking-[-0.02em] text-foreground sm:pt-6 sm:text-2xl">
            Nothing connects to your bank.{' '}
            <span className="text-muted-foreground">
              Spendio never asks for a bank login, and every number in it is one you typed.
            </span>
          </p>
        </div>
      </div>
    </section>
  )
}
