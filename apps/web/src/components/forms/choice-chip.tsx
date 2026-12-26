import { cn } from '@/lib/utils'

/** A one-tap choice; only one in its group is pressed at a time. */
export function ChoiceChip({
  selected, onSelect, color, muted, children, className, ...props
}: {
  selected: boolean
  onSelect: () => void
  color?: string | null
  muted?: boolean
  children: React.ReactNode
} & Omit<React.ComponentProps<'button'>, 'onClick' | 'onSelect' | 'color' | 'children'>) {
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
        className,
      )}
      {...props}
    >
      {color && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
      {children}
    </button>
  )
}
