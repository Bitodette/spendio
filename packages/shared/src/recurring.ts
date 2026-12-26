import { z } from 'zod'
import {
  frequencySchema,
  isoDateSchema,
  positiveMoneySchema,
  timestampSchema,
  txTypeSchema,
  uuidSchema,
} from './common.js'
import { transactionDtoSchema } from './transactions.js'

export const recurringDtoSchema = z.object({
  id: uuidSchema,
  userId: uuidSchema,
  accountId: uuidSchema,
  categoryId: uuidSchema.nullable(),
  type: txTypeSchema,
  amount: z.string(),
  description: z.string().nullable(),
  frequency: frequencySchema,
  nextDate: z.string(),
  isActive: z.boolean(),
  totalInstallments: z.number().int().nullable(),
  paidInstallments: z.number().int(),
  /** The most recent payment of this bill, if any was recorded through Pay. */
  lastPayment: z
    .object({
      transactionId: uuidSchema,
      date: z.string(),
      amount: z.string(),
      dueDate: z.string(),
    })
    .nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
})

export const recurringListResponseSchema = z.array(recurringDtoSchema)

/** Installment plans (paylater): how many payments in total. Null = no end. */
const totalInstallmentsSchema = z.number().int().min(1, 'At least 1 installment').max(360)
/** Payments already made before the plan was recorded in Spendio. */
const paidInstallmentsSchema = z.number().int().min(0).max(360)

export const createRecurringSchema = z
  .object({
    accountId: uuidSchema,
    categoryId: uuidSchema.nullable().optional(),
    type: txTypeSchema,
    amount: positiveMoneySchema,
    description: z.string().trim().max(500).nullable().optional(),
    frequency: frequencySchema,
    nextDate: isoDateSchema,
    totalInstallments: totalInstallmentsSchema.nullable().optional(),
    paidInstallments: paidInstallmentsSchema.optional(),
  })
  .strict()
  .refine(
    input => input.totalInstallments == null || (input.paidInstallments ?? 0) <= input.totalInstallments,
    { message: 'Paid installments cannot exceed the total', path: ['paidInstallments'] },
  )

export const updateRecurringSchema = z
  .object({
    accountId: uuidSchema.optional(),
    categoryId: uuidSchema.nullable().optional(),
    type: txTypeSchema.optional(),
    amount: positiveMoneySchema.optional(),
    description: z.string().trim().max(500).nullable().optional(),
    frequency: frequencySchema.optional(),
    nextDate: isoDateSchema.optional(),
    isActive: z.boolean().optional(),
    totalInstallments: totalInstallmentsSchema.nullable().optional(),
    paidInstallments: paidInstallmentsSchema.optional(),
  })
  .strict()
  .refine(input => Object.keys(input).length > 0, {
    message: 'At least one field is required',
  })

/**
 * Pays (or, for income, receives) the bill due on `dueDate`. `dueDate` must be
 * the rule's current due date, so a repeated request cannot settle the next
 * period by accident. Amount, account and date default to the rule and today.
 */
export const payRecurringSchema = z
  .object({
    dueDate: isoDateSchema,
    amount: positiveMoneySchema.optional(),
    accountId: uuidSchema.optional(),
    date: isoDateSchema.optional(),
  })
  .strict()

/** Moves past the bill due on `dueDate` without recording a transaction. */
export const skipRecurringSchema = z
  .object({
    dueDate: isoDateSchema,
  })
  .strict()

export const postRecurringResponseSchema = z.object({
  recurring: recurringDtoSchema,
  transaction: transactionDtoSchema,
})

export type RecurringDto = z.infer<typeof recurringDtoSchema>
export type CreateRecurringInput = z.infer<typeof createRecurringSchema>
export type UpdateRecurringInput = z.infer<typeof updateRecurringSchema>
export type PostRecurringResponse = z.infer<typeof postRecurringResponseSchema>
export type PayRecurringInput = z.infer<typeof payRecurringSchema>
export type SkipRecurringInput = z.infer<typeof skipRecurringSchema>
