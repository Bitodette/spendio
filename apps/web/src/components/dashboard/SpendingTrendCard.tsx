'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { format } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChartTooltip } from '@/components/dashboard/ChartTooltip'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  availableMonths,
  availableYears,
  dailySeries,
  monthlySeries,
  monthsInYear,
} from '@/lib/analytics/monthly'
import { formatCurrency } from '@/lib/utils'
import type { DailyTotal, MonthlyTotal } from '@/types/database'

type Mode = 'monthly' | 'daily'

function compactCurrency(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace('.0', '')}M`
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`
  return String(value)
}

function monthName(key: string): string {
  const [year, month] = key.split('-').map(Number)
  return format(new Date(year, month - 1, 1), 'MMMM', { locale: idLocale })
}

export function SpendingTrendCard({
  monthlyTotals,
  dailyTotals,
  now,
}: {
  monthlyTotals: MonthlyTotal[]
  dailyTotals: DailyTotal[]
  now: Date
}) {
  const years = useMemo(() => {
    const available = availableYears(monthlyTotals)
    return available.length > 0 ? available : [now.getFullYear()]
  }, [monthlyTotals, now])

  const [mode, setMode] = useState<Mode>('monthly')
  const [selectedYear, setSelectedYear] = useState(() => years[0])
  const [selectedMonth, setSelectedMonth] = useState(
    () => availableMonths(monthlyTotals)[0] ?? format(now, 'yyyy-MM'),
  )

  const activeYear = years.includes(selectedYear) ? selectedYear : years[0]
  const monthsForYear = useMemo(
    () => monthsInYear(monthlyTotals, activeYear),
    [monthlyTotals, activeYear],
  )
  const fallbackMonth = `${activeYear}-${format(now, 'MM')}`
  const activeMonth = monthsForYear.length > 0
    ? (monthsForYear.includes(selectedMonth) ? selectedMonth : monthsForYear[monthsForYear.length - 1])
    : fallbackMonth
  const monthChoices = monthsForYear.length > 0 ? monthsForYear : [fallbackMonth]

  const monthlyData = useMemo(
    () => monthlySeries(monthlyTotals, activeYear),
    [monthlyTotals, activeYear],
  )
  const activeMonthDate = useMemo(() => {
    const [year, month] = activeMonth.split('-').map(Number)
    return new Date(year, month - 1, 1)
  }, [activeMonth])
  const dailyData = useMemo(
    () => dailySeries(dailyTotals, activeMonthDate),
    [dailyTotals, activeMonthDate],
  )

  const series = mode === 'monthly'
    ? monthlyData.map(point => ({
        axis: point.month,
        label: point.label,
        income: point.income,
        expense: point.expense,
      }))
    : dailyData.map(point => ({
        axis: String(point.day),
        label: point.label,
        income: point.income,
        expense: point.expense,
      }))
  // Spending is the series; income stays off this scale and is stated below the chart.
  const empty = series.every(point => point.expense === 0)
  const totalExpense = series.reduce((sum, point) => sum + point.expense, 0)
  const totalIncome = series.reduce((sum, point) => sum + point.income, 0)
  const averageExpense = series.length > 0 ? totalExpense / series.length : 0
  const selectedMonthLabel = format(activeMonthDate, 'MMMM yyyy', { locale: idLocale })
  // The bar for the current month (or today) is drawn solid, the rest lighter.
  const currentIndex = mode === 'monthly'
    ? (activeYear === now.getFullYear() ? now.getMonth() : -1)
    : (activeMonth === format(now, 'yyyy-MM') ? now.getDate() - 1 : -1)

  return (
    <div className="min-w-0 rounded-2xl bg-card p-4 shadow-card sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <h2 className="text-lg font-extrabold tracking-tight text-foreground">Spending trend</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={String(activeYear)} onValueChange={value => setSelectedYear(Number(value))}>
            <SelectTrigger size="sm" className="w-[88px]" aria-label="Select year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              position="popper"
              align="start"
              sideOffset={4}
              className="w-fit min-w-max"
            >
              {years.map(year => (
                <SelectItem key={year} value={String(year)} className="whitespace-nowrap">{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {mode === 'daily' && (
            <Select value={activeMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger size="sm" className="w-[136px]" aria-label="Select month">
                <SelectValue />
              </SelectTrigger>
              <SelectContent
                position="popper"
                align="start"
                sideOffset={4}
                className="w-fit min-w-max"
              >
                {monthChoices.map(key => (
                  <SelectItem key={key} value={key} className="whitespace-nowrap">{monthName(key)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Tabs value={mode} onValueChange={value => setMode(value as Mode)}>
            <TabsList className="group-data-horizontal/tabs:h-10">
              <TabsTrigger value="monthly" className="px-3 text-[0.8125rem]">Monthly</TabsTrigger>
              <TabsTrigger value="daily" className="px-3 text-[0.8125rem]">Daily</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-4">
        <div className="flex items-baseline gap-2">
          <p className="text-2xl font-extrabold tracking-tight tabular-nums text-foreground">
            {formatCurrency(totalExpense)}
          </p>
          <p className="text-sm text-muted-foreground">spent</p>
        </div>
        <p className="text-[0.8125rem] text-muted-foreground">
          Average {formatCurrency(averageExpense)} a {mode === 'daily' ? 'day' : 'month'}
        </p>
      </div>

      {empty ? (
        <div className="flex h-[220px] flex-col items-center justify-center text-center xl:h-[300px]">
          <p className="text-sm text-muted-foreground">
            {mode === 'monthly' ? `No spending recorded in ${activeYear}` : `No spending recorded in ${selectedMonthLabel}`}
          </p>
        </div>
      ) : (
        // Taller on wide screens, where there is room to read the bars in detail.
        <div className="h-[220px] xl:h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={series}
            barGap={2}
            barCategoryGap={mode === 'daily' ? '20%' : '28%'}
            margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
          >
            <CartesianGrid stroke="var(--color-border)" vertical={false} />
            <XAxis
              dataKey="axis"
              tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              interval={mode === 'daily' ? 4 : 0}
            />
            <YAxis
              tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={compactCurrency}
              allowDecimals={false}
              width={40}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--color-muted)', opacity: 0.35 }} />
            <ReferenceLine
              y={averageExpense}
              stroke="var(--color-muted-foreground)"
              strokeDasharray="4 4"
              strokeOpacity={0.45}
            />
            <Bar
              dataKey="expense"
              name="Spending"
              fill="var(--color-foreground)"
              radius={[4, 4, 0, 0]}
              maxBarSize={mode === 'daily' ? 10 : 22}
              isAnimationActive={false}
            >
              {series.map((point, index) => (
                <Cell
                  key={point.axis}
                  fill={index === currentIndex ? 'var(--color-foreground)' : 'color-mix(in oklab, var(--color-foreground) 24%, var(--color-card))'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {totalIncome > 0 ? (
          <p className="text-[0.8125rem] text-muted-foreground">
            Income in the same period: <span className="font-semibold text-income tabular-nums">{formatCurrency(totalIncome)}</span>
          </p>
        ) : <span />}
        <Link
          href="/insights#cash-flow"
          className="-mr-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-bold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Open in Insights
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
