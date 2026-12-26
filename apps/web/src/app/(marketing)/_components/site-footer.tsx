import Link from 'next/link'
import { BrandMark } from '@/components/brand-mark'

const LINK = 'rounded-md font-bold text-foreground underline-offset-4 hover:underline'

/** A quiet foot: the wordmark, the two ways in, and what Spendio is in one line. */
export function SiteFooter() {
  const year = new Date().getFullYear()
  return (
    <footer className="mx-auto w-full max-w-[1680px] px-5 sm:px-8 lg:px-16">
      <div className="flex flex-col gap-5 border-t border-border py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:py-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
          <Link href="/" aria-label="Spendio home" className="w-fit rounded-md">
            <BrandMark size="sm" />
          </Link>
          <p className="text-muted-foreground">Manual entry, your own numbers.</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <nav aria-label="Footer" className="flex gap-6">
            <Link href="/login" className={LINK}>Sign in</Link>
            <Link href="/register" className={LINK}>Create account</Link>
          </nav>
          <p className="text-muted-foreground tabular-nums">&copy; {year} Spendio</p>
        </div>
      </div>
    </footer>
  )
}
