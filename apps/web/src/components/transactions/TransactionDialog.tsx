'use client'

import { useEffect } from 'react'
import { Controller } from 'react-hook-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { createTransactionSchema, type CreateTransactionInput } from '@spendio/shared'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogForm, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { ErrorNotice } from '@/components/ui/error-notice'
import { FieldError } from '@/components/ui/field-error'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyInput } from '@/components/ui/money-input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/lib/auth'
import { useZodForm } from '@/lib/forms'
import { cn } from '@/lib/utils'
import { invalidateTransactionQueries } from '@/lib/query-invalidation'
import { markSavedTransaction } from '@/lib/last-saved'
import {
  createTransaction, updateTransaction,
  type AccountOption, type Transaction,
} from '@/lib/api/transactions'
import type { CategoryRef, TxType } from '@/types/database'

interface TransactionFormValues {
  accountId: string
  categoryId: string | null
  type: TxType
  amount: string
  description: string | null
  date: string
}

function toFormValues(transaction: Transaction | null, defaultAccountId: string): TransactionFormValues {
  if (!transaction) {
    return {
      accountId: defaultAccountId,
      categoryId: null,
      type: 'expense',
      amount: '',
      description: null,
      date: format(new Date(), 'yyyy-MM-dd'),
    }
  }

  return {
    accountId: transaction.account_id,
    categoryId: transaction.category_id,
    type: transaction.type,
    amount: String(transaction.amount),
    description: transaction.description,
    date: transaction.date,
  }
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: Transaction | null
  accounts: AccountOption[]
  categories: Array<CategoryRef & { color?: string | null }>
}

export function TransactionDialog({ open, onOpenChange, editing, accounts, categories }: Props) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const defaultAccountId = accounts[0]?.id ?? ''

  const form = useZodForm<TransactionFormValues, CreateTransactionInput>(createTransactionSchema, {
    defaultValues: toFormValues(editing, defaultAccountId),
  })
  const { register, control, handleSubmit, reset, setValue, watch, formState: { errors } } = form
  const type = watch('type')

  useEffect(() => {
    if (open) reset(toFormValues(editing, defaultAccountId))
  }, [open, editing, defaultAccountId, reset])

  const parents = categories.filter(c => c.type === type && c.parent_id === null)
  const children = categories.filter(c => c.type === type && c.parent_id !== null)
  const orphanChildren = children.filter(c => !parents.some(parent => parent.id === c.parent_id))

  const saveMutation = useMutation({
    mutationFn: async (payload: CreateTransactionInput) => {
      if (editing) {
        await updateTransaction(editing.id, payload)
        return editing.id
      }
      return createTransaction(payload)
    },
    onSuccess: async id => {
      onOpenChange(false)
      markSavedTransaction(queryClient, id)
      await invalidateTransactionQueries(queryClient)
    },
  })

  const submit = (values: CreateTransactionInput) => {
    if (!user) return
    saveMutation.mutate(values)
  }

  const close = (next: boolean) => {
    onOpenChange(next)
    if (!next) saveMutation.reset()
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit transaction' : 'New transaction'}</DialogTitle>
          <DialogDescription className="sr-only">
            Record money spent or received, with the account, category, and date.
          </DialogDescription>
        </DialogHeader>
        <DialogForm onSubmit={handleSubmit(submit)}>
          <DialogBody className="space-y-5">
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Tabs
                  value={field.value}
                  onValueChange={value => {
                    field.onChange(value)
                    setValue('categoryId', null)
                  }}
                >
                  <TabsList className="w-full">
                    <TabsTrigger value="expense" className="flex-1">Expense</TabsTrigger>
                    <TabsTrigger value="income" className="flex-1">Income</TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            />

            <div className="space-y-2">
              <Label htmlFor="amount" className="text-sm font-medium">Amount</Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-xl font-bold text-muted-foreground">
                  Rp
                </span>
                <Controller
                  control={control}
                  name="amount"
                  render={({ field }) => (
                    <MoneyInput
                      id="amount"
                      className="h-16 rounded-2xl pl-14 text-[1.875rem] font-extrabold tracking-tight tabular-nums sm:h-16 sm:text-[1.875rem]"
                      placeholder="0"
                      // New entries start at the amount, so the number pad opens straight away.
                      autoFocus={!editing}
                      enterKeyHint="next"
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

            <div className="space-y-2">
              <p id="account-label" className="text-sm font-medium">Account</p>
              <Controller
                control={control}
                name="accountId"
                render={({ field }) => (
                  <div role="group" aria-labelledby="account-label" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6">
                    {accounts.map(a => (
                      <Chip key={a.id} selected={field.value === a.id} onSelect={() => field.onChange(a.id)}>
                        {a.name}
                      </Chip>
                    ))}
                  </div>
                )}
              />
              <FieldError error={errors.accountId} />
            </div>

            <div className="space-y-2">
              <p id="category-label" className="text-sm font-medium">Category</p>
              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => (
                  <div role="group" aria-labelledby="category-label" className="flex flex-wrap gap-2">
                    {[...parents.flatMap(parent => [parent, ...children.filter(child => child.parent_id === parent.id)]), ...orphanChildren].map(category => (
                      <Chip
                        key={category.id}
                        selected={field.value === category.id}
                        onSelect={() => field.onChange(field.value === category.id ? null : category.id)}
                        color={category.color ?? parents.find(p => p.id === category.parent_id)?.color ?? null}
                      >
                        {category.name}
                      </Chip>
                    ))}
                    <Chip selected={field.value === null} onSelect={() => field.onChange(null)} muted>
                      Uncategorized
                    </Chip>
                  </div>
                )}
              />
            </div>

            <div className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label htmlFor="date" className="text-sm font-medium">Date</Label>
                <Input
                  id="date"
                  type="date"
                  aria-invalid={Boolean(errors.date)}
                  {...register('date')}
                />
                <FieldError error={errors.date} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-medium">
                  Description <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Controller
                  control={control}
                  name="description"
                  render={({ field }) => (
                    <Input
                      id="description"
                      placeholder="e.g. Lunch"
                      value={field.value ?? ''}
                      onChange={event => field.onChange(event.target.value || null)}
                      onBlur={field.onBlur}
                      name={field.name}
                    />
                  )}
                />
              </div>
            </div>

            <ErrorNotice error={saveMutation.error} className="text-xs" />

          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending
                ? 'Saving...'
                : editing
                  ? 'Save changes'
                  : 'Add transaction'}
            </Button>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  )
}

/** A one-tap choice; only one in its group is pressed at a time. */
function Chip({
  selected, onSelect, color, muted, children,
}: {
  selected: boolean
  onSelect: () => void
  color?: string | null
  muted?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        'inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-2 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors sm:min-h-10',
        selected
          ? 'border-primary bg-accent text-accent-foreground'
          : 'border-border bg-card text-foreground hover:bg-muted',
        muted && !selected && 'text-muted-foreground',
      )}
    >
      {color && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
      {children}
    </button>
  )
}
