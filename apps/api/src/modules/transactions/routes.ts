import { Router } from 'express'
import {
  and,
  desc,
  eq,
  getTableColumns,
  gte,
  ilike,
  inArray,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { transferCondition } from '../../lib/insights.js'
import { z } from 'zod'
import {
  createTransactionSchema,
  transactionCursorSchema,
  transactionExportQuerySchema,
  transactionDtoSchema,
  transactionFiltersSchema,
  transactionListResponseSchema,
  updateTransactionSchema,
} from '@spendio/shared'
import { parseResponse } from '../../lib/response.js'
import { db } from '../../db/client.js'
import { accounts, categories, transactions } from '../../db/schema.js'
import { requireAuth } from '../../auth/middleware.js'
import { dateWindow, monthWindow } from '../../lib/dates.js'
import { toCsv } from '../../lib/csv.js'
import { transactionDto } from '../../lib/dto.js'
import { HttpError, notFound } from '../../lib/http-error.js'
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from './service.js'

// A separate name, because the list query also joins `categories`.
const subcategories = alias(categories, 'subcategories')

export const transactionsRouter = Router()
transactionsRouter.use(requireAuth)

function encodeCursor(row: { date: string; createdAtText: string; id: string }): string {
  return Buffer.from(
    JSON.stringify({ date: row.date, createdAt: row.createdAtText, id: row.id }),
  ).toString('base64url')
}

function decodeCursor(value: string) {
  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
  } catch {
    throw new HttpError(400, 'INVALID_CURSOR', 'Invalid cursor')
  }
  return transactionCursorSchema.parse(parsed)
}

