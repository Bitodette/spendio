import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export function SuccessNotice({
  message,
  action,
  className,
}: {
  message: string | null
  /** One follow-up, such as Undo, at the end of the notice. */
  action?: { label: string; onClick: () => void; disabled?: boolean }
  className?: string
}) {
  if (!message) return null

  return (
    <div
      role="status"
      className={cn(
        'flex items-center gap-2 rounded-lg border border-income/25 bg-income-soft px-3 py-2 text-xs font-medium text-income',
        className,
      )}
    >
      <Check className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">{message}</span>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.disabled}
          className="-my-1 shrink-0 rounded-md px-2 py-1 font-bold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
