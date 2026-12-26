'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format, parseISO, startOfMonth, subMonths } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorNotice } from '@/components/ui/error-notice'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { SummaryStrip } from '@/components/insights/SummaryStrip'
import { CashFlowCard } from '@/components/insights/CashFlowCard'
import { CategoryExplorer } from '@/components/insights/CategoryExplorer'
import { PatternsSection } from '@/components/insights/PatternsSection'
import { HealthSection } from '@/components/insights/HealthSection'
import { InsightsSkeleton } from '@/components/insights/InsightsSkeleton'
import { useAuth } from '@/lib/auth'
import { listAccountOptions } from '@/lib/api/accounts'
import { listCategories } from '@/lib/api/categories'
import { getPreference, setPreference } from '@/lib/api/preferences'
import {
  PERIOD_PRESETS,
  fetchInsights,
  isPeriodPreset,
  monthPeriod,
  periodLabel,
  resolvePeriod,
  type InsightsData,
  type Period,
  type PeriodPreset,
} from '@/lib/api/insights'
import { groupCategories, type CategoryMeta } from '@/lib/analytics/insights'
import { queryKeys } from '@/lib/query-keys'
import { formatCurrency } from '@/lib/utils'

const ALL_ACCOUNTS = 'all'
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/

type Selection =
  | { kind: 'preset'; preset: PeriodPreset; period: Period }
  | { kind: 'month'; month: string; period: Period }
  | { kind: 'custom'; period: Period }

/** The period lives in the URL so a view can be bookmarked or shared with yourself. */
function readSelection(params: URLSearchParams): Selection {
  const from = params.get('from')
  const to = params.get('to')
  if (from && to && ISO_DATE.test(from) && ISO_DATE.test(to) && from <= to) {
    return { kind: 'custom', period: { from, to } }
  }
  const month = params.get('month')
  if (month && MONTH.test(month)) return { kind: 'month', month, period: monthPeriod(month) }
  const preset = params.get('period')
  const id: PeriodPreset = isPeriodPreset(preset) ? preset : 'this-month'
  return { kind: 'preset', preset: id, period: resolvePeriod(id) }
}

/**
 * "1–25 Nov", "28 Nov – 4 Des", "1 Jan – 25 Des 2025". The spaces inside a date
 * and the dash between days do not break, so a wrapped sentence never strands
 * "1–" at the end of a line.
 */
function shortRange(fromIso: string, toIso: string): string {
  return rangeText(fromIso, toIso).replace(/ (?!\u2013)/g, '\u00a0').replace(/(\d)\u2013(\d)/, '$1\u2060\u2013\u2060$2')
}

function rangeText(fromIso: string, toIso: string): string {
  const from = parseISO(fromIso)
  const to = parseISO(toIso)
  if (fromIso === toIso) return format(from, 'd MMM', { locale: idLocale })
  const sameYear = from.getFullYear() === to.getFullYear()
  const thisYear = to.getFullYear() === new Date().getFullYear()
  if (sameYear && from.getMonth() === to.getMonth()) {
    return `${format(from, 'd')}\u2013${format(to, thisYear ? 'd MMM' : 'd MMM yyyy', { locale: idLocale })}`
  }
  return `${format(from, sameYear ? 'd MMM' : 'd MMM yyyy', { locale: idLocale })} \u2013 ${format(to, thisYear ? 'd MMM' : 'd MMM yyyy', { locale: idLocale })}`
}

/** What the figures are compared against, in words that fit after "than". */
function againstLabel(range: InsightsData['range'], period: Period): string {
  // A running period compares its days so far with the same days before it.
  if (range.partial) return shortRange(range.previousFrom, range.previousTo)
  const from = parseISO(period.from)
  const prevFrom = parseISO(range.previousFrom)
  const wholeMonths =
    period.from.endsWith('-01') && range.previousFrom.endsWith('-01') && range.previousFrom !== range.previousTo
  if (wholeMonths) {
    const months =
      (from.getFullYear() - prevFrom.getFullYear()) * 12 + (from.getMonth() - prevFrom.getMonth())
    if (months === 1) return format(prevFrom, 'MMM', { locale: idLocale })
    if (months === 12 && period.from.endsWith('-01-01')) return format(prevFrom, 'yyyy')
    return `the prior ${months} months`
  }
  return range.days === 1 ? 'the day before' : `the prior ${range.days} days`
}

/**
 * The one sentence a reader wants first: how spending compares, and which
 * category moved it most.
 */
