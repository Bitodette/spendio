import { cn } from '@/lib/utils'

const SIZES = { sm: 'text-xl', md: 'text-[1.375rem]', lg: 'text-[1.625rem]' } as const

/**
 * The Spendio wordmark: the name in lowercase Manrope ExtraBold, ended by one
 * square in the person's accent colour, like the sentences the app writes.
 * The square is sized in em, so it scales with the name.
 */
export function BrandMark({ size = 'md', className }: { size?: keyof typeof SIZES; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-baseline leading-none font-extrabold tracking-[-0.035em] text-foreground',
        SIZES[size],
        className,
      )}
    >
      spendio
      <span aria-hidden="true" className="ml-[0.06em] inline-block size-[0.2em] rounded-[0.055em] bg-primary" />
    </span>
  )
}