async function findTransactionWithRelations(userId: string, id: string) {
  const [row] = await db
    .select({
      ...getTableColumns(transactions),
      categoryName: categories.name,
      accountName: accounts.name,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(accounts, eq(transactions.accountId, accounts.id))
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .limit(1)

  return row ?? null
}

transactionsRouter.get('/', async (req, res) => {
  const userId = req.auth!.user.id
  const filters = transactionFiltersSchema.parse(req.query)
  // A custom window replaces `range`; a missing end stays open.
  const { start, end } = filters.from || filters.to
    ? {
        start: filters.from ?? dateWindow('all').start,
        end: filters.to ?? dateWindow('all').end,
      }
    : dateWindow(filters.range)

  const baseConditions: SQL[] = [
    eq(transactions.userId, userId),
    gte(transactions.date, start),
    lte(transactions.date, end),
  ]

  if (filters.search) {
    baseConditions.push(ilike(transactions.description, `%${filters.search}%`))
  }
  if (filters.accountId) baseConditions.push(eq(transactions.accountId, filters.accountId))
  if (filters.categoryId) {
    baseConditions.push(
      filters.withSubcategories
        ? or(
            eq(transactions.categoryId, filters.categoryId),
            inArray(
              transactions.categoryId,
              db
                .select({ id: subcategories.id })
                .from(subcategories)
                .where(and(
                  eq(subcategories.userId, userId),
                  eq(subcategories.parentId, filters.categoryId),
                )),
            ),
          )!
        : eq(transactions.categoryId, filters.categoryId),
    )
  }

  const pageConditions = [...baseConditions]
  if (filters.cursor) {
    const cursor = decodeCursor(filters.cursor)
    pageConditions.push(
      or(
        lt(transactions.date, cursor.date),
        and(
          eq(transactions.date, cursor.date),
          // Compare at Postgres timestamp precision, not JavaScript's
          // millisecond precision, so a page boundary cannot skip a row.
          sql`${transactions.createdAt} < ${cursor.createdAt}::timestamptz`,
        ),
        and(
          eq(transactions.date, cursor.date),
          sql`${transactions.createdAt} = ${cursor.createdAt}::timestamptz`,
          lt(transactions.id, cursor.id),
        ),
      )!,
    )
  }

  const [rows, summaryRows] = await Promise.all([
    db
      .select({
        ...getTableColumns(transactions),
        categoryName: categories.name,
        accountName: accounts.name,
        createdAtText: sql<string>`${transactions.createdAt}::text`,
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .leftJoin(accounts, eq(transactions.accountId, accounts.id))
      .where(and(...pageConditions))
      .orderBy(
        desc(transactions.date),
        desc(transactions.createdAt),
        desc(transactions.id),
      )
      .limit(filters.limit + 1),

    (() => {
      // The rows still list transfers, so the count includes them; the totals
      // leave them out, as on the dashboard and in Insights, since they are
      // neither income nor spending.
      const notTransfer = sql`not ${transferCondition(transactions.categoryId, transactions.description)}`
      return db
        .select({
          income: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} else 0 end) filter (where ${notTransfer}), 0)::text`,
          expense: sql<string>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amount} else 0 end) filter (where ${notTransfer}), 0)::text`,
          net: sql<string>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} when ${transactions.type} = 'expense' then -${transactions.amount} else 0 end) filter (where ${notTransfer}), 0)::text`,
          count: sql<number>`count(*)::int`.mapWith(Number),
          transferCount: sql<number>`(count(*) filter (where not ${notTransfer}))::int`.mapWith(Number),
        })
        .from(transactions)
        .where(and(...baseConditions))
    })(),
  ])

  const page = rows.slice(0, filters.limit)
  const last = page.at(-1)
  const nextCursor = rows.length > filters.limit && last ? encodeCursor(last) : null
  const summary = summaryRows[0] ?? { income: '0.00', expense: '0.00', net: '0.00', count: 0, transferCount: 0 }

  res.json(
    parseResponse(transactionListResponseSchema, {
      items: page.map(transactionDto),
      nextCursor,
      summary,
    }),
  )
})

// Registered before `/:id` so `export` is not parsed as a transaction id.
transactionsRouter.get('/export', async (req, res) => {
  const userId = req.auth!.user.id
  const { month } = transactionExportQuerySchema.parse(req.query)
  const { start, end } = monthWindow(month)

  const rows = await db
    .select({
      date: transactions.date,
      type: transactions.type,
      amount: transactions.amount,
      description: transactions.description,
      categoryName: categories.name,
      accountName: accounts.name,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(accounts, eq(transactions.accountId, accounts.id))
    .where(and(
      eq(transactions.userId, userId),
      gte(transactions.date, start),
      lte(transactions.date, end),
    ))
    .orderBy(transactions.date, transactions.createdAt, transactions.id)

  const csv = toCsv([
    ['Date', 'Type', 'Category', 'Account', 'Description', 'Amount'],
    ...rows.map(row => [
      row.date,
      row.type,
      row.categoryName ?? '',
      row.accountName ?? '',
      row.description ?? '',
      row.type === 'expense' ? `-${row.amount}` : row.amount,
    ]),
  ])

  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="spendio-${month}.csv"`)
  res.setHeader('Cache-Control', 'no-store')
  // BOM so Excel opens UTF-8 text (category names, descriptions) correctly.
  res.send(`\uFEFF${csv}`)
})

transactionsRouter.get('/:id', async (req, res) => {
  const userId = req.auth!.user.id
  const id = z.string().uuid().parse(req.params.id)

  const row = await findTransactionWithRelations(userId, id)
  if (!row) throw notFound('Transaction')
  res.json(parseResponse(transactionDtoSchema, transactionDto(row)))
})

transactionsRouter.post('/', async (req, res) => {
  const userId = req.auth!.user.id
  const input = createTransactionSchema.parse(req.body)
  const row = await createTransaction(userId, input)
  res.status(201).json(parseResponse(transactionDtoSchema, row))
})

transactionsRouter.patch('/:id', async (req, res) => {
  const userId = req.auth!.user.id
  const id = z.string().uuid().parse(req.params.id)
  const input = updateTransactionSchema.parse(req.body)
  const row = await updateTransaction(userId, id, input)
  res.json(parseResponse(transactionDtoSchema, row))
})

transactionsRouter.delete('/:id', async (req, res) => {
  const userId = req.auth!.user.id
  const id = z.string().uuid().parse(req.params.id)

  await deleteTransaction(userId, id)
  res.status(204).end()
})