function headline(
  data: InsightsData,
  categories: CategoryMeta[],
  against: string,
  money: (value: number) => string,
): string {
  const { current, previous, range } = data
  const soFar = range.partial ? ' so far' : ''
  if (current.expense === 0 && previous.expense === 0) return 'No spending recorded in this period.'
  if (previous.expense === 0) return `You\u2019ve spent ${money(current.expense)}${soFar}, with nothing to compare against in ${against}.`
  const change = ((current.expense - previous.expense) / previous.expense) * 100
  const rounded = Math.round(Math.abs(change))
  const first = rounded === 0
    ? `You\u2019ve spent ${money(current.expense)}${soFar}, about the same as ${against}.`
    : `You\u2019ve spent ${money(current.expense)}${soFar}, ${rounded}% ${change > 0 ? 'more' : 'less'} than ${against}.`
  const groups = groupCategories(data.categories, categories, 'expense')
  const direction = Math.sign(current.expense - previous.expense)
  const driver = groups
    .map(g => ({ name: g.name, delta: g.current - g.previous }))
    .filter(g => Math.sign(g.delta) === direction && g.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0]
  if (!driver || direction === 0) return first
  return `${first} ${driver.name} moved most, ${money(Math.abs(driver.delta))} ${driver.delta > 0 ? 'more' : 'less'}.`
}

