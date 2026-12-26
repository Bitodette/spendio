'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { CategoryGlyph } from '@/components/category-glyph'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Delta, InsightCard, ink, signedMoney } from '@/components/insights/parts'
import {
  fetchCategoryTransactions,
  transactionsHref,
  type InsightsData,
  type Period,
} from '@/lib/api/insights'
import {
  groupCategories,
  groupMonthly,
  type CategoryGroup,
  type CategoryMeta,
} from '@/lib/analytics/insights'
import { cn } from '@/lib/utils'
import type { TxType } from '@/types/database'

const groupKey = (group: CategoryGroup) => group.id ?? 'uncategorised'

function ShareBar({ share, color, className }: { share: number; color: string | null; className?: string }) {
  return (
    <span className={cn('block h-1.5 overflow-hidden rounded-full bg-secondary', className)} aria-hidden="true">
      <span
        className="block h-full rounded-full"
        style={{
          width: `${Math.max(share * 100, share > 0 ? 2 : 0)}%`,
          backgroundColor: color ?? 'var(--color-muted-foreground)',
        }}
      />
    </span>
  )
}

function MiniTrend({
  points,
  money,
  periodMonths,
}: {
  points: Array<{ month: string; expense: number }>
  money: (value: number) => string
  periodMonths: { from: string; to: string }
}) {
  const series = points.map(p => ({
    ...p,
    axis: format(parseISO(`${p.month}-01`), 'MMM', { locale: idLocale }),
    label: format(parseISO(`${p.month}-01`), 'MMMM yyyy', { locale: idLocale }),
  }))
  return (
    <div className="h-[120px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} barCategoryGap="28%" margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <XAxis
            dataKey="axis"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
            interval={0}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-muted)', opacity: 0.4 }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as (typeof series)[number] | undefined
              if (!active || !point) return null
              return (
                <div className="rounded-xl bg-card px-3 py-2 text-sm shadow-float">
                  <p className="text-xs text-muted-foreground">{point.label}</p>
                  <p className="font-bold tabular-nums text-foreground">{signedMoney(-point.expense, money)}</p>
                </div>
              )
            }}
          />
          <Bar dataKey="expense" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
            {series.map(point => (
              <Cell
                key={point.month}
                fill={point.month >= periodMonths.from && point.month <= periodMonths.to ? ink(100) : ink(24)}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function CategoryDetail({
  group,
  type,
  data,
  categories,
  period,
  accountId,
  against,
  money,
  accountNames,
}: {
  group: CategoryGroup
  type: TxType
  data: InsightsData
  categories: CategoryMeta[]
  period: Period
  accountId?: string
  against: string
  money: (value: number) => string
  accountNames: Map<string, string>
}) {
  const months = useMemo(() => {
    const keys = [...new Set(data.categoryMonthly.map(r => r.month))]
    // The API covers the six months ending with the period; fill gaps from `monthly`.
    const fromMonthly = data.monthly.slice(-6).map(r => r.month)
    return fromMonthly.length > 0 ? fromMonthly : keys.sort()
  }, [data.categoryMonthly, data.monthly])
  const trend = useMemo(
    () => groupMonthly(data.categoryMonthly, group.memberIds, months),
    [data.categoryMonthly, group.memberIds, months],
  )

  const latest = useQuery({
    queryKey: ['insights', 'category-latest', period.from, period.to, group.id, accountId ?? ''],
    queryFn: () => fetchCategoryTransactions(period, group.id!, accountId, 5),
    enabled: group.id !== null,
    staleTime: 30_000,
  })

  const byId = new Map(categories.map(c => [c.id, c]))
  const typeWord = type === 'expense' ? 'spending' : 'income'
  const hasChildren = group.children.length > 1 || (group.children[0] && group.children[0].id !== group.id)

  return (
    <div className="flex min-w-0 flex-col gap-5" aria-live="polite">
      <div className="flex items-start gap-3">
        <CategoryGlyph name={group.name} type={type} color={group.color} icon={group.icon} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-extrabold text-foreground">{group.name}</h3>
          <p className="text-[0.8125rem] text-muted-foreground">
            {Math.round(group.share * 100)}% of {typeWord}, {group.count} {group.count === 1 ? 'transaction' : 'transactions'}
          </p>
        </div>
        <div className="text-right">
          <p data-money className="text-lg font-extrabold tabular-nums text-foreground">
            {signedMoney(type === 'expense' ? -group.current : group.current, money, type === 'income')}
          </p>
          <Delta current={group.current} previous={group.previous} against={against} />
        </div>
      </div>

      {type === 'expense' && (
        <div>
          <p className="mb-1 text-[0.8125rem] font-semibold text-muted-foreground">Last 6 months</p>
          <MiniTrend
            points={trend}
            money={money}
            periodMonths={{ from: period.from.slice(0, 7), to: period.to.slice(0, 7) }}
          />
        </div>
      )}

      {hasChildren && (
        <div>
          <p className="mb-2 text-[0.8125rem] font-semibold text-muted-foreground">Breakdown</p>
          <ul className="divide-y divide-border">
            {group.children.map(child => {
              const share = group.current > 0 ? child.current / group.current : 0
              const label = child.id === group.id ? `${child.name} (general)` : child.name
              const inner = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{label}</span>
                    <ShareBar share={share} color={group.color} className="mt-1.5 max-w-48" />
                  </span>
                  <span className="text-right">
                    <span data-money className="block text-sm font-bold tabular-nums text-foreground">{money(child.current)}</span>
                    <span className="block text-xs tabular-nums text-muted-foreground">{child.count}×</span>
                  </span>
                </>
              )
              return (
                <li key={child.id ?? 'none'}>
                  {child.id ? (
                    <Link
                      href={transactionsHref(period, { accountId, categoryId: child.id })}
                      className="-mx-2 flex min-h-12 items-center gap-3 rounded-lg px-2 py-2 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex min-h-12 items-center gap-3 py-2">{inner}</div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <div>
        <p className="mb-2 text-[0.8125rem] font-semibold text-muted-foreground">Latest in {group.name}</p>
        {group.id === null ? (
          <p className="text-sm text-muted-foreground">
            These have no category yet. Give them one and they will be grouped here.
          </p>
        ) : latest.isPending ? (
          <div className="space-y-2" aria-hidden="true">
            {[0, 1, 2].map(i => <div key={i} className="h-10 animate-pulse rounded-lg bg-secondary" />)}
          </div>
        ) : latest.isError ? (
          <p className="text-sm text-muted-foreground">
            Could not load them.{' '}
            <button type="button" onClick={() => latest.refetch()} className="font-bold text-foreground underline-offset-2 hover:underline">
              Try again
            </button>
          </p>
        ) : latest.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing in this period.</p>
        ) : (
          <ul className="divide-y divide-border">
            {latest.data.map(tx => {
              const category = tx.categoryId ? byId.get(tx.categoryId) : undefined
              return (
                <li key={tx.id} className="flex min-h-12 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {tx.description || category?.name || 'Transaction'}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {format(parseISO(tx.date), 'd MMM', { locale: idLocale })}
                      {category && category.id !== group.id ? `, ${category.name}` : ''}
                      {accountNames.get(tx.accountId) ? `, ${accountNames.get(tx.accountId)}` : ''}
                    </span>
                  </span>
                  <span
                    data-money
                    className={cn('text-sm font-bold tabular-nums', tx.type === 'income' ? 'text-income' : 'text-foreground')}
                  >
                    {signedMoney(tx.type === 'expense' ? -tx.amount : tx.amount, money, tx.type === 'income')}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Link
        href={transactionsHref(period, { accountId, categoryId: group.id, withSubcategories: true })}
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-secondary px-4 text-sm font-bold text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {group.id === null ? 'Open this period\u2019s transactions' : `See all ${group.count} in Transactions`}
      </Link>
    </div>
  )
}

/**
 * Where the money went: top-level categories ranked by amount, with their
 * share and change. Picking one opens its detail beside the list (below it
 * on phones), so the list stays in view while exploring.
 */
/** "A", "A and B", "A, B and C". */
function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export function CategoryExplorer({
  data,
  categories,
  period,
  accountId,
  against,
  money,
}: {
  data: InsightsData
  categories: CategoryMeta[]
  period: Period
  accountId?: string
  against: string
  money: (value: number) => string
}) {
  const [type, setType] = useState<TxType>('expense')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const allGroups = useMemo(() => groupCategories(data.categories, categories, type), [data.categories, categories, type])
  // A category with nothing this period (only last time) gets a line under the
  // list, not a row of zeros that the count above would not include.
  const groups = allGroups.filter(g => g.current > 0)
  const idle = allGroups.filter(g => g.current === 0 && g.previous > 0)
  const selected = groups.find(g => groupKey(g) === selectedKey) ?? groups[0] ?? null
  const total = groups.reduce((sum, g) => sum + g.current, 0)
  const accountNames = useMemo(
    () => new Map(data.accountHistory.map(a => [a.accountId, a.name])),
    [data.accountHistory],
  )

  return (
    <InsightCard
      id="categories"
      title={type === 'expense' ? 'Where your money goes' : 'Where your money comes from'}
      description={
        groups.length > 0
          ? `${groups.length} ${groups.length === 1 ? 'category' : 'categories'}, ${money(total)} in total`
          : undefined
      }
      action={
        <Tabs value={type} onValueChange={value => { setType(value as TxType); setSelectedKey(null) }}>
          <TabsList className="group-data-horizontal/tabs:h-10">
            <TabsTrigger value="expense" className="px-3 text-[0.8125rem]">Spending</TabsTrigger>
            <TabsTrigger value="income" className="px-3 text-[0.8125rem]">Income</TabsTrigger>
          </TabsList>
        </Tabs>
      }
    >
      {groups.length === 0 ? (
        <div className="flex min-h-40 flex-col items-center justify-center gap-1 text-center">
          <p className="text-sm font-semibold text-foreground">No {type === 'expense' ? 'spending' : 'income'} in this period</p>
          <p className="text-sm text-muted-foreground">Pick a longer period above, or another account.</p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-0">
          <div className="min-w-0 lg:border-r lg:border-border lg:pr-5">
            <div
              aria-hidden="true"
              className="hidden grid-cols-[minmax(0,1fr)_6rem_7rem_5.5rem] gap-3 border-b border-border pb-2 text-xs font-semibold text-muted-foreground lg:grid"
            >
              <span>Category</span>
              <span>Share</span>
              <span className="text-right">Amount</span>
              <span className="text-right whitespace-nowrap">vs {against}</span>
            </div>
            <ul className="divide-y divide-border" aria-label="Categories">
              {groups.map(group => {
                const key = groupKey(group)
                const isSelected = selected !== null && groupKey(selected) === key
                return (
                  <li key={key}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedKey(key)}
                      className={cn(
                        '-mx-2 grid w-[calc(100%+1rem)] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors',
                        'lg:grid-cols-[minmax(0,1fr)_6rem_7rem_5.5rem]',
                        'hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                        isSelected && 'bg-accent hover:bg-accent',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <CategoryGlyph name={group.name} type={type} color={group.color} icon={group.icon} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-foreground">{group.name}</span>
                          <span className="block text-xs tabular-nums text-muted-foreground">
                            {group.count} {group.count === 1 ? 'transaction' : 'transactions'}
                            <span className="lg:hidden">, {Math.round(group.share * 100)}%</span>
                          </span>
                        </span>
                      </span>
                      <span className="hidden items-center gap-2 lg:flex">
                        <ShareBar share={group.share} color={group.color} className="flex-1" />
                        <span className="w-9 text-right text-xs font-semibold tabular-nums text-muted-foreground">
                          {Math.round(group.share * 100)}%
                        </span>
                      </span>
                      <span data-money className="text-right text-sm font-bold tabular-nums text-foreground">
                        {money(group.current)}
                      </span>
                      <span className="hidden justify-end lg:flex">
                        <Delta current={group.current} previous={group.previous} against={against} compact />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {idle.length > 0 && (
              <p className="mt-3 border-t border-border pt-3 text-[0.8125rem] text-muted-foreground">
                {type === 'expense' ? 'Nothing spent on ' : 'Nothing came in from '}
                <span className="font-semibold text-foreground">{listNames(idle.map(g => g.name))}</span>
                {` this time, against ${money(idle.reduce((sum, g) => sum + g.previous, 0))} in ${against}.`}
              </p>
            )}
          </div>

          {selected && (
            <div className="min-w-0 border-t border-border pt-5 lg:border-t-0 lg:pl-5 lg:pt-0">
              <CategoryDetail
                key={groupKey(selected) + type}
                group={selected}
                type={type}
                data={data}
                categories={categories}
                period={period}
                accountId={accountId}
                against={against}
                money={money}
                accountNames={accountNames}
              />
            </div>
          )}
        </div>
      )}
    </InsightCard>
  )
}
