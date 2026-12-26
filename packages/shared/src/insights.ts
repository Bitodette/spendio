import { z } from 'zod'
import { isoDateSchema, txTypeSchema, uuidSchema } from './common.js'

/**
 * Insights: aggregates for exploring one period of money, compared with the
 * period just before it (see `range.previousFrom`).
 *
 * Money is a decimal string, as in the dashboard. Transfers between accounts
 * (stored as an uncategorised expense/income pair whose description carries
 * " → " or " ← ") are left out of income, spending, categories, daily,
 * monthly, top lists and descriptions, and counted separately in
 * `totals.transfers`. They do count towards account balances.
 */
export const insightsQuerySchema = z
  .object({
    /** First day of the period, inclusive. */
    from: isoDateSchema,
    /** Last day of the period, inclusive. */
    to: isoDateSchema,
    /** Limit every figure to one account. */
    accountId: uuidSchema.optional(),
  })
  .refine(query => query.from <= query.to, {
    message: '`from` must be on or before `to`',
    path: ['from'],
  })

const moneyString = z.string()
const monthKey = z.string().regex(/^\d{4}-\d{2}$/)

const periodTotalsSchema = z.object({
  income: moneyString,
  expense: moneyString,
  /** Number of transactions, transfers excluded. */
  count: z.number().int().nonnegative(),
})

export const insightsResponseSchema = z.object({
  range: z.object({
    from: isoDateSchema,
    to: isoDateSchema,
    /**
     * Starts before `from`. Whole calendar months compare with the same
     * number of whole months before them; any other window with the same
     * number of days. While the period is running, both sides are cut to
     * `comparedDays` (1–25 Dec against 1–25 Nov).
     */
    previousFrom: isoDateSchema,
    previousTo: isoDateSchema,
    days: z.number().int().positive(),
    /** Days compared on each side: `days`, or the days so far while the period is running. */
    comparedDays: z.number().int().positive(),
    /** True while today falls inside the period and before its last day. */
    partial: z.boolean(),
  }),
  totals: z.object({
    current: periodTotalsSchema,
    previous: periodTotalsSchema,
    transfers: z.object({
      count: z.number().int().nonnegative(),
      /** Sum of the outgoing side of each transfer in the period, fee included. */
      amount: moneyString,
    }),
  }),
  /** One row per category (leaf level, as stored) and type with any activity in either period. `categoryId` null = uncategorised. */
  categories: z.array(
    z.object({
      categoryId: uuidSchema.nullable(),
      type: txTypeSchema,
      current: moneyString,
      previous: moneyString,
      count: z.number().int().nonnegative(),
    }),
  ),
  /** The 12 calendar months ending with the month of `to`, oldest first, zero-filled. */
  monthly: z.array(
    z.object({
      month: monthKey,
      income: moneyString,
      expense: moneyString,
    }),
  ),
  /** Spending per category for the 6 calendar months ending with the month of `to`; only non-zero rows. */
  categoryMonthly: z.array(
    z.object({
      month: monthKey,
      categoryId: uuidSchema.nullable(),
      expense: moneyString,
    }),
  ),
  /** Every day from `from` to `to`, oldest first, zero-filled. */
  daily: z.array(
    z.object({
      date: isoDateSchema,
      income: moneyString,
      expense: moneyString,
      count: z.number().int().nonnegative(),
    }),
  ),
  /** The 10 largest expenses in the period, largest first. */
  topTransactions: z.array(
    z.object({
      id: uuidSchema,
      date: isoDateSchema,
      description: z.string().nullable(),
      amount: moneyString,
      categoryId: uuidSchema.nullable(),
      accountId: uuidSchema,
    }),
  ),
  /**
   * Expenses grouped by description (trimmed, case-insensitive), the 10 most
   * frequent, ties broken by total. `label` is the most recent spelling;
   * `categoryId` the most used category in the group.
   */
  topDescriptions: z.array(
    z.object({
      label: z.string(),
      count: z.number().int().positive(),
      total: moneyString,
      categoryId: uuidSchema.nullable(),
    }),
  ),
  /**
   * Closing balance of each account at the end of each month in `monthly`
   * (for the current month: the balance now), reconstructed backwards from
   * the stored balance. Respects `accountId`.
   */
  accountHistory: z.array(
    z.object({
      accountId: uuidSchema,
      name: z.string(),
      color: z.string().nullable(),
      current: moneyString,
      points: z.array(z.object({ month: monthKey, balance: moneyString })),
    }),
  ),
})

export type InsightsQuery = z.infer<typeof insightsQuerySchema>
export type InsightsResponse = z.infer<typeof insightsResponseSchema>