function InsightsView() {
  const { user } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const [hideOverride, setHideOverride] = useState<boolean | null>(null)

  const selection = readSelection(new URLSearchParams(searchParams.toString()))
  const { period } = selection
  const accountParam = searchParams.get('account')
  const accountId = accountParam && accountParam !== ALL_ACCOUNTS ? accountParam : undefined

  const updateParams = (change: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(searchParams.toString())
    change(params)
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  const choosePeriod = (value: string) =>
    updateParams(params => {
      params.delete('from')
      params.delete('to')
      params.delete('month')
      params.delete('period')
      if (value.startsWith('month:')) params.set('month', value.slice(6))
      else if (value !== 'this-month') params.set('period', value)
    })

  const chooseAccount = (value: string) =>
    updateParams(params => {
      if (value === ALL_ACCOUNTS) params.delete('account')
      else params.set('account', value)
    })

  const insightsQuery = useQuery({
    queryKey: queryKeys.insights(period.from, period.to, accountId ?? ''),
    queryFn: () => fetchInsights(period, accountId),
    enabled: Boolean(user),
    placeholderData: keepPreviousData,
  })
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories.list,
    queryFn: listCategories,
    enabled: Boolean(user),
  })
  const accountsQuery = useQuery({
    queryKey: queryKeys.accounts.options,
    queryFn: listAccountOptions,
    enabled: Boolean(user),
  })
  const preferenceQuery = useQuery({
    queryKey: queryKeys.preferences.detail('hide_balance'),
    queryFn: () => getPreference<boolean>('hide_balance'),
    enabled: Boolean(user),
  })
  const preferenceMutation = useMutation({
    mutationFn: (value: boolean) => setPreference('hide_balance', value),
    onMutate: value => {
      const previous = hideOverride
      setHideOverride(value)
      return { previous }
    },
    onError: (_error, _value, context) => setHideOverride(context?.previous ?? null),
    onSuccess: (_data, value) => {
      queryClient.setQueryData(queryKeys.preferences.detail('hide_balance'), value)
    },
  })

  const hidden = hideOverride ?? (
    preferenceQuery.isError && preferenceQuery.data === undefined ? true : Boolean(preferenceQuery.data)
  )
  const money = useMemo(
    () => (value: number) => (hidden ? '\u2022\u2022\u2022\u2022\u2022\u2022' : formatCurrency(value)),
    [hidden],
  )

  // The last twelve months as single-month choices, newest first.
  const monthChoices = useMemo(() => {
    const now = startOfMonth(new Date())
    return Array.from({ length: 12 }, (_, i) => {
      const date = subMonths(now, i)
      return { value: `month:${format(date, 'yyyy-MM')}`, label: format(date, 'MMMM yyyy', { locale: idLocale }) }
    })
  }, [])

  const selectValue =
    selection.kind === 'preset' ? selection.preset : selection.kind === 'month' ? `month:${selection.month}` : 'custom'
  const knownMonth = selection.kind !== 'month' || monthChoices.some(m => m.value === selectValue)

  // Links from the dashboard point at a section (#cash-flow, #categories); the
  // section only exists once the figures arrive, so scroll then.
  const ready = Boolean(insightsQuery.data) && !preferenceQuery.isPending
  useEffect(() => {
    if (!ready) return
    const hash = window.location.hash.slice(1)
    if (hash) document.getElementById(hash)?.scrollIntoView({ block: 'start' })
  }, [ready])

  if (!user) return null

  const data = insightsQuery.data
  const categories = (categoriesQuery.data ?? []).map(c => ({
    id: c.id,
    name: c.name,
    color: c.color,
    icon: c.icon,
    parent_id: c.parent_id,
    type: c.type,
  }))
  const accounts = accountsQuery.data ?? []
  const against = data ? againstLabel(data.range, period) : 'the prior period'
  const refreshing = insightsQuery.isFetching && insightsQuery.isPlaceholderData

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-extrabold tracking-tight text-foreground sm:text-3xl">Insights</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {periodLabel(period)}
            {accountId && accounts.length > 0 ? `, ${accounts.find(a => a.id === accountId)?.name ?? 'one account'}` : ', all accounts'}
            {refreshing ? <span className="ml-2" role="status">{'Updating\u2026'}</span> : null}
          </p>
          {data && !preferenceQuery.isPending && (
            <p className="mt-3 max-w-3xl text-base font-semibold text-balance text-foreground sm:text-lg">
              {headline(data, categories, against, money)}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Select value={selectValue} onValueChange={choosePeriod}>
            <SelectTrigger className="min-w-0 flex-1 bg-card shadow-card sm:min-w-44 sm:flex-none" aria-label="Period">
              <SelectValue>{selection.kind === 'custom' ? periodLabel(period) : undefined}</SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="end" sideOffset={4} className="max-h-[min(28rem,var(--radix-select-content-available-height))]">
              <SelectGroup>
                {PERIOD_PRESETS.map(preset => (
                  <SelectItem key={preset.id} value={preset.id}>{preset.label}</SelectItem>
                ))}
              </SelectGroup>
              <SelectSeparator />
              <SelectGroup>
                <SelectLabel>One month</SelectLabel>
                {!knownMonth && selection.kind === 'month' && (
                  <SelectItem value={selectValue}>{periodLabel(period)}</SelectItem>
                )}
                {monthChoices.map(month => (
                  <SelectItem key={month.value} value={month.value}>{month.label}</SelectItem>
                ))}
              </SelectGroup>
              {selection.kind === 'custom' && (
                <>
                  <SelectSeparator />
                  <SelectItem value="custom">{periodLabel(period)}</SelectItem>
                </>
              )}
            </SelectContent>
          </Select>

          <Select value={accountId ?? ALL_ACCOUNTS} onValueChange={chooseAccount}>
            <SelectTrigger className="min-w-0 flex-1 bg-card shadow-card sm:min-w-40 sm:flex-none" aria-label="Account">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end" sideOffset={4}>
              <SelectItem value={ALL_ACCOUNTS}>All accounts</SelectItem>
              {accounts.map(account => (
                <SelectItem key={account.id} value={account.id}>{account.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="bg-card shadow-card hover:bg-secondary"
            onClick={() => preferenceMutation.mutate(!hidden)}
            aria-pressed={hidden}
            aria-label={hidden ? 'Show amounts' : 'Hide amounts'}
            title={hidden ? 'Show amounts' : 'Hide amounts'}
          >
            {hidden ? <EyeOff /> : <Eye />}
          </Button>
        </div>
      </header>

      {preferenceMutation.error && <ErrorNotice error={preferenceMutation.error} />}

      {!data || preferenceQuery.isPending ? (
        insightsQuery.isError ? (
          <ErrorNotice error={insightsQuery.error} onRetry={() => insightsQuery.refetch()} />
        ) : (
          <InsightsSkeleton />
        )
      ) : (
        <div className={refreshing ? 'space-y-6 opacity-70 transition-opacity' : 'space-y-6 transition-opacity'}>
          {insightsQuery.isError && (
            <ErrorNotice error={insightsQuery.error} onRetry={() => insightsQuery.refetch()} />
          )}

          <SummaryStrip data={data} period={period} accountId={accountId} against={against} money={money} />

          <CashFlowCard
            data={data}
            period={period}
            hidden={hidden}
            money={money}
            onSelectMonth={month => choosePeriod(`month:${month}`)}
          />

          <CategoryExplorer
            data={data}
            categories={categories}
            period={period}
            accountId={accountId}
            against={against}
            money={money}
          />

          <PatternsSection
            data={data}
            categories={categories}
            period={period}
            accountId={accountId}
            money={money}
          />

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:[&>:nth-child(2)]:col-span-2 xl:[&>:nth-child(2)]:row-start-2">
            <HealthSection
              period={period}
              accountId={accountId}
              accountHistory={data.accountHistory}
              daily={data.daily}
              hidden={hidden}
              mask={money}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default function InsightsPage() {
  // useSearchParams needs a Suspense boundary so the route can still prerender.
  return (
    <Suspense fallback={<InsightsSkeleton />}>
      <InsightsView />
    </Suspense>
  )
}
