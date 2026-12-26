'use client'

import { useEffect, useMemo } from 'react'
import { Controller } from 'react-hook-form'
import { z } from 'zod'
import { isoDateSchema, positiveMoneySchema, uuidSchema } from '@spendio/shared'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogForm, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { ErrorNotice } from '@/components/ui/error-notice'
import { FieldError } from '@/components/ui/field-error'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyInput } from '@/components/ui/money-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useZodForm } from '@/lib/forms'
import { billStatus, billStatusLabel, payVerb, todayIso } from '@/lib/bills'
import type { AccountOptionRow } from '@/lib/api/accounts'
import type { RecurringRow } from '@/lib/api/recurring'

interface PayFormValues {
  amount: string
  accountId: string
  date: string
}

export interface PayFormOutput {
  amount: string
  accountId: string
  date: string
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  bill: RecurringRow | null
  title: string
  accounts: AccountOptionRow[]
  onSubmit: (values: PayFormOutput) => void
  isPending: boolean
  error: unknown
}

/**
 * Confirms one payment of a bill (or one receipt of expected income). The
 * amount, account and date start from the rule and today, and can be changed
 * for bills that vary, such as electricity.
 */
export function PayBillDialog({ open, onOpenChange, bill, title, accounts, onSubmit, isPending, error }: Props) {
  const today = todayIso()
  const schema = useMemo(
    () =>
      z
        .object({ amount: positiveMoneySchema, accountId: uuidSchema, date: isoDateSchema })
        .refine(values => values.date <= today, {
          message: 'The date can’t be in the future',
          path: ['date'],
        }),
    [today],
  )
  const form = useZodForm<PayFormValues, PayFormOutput>(schema, {
    defaultValues: { amount: '', accountId: '', date: today },
  })
  const { control, register, handleSubmit, reset, formState: { errors } } = form

  useEffect(() => {
    if (open && bill) reset({ amount: String(bill.amount), accountId: bill.account_id, date: todayIso() })
  }, [open, bill, reset])

  if (!bill) return null

  const income = bill.type === 'income'
  const verb = payVerb(bill)
  const status = billStatus(bill, today)
  const early = status.state === 'soon' || status.state === 'later'
  const description = [
    `${billStatusLabel(bill, status)}${early ? (income ? ', received early' : ', paying early') : ''}.`,
    bill.total_installments !== null
      ? `Installment ${bill.paid_installments + 1} of ${bill.total_installments}.`
      : null,
  ].filter(Boolean).join(' ')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{verb} {title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <DialogForm onSubmit={handleSubmit(values => onSubmit(values))}>
          <DialogBody className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="pay-amount" className="text-sm font-medium">Amount</Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                  Rp
                </span>
                <Controller
                  control={control}
                  name="amount"
                  render={({ field }) => (
                    <MoneyInput
                      id="pay-amount"
                      className="h-11 pl-9 text-lg font-semibold tabular-nums"
                      placeholder="0"
                      value={field.value}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      name={field.name}
                      aria-invalid={Boolean(errors.amount)}
                    />
                  )}
                />
              </div>
              <FieldError error={errors.amount} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="pay-account" className="text-sm font-medium">
                  {income ? 'Into' : 'From'}
                </Label>
                <Controller
                  control={control}
                  name="accountId"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="pay-account" className="w-full" aria-invalid={Boolean(errors.accountId)}>
                        <SelectValue placeholder="Select account" />
                      </SelectTrigger>
                      <SelectContent position="popper" sideOffset={4}>
                        {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError error={errors.accountId} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="pay-date" className="text-sm font-medium">
                  {income ? 'Received on' : 'Paid on'}
                </Label>
                <Input
                  id="pay-date"
                  type="date"
                  max={today}
                  aria-invalid={Boolean(errors.date)}
                  {...register('date')}
                />
                <FieldError error={errors.date} />
              </div>
            </div>

            <ErrorNotice error={error} className="text-xs" />
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving…' : income ? 'Mark as received' : 'Mark as paid'}
            </Button>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  )
}
