'use client'

import { useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { format, subMonths } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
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
      <DialogContent className="gap-0 p-0 sm:max-w-sm">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12 text-left sm:px-6">
          <DialogTitle className="text-lg font-semibold">Export CSV</DialogTitle>
          <DialogDescription>
            Download every transaction in a month as a spreadsheet file.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-5 px-5 py-5 sm:px-6"
          onSubmit={event => {
            event.preventDefault()
            download.mutate(month)
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="export-month" className="text-sm font-medium">Month</Label>
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger id="export-month" className="h-10 w-full">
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

          <DialogFooter className="-mx-5 -mb-5 mt-1 flex-row justify-end gap-2 rounded-b-2xl border-t bg-muted/30 px-5 py-4 sm:-mx-6 sm:px-6">
            <Button type="button" variant="outline" className="h-9" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="h-9 gap-2" disabled={download.isPending}>
              <Download className="h-3.5 w-3.5" />
              {download.isPending ? 'Preparing...' : 'Download'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
