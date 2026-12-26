import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { accountIcons } from '@/components/forms/account-form-dialog'
import { SectionHeader } from '@/components/section-header'
import { WalletIcon } from '@/components/wallet-icon'
import { cn, formatCurrency } from '@/lib/utils'
import type { Account } from '@/types/database'

const TYPE_LABEL: Record<Account['type'], string> = { bank: 'Bank', 'e-wallet': 'E-wallet', cash: 'Cash' }

/** Where the money sits: each account and its balance. */
export function AccountsCard({ accounts, hidden }: { accounts: Account[]; hidden: boolean }) {
  if (accounts.length === 0) return null
  return (
    <section aria-labelledby="accounts-heading">
      <SectionHeader id="accounts-heading" title="Accounts" href="/accounts" linkLabel="Manage" />
      <ul className="overflow-hidden rounded-2xl bg-card shadow-card">
        {accounts.map(account => {
          const Icon = accountIcons.find(option => option.value === account.icon)?.icon ?? WalletIcon
          const tint = account.color ?? 'var(--primary)'
          const balance = Number(account.balance || 0)
          return (
            <li key={account.id} className="border-b border-border last:border-b-0">
              <Link
                href="/accounts"
                className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: `color-mix(in oklab, ${tint} 14%, var(--card))`,
                    color: `color-mix(in oklab, ${tint} 78%, var(--foreground))`,
                  }}
                >
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-semibold text-foreground">{account.name}</span>
                  <span className="block text-[0.8125rem] text-muted-foreground">{TYPE_LABEL[account.type]}</span>
                </span>
                <span className={cn('shrink-0 text-[0.9375rem] font-bold tabular-nums', balance < 0 ? 'text-destructive' : 'text-foreground')}>
                  {hidden ? '••••' : formatCurrency(balance)}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground/70" aria-hidden="true" />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
