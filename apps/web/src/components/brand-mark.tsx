import { WalletIcon } from '@/components/wallet-icon'
import { cn } from '@/lib/utils'

/** The Spendio wordmark: the wallet glyph beside the name, never overlapping it. */
export function BrandMark({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <WalletIcon className={cn('shrink-0 text-primary', { sm: 'h-5 w-5', md: 'h-6 w-6', lg: 'h-7 w-7' }[size])} />
      <span className={cn('font-extrabold tracking-tight text-foreground', { sm: 'text-base', md: 'text-lg', lg: 'text-xl' }[size])}>
        Spendio
      </span>
    </span>
  )
}
