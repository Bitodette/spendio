import { Router } from 'express'
import { and, asc, desc, eq, gte, lte, not, sql, type SQL } from 'drizzle-orm'
import { insightsQuerySchema, insightsResponseSchema } from '@spendio/shared'
import { parseResponse } from '../../lib/response.js'
import { db } from '../../db/client.js'
import { accounts, transactions } from '../../db/schema.js'
import { requireAuth } from '../../auth/middleware.js'
import { todayIso } from '../../lib/dates.js'
import {
  balanceHistory,
  compareMoneyDesc,
  fillDaily,
  fillMonthly,
  firstDayOfMonth,
  lastDayOfMonth,
  monthOf,
  monthsEndingWith,
  comparisonRange,
  rankDescriptions,
  toMoney,
  transferCondition,
} from '../../lib/insights.js'

const TOP_LIMIT = 10
const MONTHLY_MONTHS = 12
const CATEGORY_MONTHS = 6

const isTransfer = transferCondition(transactions.categoryId, transactions.description)
const notTransfer = not(isTransfer)
const isIncome = sql`${transactions.type} = 'income'`
const isExpense = sql`${transactions.type} = 'expense'`

const monthKey = sql<string>`to_char(${transactions.date}, 'YYYY-MM')`
const incomeSum = sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} else 0 end), 0)::text`
const expenseSum = sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amount} else 0 end), 0)::text`
const signedSum = sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} else -${transactions.amount} end), 0)::text`
const rowCount = sql<number>`count(*)::int`.mapWith(Number)

/** `sum(amount)` of the rows matching `condition`, as numeric text. */
function sumWhere(condition: SQL) {
  return sql<string>`coalesce(sum(${transactions.amount}) filter (where ${condition}), 0)::text`
}

function countWhere(condition: SQL) {
  return sql<number>`count(*) filter (where ${condition})::int`.mapWith(Number)
}

export const insightsRouter = Router()
insightsRouter.use(requireAuth)

insightsRouter.get('/', async (req, res) => {
  const userId = req.auth!.user.id
  const { from, to, accountId } = insightsQuerySchema.parse(req.query)
  const today = todayIso()
  const { previousFrom, previousTo, days, comparedDays, partial } = comparisonRange(from, to, today)

  const months = monthsEndingWith(monthOf(to), MONTHLY_MONTHS)
  const categoryMonths = months.slice(-CATEGORY_MONTHS)

  /** Every transaction-derived query: this user, and the account if one was asked for. */
  const scope = (...conditions: SQL[]) =>
    and(
      eq(transactions.userId, userId),
      ...(accountId ? [eq(transactions.accountId, accountId)] : []),
      ...conditions,
    )

  const inCurrent = sql`${transactions.date} >= ${from}`
  // Bounded on both ends: a running period compares only its days so far, so
  // the tail of the previous window (26–30 Nov, say) belongs to neither side.
  const inPrevious = sql`(${transactions.date} >= ${previousFrom} and ${transactions.date} <= ${previousTo})`
  const spending = and(notTransfer, isExpense)!

  const [
    totalsRows,
    categoryRows,
    monthlyRows,
    categoryMonthlyRows,
    dailyRows,
    topRows,
    descriptionRows,
    accountRows,
    netRows,
  ] = await Promise.all([
    // Both periods in one pass; transfers only for the current period.
    db
      .select({
        currentIncome: sumWhere(and(notTransfer, isIncome, inCurrent)!),
        currentExpense: sumWhere(and(notTransfer, isExpense, inCurrent)!),
        currentCount: countWhere(and(notTransfer, inCurrent)!),
        previousIncome: sumWhere(and(notTransfer, isIncome, inPrevious)!),
        previousExpense: sumWhere(and(notTransfer, isExpense, inPrevious)!),
        previousCount: countWhere(and(notTransfer, inPrevious)!),
        // The outgoing side carries the fee, so it is the amount that moved.
        transferCount: countWhere(and(isTransfer, isExpense, inCurrent)!),
        transferAmount: sumWhere(and(isTransfer, isExpense, inCurrent)!),
      })
      .from(transactions)
      .where(scope(gte(transactions.date, previousFrom), lte(transactions.date, to))),

    db
      .select({
        categoryId: transactions.categoryId,
        type: transactions.type,
        current: sumWhere(inCurrent),
        previous: sumWhere(inPrevious),
        count: countWhere(inCurrent),
      })
      .from(transactions)
      .where(scope(notTransfer, gte(transactions.date, previousFrom), lte(transactions.date, to)))
      .groupBy(transactions.categoryId, transactions.type),

    db
      .select({ month: monthKey, income: incomeSum, expense: expenseSum })
      .from(transactions)
      .where(scope(
        notTransfer,
        gte(transactions.date, firstDayOfMonth(months[0])),
        lte(transactions.date, lastDayOfMonth(months.at(-1)!)),
      ))
      .groupBy(monthKey),

    db
      .select({
        month: monthKey,
        categoryId: transactions.categoryId,
        expense: sql<string>`sum(${transactions.amount})::text`,
      })
      .from(transactions)
      .where(scope(
        spending,
        gte(transactions.date, firstDayOfMonth(categoryMonths[0])),
        lte(transactions.date, lastDayOfMonth(categoryMonths.at(-1)!)),
      ))
      .groupBy(monthKey, transactions.categoryId)
      .orderBy(monthKey, desc(sql`sum(${transactions.amount})`), asc(transactions.categoryId)),

    db
      .select({
        date: transactions.date,
        income: incomeSum,
        expense: expenseSum,
        count: rowCount,
      })
      .from(transactions)
      .where(scope(notTransfer, gte(transactions.date, from), lte(transactions.date, to)))
      .groupBy(transactions.date),

    db
      .select({
        id: transactions.id,
        date: transactions.date,
        description: transactions.description,
        amount: transactions.amount,
        categoryId: transactions.categoryId,
        accountId: transactions.accountId,
      })
      .from(transactions)
      .where(scope(spending, gte(transactions.date, from), lte(transactions.date, to)))
      .orderBy(
        desc(transactions.amount),
        desc(transactions.date),
        desc(transactions.createdAt),
        desc(transactions.id),
      )
      .limit(TOP_LIMIT),

    // Exact (description, category) groups; trimming, case folding and
    // ranking happen in rankDescriptions.
    db
      .select({
        description: transactions.description,
        categoryId: transactions.categoryId,
        count: rowCount,
        total: sql<string>`sum(${transactions.amount})::text`,
        lastSeen: sql<string>`max(to_char(${transactions.date}, 'YYYY-MM-DD') || ' ' || to_char(${transactions.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'))`,
      })
      .from(transactions)
      .where(scope(
        spending,
        gte(transactions.date, from),
        lte(transactions.date, to),
        sql`btrim(${transactions.description}) <> ''`,
      ))
      .groupBy(transactions.description, transactions.categoryId)
      .orderBy(asc(transactions.description), asc(transactions.categoryId)),

    db
      .select({
        id: accounts.id,
        name: accounts.name,
        color: accounts.color,
        balance: accounts.balance,
      })
      .from(accounts)
      .where(and(
        eq(accounts.userId, userId),
        ...(accountId ? [eq(accounts.id, accountId)] : []),
      ))
      .orderBy(asc(accounts.sortOrder), asc(accounts.createdAt)),

    // Signed monthly movement after the first month's end, transfers
    // included, to walk each balance backwards.
    db
      .select({
        accountId: transactions.accountId,
        month: monthKey,
        net: signedSum,
      })
      .from(transactions)
      .where(scope(sql`${transactions.date} > ${lastDayOfMonth(months[0])}`))
      .groupBy(transactions.accountId, monthKey),
  ])

  const totals = totalsRows[0]

  const categories = categoryRows
    .map(row => ({
      categoryId: row.categoryId,
      type: row.type,
      current: toMoney(row.current),
      previous: toMoney(row.previous),
      count: row.count,
    }))
    .sort((a, b) =>
      a.type.localeCompare(b.type) ||
      compareMoneyDesc(a.current, b.current) ||
      compareMoneyDesc(a.previous, b.previous) ||
      (a.categoryId ?? '').localeCompare(b.categoryId ?? ''),
    )

  const netByAccount = new Map<string, Array<{ month: string; net: string }>>()
  for (const row of netRows) {
    const list = netByAccount.get(row.accountId) ?? []
    list.push({ month: row.month, net: row.net })
    netByAccount.set(row.accountId, list)
  }

  res.json(
    parseResponse(insightsResponseSchema, {
      range: { from, to, previousFrom, previousTo, days, comparedDays, partial },
      totals: {
        current: {
          income: toMoney(totals?.currentIncome),
          expense: toMoney(totals?.currentExpense),
          count: totals?.currentCount ?? 0,
        },
        previous: {
          income: toMoney(totals?.previousIncome),
          expense: toMoney(totals?.previousExpense),
          count: totals?.previousCount ?? 0,
        },
        transfers: {
          count: totals?.transferCount ?? 0,
          amount: toMoney(totals?.transferAmount),
        },
      },
      categories,
      monthly: fillMonthly(months, monthlyRows),
      categoryMonthly: categoryMonthlyRows.map(row => ({
        month: row.month,
        categoryId: row.categoryId,
        expense: toMoney(row.expense),
      })),
      daily: fillDaily(from, to, dailyRows),
      topTransactions: topRows.map(row => ({ ...row, amount: toMoney(row.amount) })),
      topDescriptions: rankDescriptions(descriptionRows, TOP_LIMIT),
      accountHistory: accountRows.map(account => ({
        accountId: account.id,
        name: account.name,
        color: account.color,
        current: toMoney(account.balance),
        points: balanceHistory({
          balance: account.balance,
          months,
          today,
          monthlyNet: netByAccount.get(account.id) ?? [],
        }),
      })),
    }),
  )
})
