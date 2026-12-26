import { z } from 'zod'
import {
  cursorPaginationSchema,
  isoDateSchema,
  moneySchema,
  positiveMoneySchema,
  timestampSchema,
  txTypeSchema,
  uuidSchema,
} from './common.js'

export const dateRangeSchema = z.enum(['today', 'week', 'month', 'all'])

export const transactionDtoSchema = z.object({
  id: uuidSchema,
  userId: uuidSchema,
  accountId: uuidSchema,
  categoryId: uuidSchema.nullable(),
  type: txTypeSchema,
  amount: z.string(),
  description: z.string().nullable(),
  date: z.string(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  category: z.object({ name: z.string() }).nullable(),
  account: z.object({ name: z.string() }).nullable(),
})

export const transactionSummarySchema = z.object({
  income: moneySchema,
  expense: moneySchema,
  net: moneySchema,
  /** Every row the filters match across all pages, transfers included. */
  count: z.number().int().nonnegative(),
  /** How many of `count` are transfer rows (each transfer between two shown accounts is two rows). */
  transferCount: z.number().int().nonnegative(),
})

export const transactionListResponseSchema = z.object({
  items: z.array(transactionDtoSchema),
  nextCursor: z.string().nullable(),
  summary: transactionSummarySchema,
})

export const transactionFiltersSchema = cursorPaginationSchema.extend({
  range: dateRangeSchema.default('month'),
  search: z.string().trim().max(200).default(''),
  accountId: uuidSchema.optional(),
  categoryId: uuidSchema.optional(),
  /** A custom window, both ends inclusive. When either is given it replaces `range`. */
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  /**
   * With `categoryId`, also match transactions in its direct subcategories.
   * Query strings carry 'true' or 'false'; a boolean is accepted too.
   */
  withSubcategories: z
    .union([z.boolean(), z.enum(['true', 'false']).transform(value => value === 'true')])
    .optional(),
})

export const createTransactionSchema = z
  .object({
    accountId: uuidSchema,
    categoryId: uuidSchema.nullable().optional(),
    type: txTypeSchema,
    amount: positiveMoneySchema,
    description: z.string().trim().max(500).nullable().optional(),
    date: isoDateSchema,
  })
  .strict()

export const updateTransactionSchema = z
  .object({
    accountId: uuidSchema.optional(),
    categoryId: uuidSchema.nullable().optional(),
    type: txTypeSchema.optional(),
    amount: positiveMoneySchema.optional(),
    description: z.string().trim().max(500).nullable().optional(),
    date: isoDateSchema.optional(),
  })
  .strict()
  .refine(input => Object.keys(input).length > 0, {
    message: 'At least one field is required',
  })

/** `YYYY-MM` calendar month for the CSV export. */
export const transactionExportQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use the YYYY-MM month format'),
})

export const transactionCursorSchema = z.object({
  date: isoDateSchema,
  createdAt: z.string(),
  id: uuidSchema,
})

export type DateRange = z.infer<typeof dateRangeSchema>
export type TransactionDto = z.infer<typeof transactionDtoSchema>
export type TransactionSummary = z.infer<typeof transactionSummarySchema>
export type TransactionFilters = z.infer<typeof transactionFiltersSchema>
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>
export type TransactionExportQuery = z.infer<typeof transactionExportQuerySchema>
export type TransactionCursor = z.infer<typeof transactionCursorSchema>
