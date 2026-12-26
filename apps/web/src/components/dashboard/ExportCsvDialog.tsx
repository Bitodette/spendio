'use client'

import { useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { format, subMonths } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogForm, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { ErrorNotice } from '@/components/ui/error-notice'
import { Label } from '@/components/ui/label'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { downloadTransactionsCsv } from '@/lib/api/transactions'

const MONTHS_TO_OFFER = 24

export function ExportCsvDialog({
  open,
  onOpenChange,
  now,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  now: Date
}) {
  const months = useMemo(
    () => Array.from({ length: MONTHS_TO_OFFER }, (_, i) => {
      const date = subMonths(now, i)
      return {
        value: format(date, 'yyyy-MM'),
        label: format(date, 'MMMM yyyy', { locale: idLocale }),
      }
    }),
    [now],
  )
  const [month, setMonth] = useState(months[0].value)

  const download = useMutation({
    mutationFn: downloadTransactionsCsv,
    onSuccess: () => onOpenChange(false),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) download.reset()
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Export CSV</DialogTitle>
          <DialogDescription>
            Download every transaction in a month as a spreadsheet file.
          </DialogDescription>
        </DialogHeader>

        <DialogForm
          onSubmit={event => {
            event.preventDefault()
            download.mutate(month)
          }}
        >
          <DialogBody className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="export-month" className="text-sm font-medium">Month</Label>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger id="export-month" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {months.map(option => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <ErrorNotice error={download.error} className="text-xs" />

          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="gap-2" disabled={download.isPending}>
              <Download className="h-3.5 w-3.5" />
              {download.isPending ? 'Preparing...' : 'Download'}
            </Button>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  )
}
