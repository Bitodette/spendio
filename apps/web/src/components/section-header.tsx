import Link from 'next/link'
import { cn } from '@/lib/utils'

/** A section title that sits above its card, with an optional link on the right. */
export function SectionHeader({
  id, title, description, href, linkLabel, className,
}: {
  id?: string
  title: string
  description?: React.ReactNode
  href?: string
  linkLabel?: string
  className?: string
}) {
  return (
    <div className={cn('mb-1.5 flex min-h-11 items-center justify-between gap-4 px-1', className)}>
      <div className="min-w-0">
        <h2 id={id} className="text-lg font-extrabold tracking-tight text-foreground">{title}</h2>
        {description && <p className="truncate text-sm tabular-nums text-muted-foreground">{description}</p>}
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className="-mr-2 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm font-bold text-primary hover:underline"
        >
          {linkLabel}
        </Link>
      )}
    </div>
  )
}
