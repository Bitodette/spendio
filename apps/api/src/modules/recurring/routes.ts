import { Router } from 'express'
import { and, asc, desc, eq, gte, inArray, isNotNull, lte } from 'drizzle-orm'
import { z } from 'zod'
import {
  createRecurringSchema,
  payRecurringSchema,
  postRecurringResponseSchema,
  recurringDtoSchema,
  recurringListResponseSchema,
  recurringPaymentsQuerySchema,
  recurringPaymentsResponseSchema,
  skipRecurringSchema,
  updateRecurringSchema,
} from '@spendio/shared'
import { parseResponse } from '../../lib/response.js'
import { db } from '../../db/client.js'
import { accounts, recurringTransactions, transactions, type RecurringTransaction } from '../../db/schema.js'
import { requireAuth } from '../../auth/middleware.js'
import { todayIso } from '../../lib/dates.js'
import { iso } from '../../lib/dto.js'
import { conflict, notFound, unprocessable } from '../../lib/http-error.js'
import {
  assertCategoryForType,
  createTransactionRecord,
  lockAccounts,
} from '../transactions/service.js'
import { planPayment, planSkip } from './billing.js'

export const recurringRouter = Router()
recurringRouter.use(requireAuth)

type RecurringExecutor = Parameters<Parameters<typeof db.transaction>[0]>[0]

async function assertAccount(tx: RecurringExecutor, userId: string, accountId: string): Promise<void> {
  const [row] = await tx
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.id, accountId)))
    .limit(1)

  if (!row) throw notFound('Account')
}

interface LastPayment {
  transactionId: string
  date: string
  amount: string
  dueDate: string
}

/** The latest payment of each rule, by the due date it settled. */
async function lastPayments(
  executor: typeof db | RecurringExecutor,
  userId: string,
  ruleIds: string[],
): Promise<Map<string, LastPayment>> {
  if (ruleIds.length === 0) return new Map()
  const rows = await executor
    .selectDistinctOn([transactions.recurringId], {
      recurringId: transactions.recurringId,
      transactionId: transactions.id,
      date: transactions.date,
      amount: transactions.amount,
      dueDate: transactions.recurringDueDate,
    })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), inArray(transactions.recurringId, ruleIds)))
    .orderBy(transactions.recurringId, desc(transactions.recurringDueDate), desc(transactions.createdAt))

  const payments = new Map<string, LastPayment>()
  for (const row of rows) {
    if (!row.recurringId || !row.dueDate) continue
    payments.set(row.recurringId, {
      transactionId: row.transactionId,
      date: row.date,
      amount: row.amount,
      dueDate: row.dueDate,
    })
  }
  return payments
}

async function lockRule(tx: RecurringExecutor, userId: string, id: string): Promise<RecurringTransaction> {
  const [rule] = await tx
    .select()
    .from(recurringTransactions)
    .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, id)))
    .limit(1)
    .for('update')

  if (!rule) throw notFound('Recurring transaction')
  return rule
}

function toRecurringDto(row: RecurringTransaction, lastPayment: LastPayment | null = null) {
  return {
    id: row.id,
    userId: row.userId,
    accountId: row.accountId,
    categoryId: row.categoryId,
    type: row.type,
    amount: row.amount,
    description: row.description,
    frequency: row.frequency,
    nextDate: row.nextDate,
    isActive: row.isActive,
    totalInstallments: row.totalInstallments,
    paidInstallments: row.paidInstallments,
    lastPayment,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  }
}

recurringRouter.get('/', async (req, res) => {
  const userId = req.auth!.user.id
  const rows = await db
    .select()
    .from(recurringTransactions)
    .where(eq(recurringTransactions.userId, userId))
    .orderBy(asc(recurringTransactions.nextDate))

  const payments = await lastPayments(db, userId, rows.map(row => row.id))
  res.json(
    parseResponse(
      recurringListResponseSchema,
      rows.map(row => toRecurringDto(row, payments.get(row.id) ?? null)),
    ),
  )
})

/**
 * Bill payments whose due date falls in [from, to], for the Recurring page's
 * month calendar. Declared before `/:id` so "payments" is not read as an id.
 */
recurringRouter.get('/payments', async (req, res) => {
  const userId = req.auth!.user.id
  const range = recurringPaymentsQuerySchema.parse(req.query)

  const rows = await db
    .select({
      transactionId: transactions.id,
      recurringId: transactions.recurringId,
      accountId: transactions.accountId,
      type: transactions.type,
      amount: transactions.amount,
      date: transactions.date,
      dueDate: transactions.recurringDueDate,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        isNotNull(transactions.recurringId),
        gte(transactions.recurringDueDate, range.from),
        lte(transactions.recurringDueDate, range.to),
      ),
    )
    .orderBy(asc(transactions.recurringDueDate), asc(transactions.createdAt))

  res.json(parseResponse(recurringPaymentsResponseSchema, rows))
})

recurringRouter.get('/:id', async (req, res) => {
  const userId = req.auth!.user.id
  const id = z.string().uuid().parse(req.params.id)

  const [row] = await db
    .select()
    .from(recurringTransactions)
    .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, id)))
    .limit(1)

  if (!row) throw notFound('Recurring transaction')
  const payments = await lastPayments(db, userId, [row.id])
  res.json(parseResponse(recurringDtoSchema, toRecurringDto(row, payments.get(row.id) ?? null)))
})

