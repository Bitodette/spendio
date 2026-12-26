'use client'

import Link from 'next/link'
import { format, isToday, isYesterday, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CategoryGlyph } from '@/components/category-glyph'
import { SectionHeader } from '@/components/section-header'
import { useLastSavedTransaction } from '@/lib/last-saved'
import { cn, formatCurrency } from '@/lib/utils'
import type { CategoryWithColor, RecentTransaction } from '@/types/database'

function shortDay(date: string) {
  const parsed = parseISO(date)
  if (isToday(parsed)) return 'Today'
  if (isYesterday(parsed)) return 'Yesterday'
  return format(parsed, 'd MMM', { locale: idLocale })
}

export function RecentTransactionsCard({
  transactions,
  categories,
  onAdd,
  hidden,
}: {
  transactions: RecentTransaction[]
  categories: CategoryWithColor[]
  onAdd?: () => void
  hidden?: boolean
}) {
  const byId = new Map(categories.map(c => [c.id, c]))
  const lastSaved = useLastSavedTransaction()

  return (
    <section aria-labelledby="recent-heading">
      <SectionHeader id="recent-heading" title="Recent transactions" href="/transactions" linkLabel="See all" />

      <div className="overflow-hidden rounded-2xl bg-card shadow-card">
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <p className="text-[0.9375rem] font-bold text-foreground">Nothing recorded this month</p>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">Log what you spend or earn and it shows up here.</p>
            {onAdd && (
              <Button className="mt-5" onClick={onAdd}>
                <Plus /> Add transaction
              </Button>
            )}
          </div>
        ) : (
          <ol>
            {transactions.map(tx => {
              const category = tx.category_id ? byId.get(tx.category_id) : undefined
              const title = tx.description || category?.name || 'Transaction'
              const meta = [tx.description ? category?.name : null, tx.account?.name].filter(Boolean).join(', ')
              return (
                <li
                  key={tx.id}
                  className={cn('border-b border-border last:border-b-0', tx.id === lastSaved.id && 'animate-fresh-row')}
                  onAnimationEnd={tx.id === lastSaved.id ? lastSaved.clear : undefined}
                >
                  <Link
                    href="/transactions"
                    className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted active:bg-muted focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <CategoryGlyph name={category?.name} type={tx.type} color={category?.color} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.9375rem] font-semibold text-foreground">{title}</span>
                      <span className="mt-0.5 block truncate text-[0.8125rem] text-muted-foreground">
                        {meta ? `${meta}, ` : ''}{shortDay(tx.date)}
                      </span>
                    </span>
                    <span className={cn(
                      'shrink-0 text-[0.9375rem] font-bold tabular-nums',
                      tx.type === 'income' ? 'text-income' : 'text-foreground',
                    )}>
                      {hidden ? '••••' : `${tx.type === 'income' ? '+' : '\u2212'}${formatCurrency(tx.amount)}`}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </section>
  )
}
