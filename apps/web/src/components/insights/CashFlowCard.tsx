'use client'

import { useMemo } from 'react'
import { format, parseISO } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { InsightsData, Period } from '@/lib/api/insights'
import { InsightCard, compactCurrency, ink, signedMoney } from '@/components/insights/parts'
import { niceAxis } from '@/components/insights/health-math'

interface Point {
  month: string
  axis: string
  label: string
  income: number
  expense: number
  net: number
  inPeriod: boolean
}

function CashFlowTooltip({
  active,
  payload,
  money,
}: {
  active?: boolean
  payload?: Array<{ payload: Point }>
  money: (value: number) => string
}) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  const rate = point.income > 0 ? Math.round((point.net / point.income) * 100) : null
  return (
    <div className="min-w-44 rounded-xl bg-card px-3 py-2.5 text-sm shadow-float">
      <p className="mb-1.5 font-bold text-foreground">{point.label}</p>
      <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 tabular-nums">
        <dt className="text-muted-foreground">Income</dt>
        <dd className="text-right font-semibold text-income">{signedMoney(point.income, money, true)}</dd>
        <dt className="text-muted-foreground">Spending</dt>
        <dd className="text-right font-semibold text-foreground">{signedMoney(-point.expense, money)}</dd>
        <dt className="text-muted-foreground">Net</dt>
        <dd className="text-right font-semibold text-foreground">{signedMoney(point.net, money, true)}</dd>
        {rate !== null && (
          <>
            <dt className="text-muted-foreground">Saved</dt>
            <dd className="text-right font-semibold text-foreground">{rate}%</dd>
          </>
        )}
      </dl>
      <p className="mt-1.5 text-xs text-muted-foreground">Click to look at this month</p>
    </div>
  )
}

/**
 * Twelve months of money in and out, with the net as a line. Months inside
 * the chosen period are drawn solid; clicking a month narrows the page to it.
 */
export function CashFlowCard({
  data,
  period,
  hidden,
  money,
  onSelectMonth,
}: {
  data: InsightsData
  period: Period
  hidden: boolean
  money: (value: number) => string
  onSelectMonth: (month: string) => void
}) {
  const fromMonth = period.from.slice(0, 7)
  const toMonth = period.to.slice(0, 7)

  const series: Point[] = useMemo(
    () =>
      data.monthly.map(row => {
        const date = parseISO(`${row.month}-01`)
        return {
          month: row.month,
          axis: format(date, 'MMM', { locale: idLocale }),
          label: format(date, 'MMMM yyyy', { locale: idLocale }),
          income: row.income,
          expense: row.expense,
          net: row.net,
          inPeriod: row.month >= fromMonth && row.month <= toMonth,
        }
      }),
    [data.monthly, fromMonth, toMonth],
  )

  // Start at the first month with anything in it: an account opened in
  // November shows two months, not ten months of zeros before them.
  const firstWithData = series.findIndex(p => p.income > 0 || p.expense > 0)
  const shown = firstWithData > 0 ? series.slice(firstWithData) : series
  const active = shown.filter(p => p.income > 0 || p.expense > 0)
  const values = shown.flatMap(p => [p.income, p.expense, p.net])
  const axis = niceAxis(Math.min(...values), Math.max(...values), 6)
  const averageSpend = active.length > 0 ? active.reduce((s, p) => s + p.expense, 0) / active.length : 0
  const averageIncome = active.length > 0 ? active.reduce((s, p) => s + p.income, 0) / active.length : 0
  // A best and a worst need at least two months to choose between.
  const best = active.length > 1 ? active.reduce((a, b) => (b.net > a.net ? b : a)) : null
  const priciest = active.length > 1 ? active.reduce((a, b) => (b.expense > a.expense ? b : a)) : null
  const empty = active.length === 0

  return (
    <InsightCard
      id="cash-flow"
      title="Cash flow"
      description={
        shown.length < series.length
          ? `Money in and out since ${shown[0]?.label ?? ''}. Pick a month to look at it.`
          : 'Money in and out over the last 12 months. Pick a month to look at it.'
      }
    >
      {empty ? (
        <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground xl:h-[300px]">
          No income or spending recorded in these 12 months.
        </div>
      ) : (
        <div className="h-[240px] xl:h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={shown}
              barGap={2}
              barCategoryGap="22%"
              margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
              onClick={state => {
                const index = state?.activeTooltipIndex
                const point = typeof index === 'number' ? shown[index] : shown[Number(index)]
                if (point) onSelectMonth(point.month)
              }}
              className="cursor-pointer"
            >
              <CartesianGrid vertical={false} stroke="var(--color-border)" />
              <XAxis
                dataKey="axis"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
                interval={0}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={hidden ? false : { fontSize: 11, fill: 'var(--color-muted-foreground)' }}
                tickFormatter={compactCurrency}
                width={hidden ? 8 : 44}
                domain={axis.domain}
                ticks={axis.ticks}
                allowDataOverflow={false}
              />
              <Tooltip
                content={<CashFlowTooltip money={money} />}
                cursor={{ fill: 'var(--color-muted)', opacity: 0.4 }}
              />
              <ReferenceLine y={0} stroke="var(--color-border)" />
              <Bar dataKey="income" name="Income" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false}>
                {shown.map(point => (
                  <Cell
                    key={point.month}
                    fill={point.inPeriod
                      ? 'var(--color-income)'
                      : 'color-mix(in oklab, var(--color-income) 30%, var(--color-card))'}
                  />
                ))}
              </Bar>
              <Bar dataKey="expense" name="Spending" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false}>
                {shown.map(point => (
                  <Cell key={point.month} fill={point.inPeriod ? ink(100) : ink(24)} />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="net"
                name="Net"
                stroke="var(--color-muted-foreground)"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={{ r: 2.5, fill: 'var(--color-card)', strokeWidth: 2 }}
                activeDot={{ r: 4 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-4 border-t border-border pt-4 lg:flex-row lg:items-start lg:justify-between">
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.8125rem] text-muted-foreground" aria-label="Legend">
          <li className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-sm bg-income" aria-hidden="true" />Income
          </li>
          <li className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-sm bg-foreground" aria-hidden="true" />Spending
          </li>
          <li className="inline-flex items-center gap-2">
            <svg width="18" height="6" aria-hidden="true" className="text-muted-foreground">
              <line x1="0" y1="3" x2="18" y2="3" stroke="currentColor" strokeWidth="2" strokeDasharray="5 4" />
            </svg>
            Net
          </li>
          <li className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-sm" style={{ background: ink(24) }} aria-hidden="true" />Outside this period
          </li>
        </ul>

        {!empty && (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[0.8125rem] sm:grid-cols-4 lg:flex lg:gap-x-6">
            <div>
              <dt className="text-muted-foreground">Avg. income</dt>
              <dd data-money className="font-bold tabular-nums text-foreground">{money(averageIncome)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Avg. spending</dt>
              <dd data-money className="font-bold tabular-nums text-foreground">{money(averageSpend)}</dd>
            </div>
            {best && (
              <div>
                <dt className="text-muted-foreground">Best month</dt>
                <dd className="font-bold text-foreground">{best.label}</dd>
              </div>
            )}
            {priciest && (
              <div>
                <dt className="text-muted-foreground">Most spent</dt>
                <dd className="font-bold text-foreground">{priciest.label}</dd>
              </div>
            )}
          </dl>
        )}
      </div>
    </InsightCard>
  )
}