recurringRouter.post('/', async (req, res) => {
  const userId = req.auth!.user.id
  const input = createRecurringSchema.parse(req.body)

  const row = await db.transaction(async tx => {
    await assertAccount(tx, userId, input.accountId)
    await assertCategoryForType(tx, userId, input.categoryId ?? null, input.type)

    const [created] = await tx
      .insert(recurringTransactions)
      .values({
        userId,
        accountId: input.accountId,
        categoryId: input.categoryId ?? null,
        type: input.type,
        amount: input.amount,
        description: input.description ?? null,
        frequency: input.frequency,
        nextDate: input.nextDate,
        totalInstallments: input.totalInstallments ?? null,
        paidInstallments: input.totalInstallments == null ? 0 : (input.paidInstallments ?? 0),
        isActive:
          input.totalInstallments == null || (input.paidInstallments ?? 0) < input.totalInstallments,
      })
      .returning()
    return created
  })

  res.status(201).json(parseResponse(recurringDtoSchema, toRecurringDto(row)))
})

recurringRouter.patch('/:id', async (req, res) => {
  const userId = req.auth!.user.id
  const id = z.string().uuid().parse(req.params.id)
  const input = updateRecurringSchema.parse(req.body)

  const row = await db.transaction(async tx => {
    const [existing] = await tx
      .select()
      .from(recurringTransactions)
      .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, id)))
      .limit(1)

    if (!existing) throw notFound('Recurring transaction')

    const nextAccountId = input.accountId ?? existing.accountId
    const nextCategoryId =
      input.categoryId === undefined ? existing.categoryId : input.categoryId
    const nextType = input.type ?? existing.type

    await assertAccount(tx, userId, nextAccountId)
    await assertCategoryForType(tx, userId, nextCategoryId, nextType)

    // Installment plans: a finished plan is paused and cannot be resumed until
    // its total is raised.
    const nextTotal =
      input.totalInstallments === undefined ? existing.totalInstallments : input.totalInstallments
    const nextPaid = nextTotal === null ? 0 : (input.paidInstallments ?? existing.paidInstallments)
    let nextIsActive = input.isActive
    if (nextTotal !== null) {
      if (nextPaid > nextTotal) {
        throw unprocessable('INSTALLMENTS_INVALID', 'Paid installments cannot exceed the total')
      }
      if (nextPaid >= nextTotal) {
        if (input.isActive === true) {
          throw conflict('INSTALLMENTS_COMPLETE', 'This installment plan is already paid off')
        }
        nextIsActive = false
      }
    }

    const changes = Object.fromEntries(
      Object.entries({
        accountId: input.accountId,
        categoryId: input.categoryId,
        type: input.type,
        amount: input.amount,
        description: input.description,
        frequency: input.frequency,
        nextDate: input.nextDate,
        isActive: nextIsActive,
        totalInstallments: input.totalInstallments,
        paidInstallments:
          input.totalInstallments === undefined && input.paidInstallments === undefined
            ? undefined
            : nextPaid,
      }).filter(([, value]) => value !== undefined),
    )

    const [updated] = await tx
      .update(recurringTransactions)
      .set(changes)
      .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, id)))
      .returning()
    return updated
  })

  const payments = await lastPayments(db, userId, [row.id])
  res.json(parseResponse(recurringDtoSchema, toRecurringDto(row, payments.get(row.id) ?? null)))
})

recurringRouter.delete('/:id', async (req, res) => {
  const userId = req.auth!.user.id
  const id = z.string().uuid().parse(req.params.id)

  const [row] = await db
    .delete(recurringTransactions)
    .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, id)))
    .returning({ id: recurringTransactions.id })

  if (!row) throw notFound('Recurring transaction')
  res.status(204).end()
})

/**
 * Pays one bill (receives it, for income): records the transaction on the
 * account, changes the balance and moves the rule to its next due date, all
 * in one database transaction. Bills can be paid early or late; nothing is
 * recorded until the person does this.
 */
recurringRouter.post('/:id/pay', async (req, res) => {
  const userId = req.auth!.user.id
  const id = z.string().uuid().parse(req.params.id)
  const input = payRecurringSchema.parse(req.body ?? {})

  const result = await db.transaction(async tx => {
    const rule = await lockRule(tx, userId, id)
    const plan = planPayment(rule, input, todayIso())

    await lockAccounts(tx, userId, [plan.transaction.accountId])
    await assertCategoryForType(tx, userId, rule.categoryId, rule.type)
    const transaction = await createTransactionRecord(tx, userId, plan.transaction)

    const [updated] = await tx
      .update(recurringTransactions)
      .set(plan.rule)
      .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, rule.id)))
      .returning()

    return { updated, transaction, dueDate: plan.transaction.recurringDueDate }
  })

  res.json(
    parseResponse(postRecurringResponseSchema, {
      recurring: toRecurringDto(result.updated, {
        transactionId: result.transaction.id,
        date: result.transaction.date,
        amount: result.transaction.amount,
        dueDate: result.dueDate,
      }),
      transaction: result.transaction,
    }),
  )
})

/** Moves past one due date without recording a transaction (not for installments). */
recurringRouter.post('/:id/skip', async (req, res) => {
  const userId = req.auth!.user.id
  const id = z.string().uuid().parse(req.params.id)
  const input = skipRecurringSchema.parse(req.body ?? {})

  const updated = await db.transaction(async tx => {
    const rule = await lockRule(tx, userId, id)
    const change = planSkip(rule, input.dueDate)

    const [row] = await tx
      .update(recurringTransactions)
      .set(change)
      .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.id, rule.id)))
      .returning()
    return row
  })

  const payments = await lastPayments(db, userId, [updated.id])
  res.json(parseResponse(recurringDtoSchema, toRecurringDto(updated, payments.get(updated.id) ?? null)))
})
