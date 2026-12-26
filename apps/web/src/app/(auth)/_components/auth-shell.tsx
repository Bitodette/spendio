import Link from 'next/link'
import { BrandMark } from '@/components/brand-mark'

/**
 * The frame both auth pages share. From 1024px it splits in two: the form on
 * the card surface (about 44%), and the sample month on the page ground.
 * Below 1024px the form leads and a short sample month follows it.
 */
export function AuthShell({
  evidence,
  compactEvidence,
  footer,
  children,
}: {
  /** The sample month shown beside the form from 1024px; hidden below. */
  evidence?: React.ReactNode
  /** The short sample month under the form below 1024px; hidden from 1024px. */
  compactEvidence?: React.ReactNode
  /** Sits at the foot of the form column, under a hairline. */
  footer?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-dvh bg-card">
      <div className="flex w-full flex-col bg-card px-5 sm:px-10 lg:w-[44%] lg:shrink-0 lg:border-r lg:border-border lg:px-12 xl:px-16">
        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col">
          <header className="pt-4 sm:pt-8">
            <Link
              href="/"
              aria-label="Spendio home"
              className="-ml-1 inline-flex min-h-11 items-center rounded-lg px-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/35"
            >
              <BrandMark size="lg" />
            </Link>
          </header>
          <main className="flex flex-col pt-8 pb-10 sm:py-12 lg:flex-1 lg:justify-center">{children}</main>
          {compactEvidence && (
            <aside aria-label="Sample month" className="mb-8 rounded-3xl bg-background p-4 sm:p-5 lg:hidden">
              {compactEvidence}
            </aside>
          )}
          {footer && <footer className="mt-auto pb-6 sm:pb-8">{footer}</footer>}
        </div>
      </div>

      <aside
        aria-label="Sample month"
        className="hidden min-w-0 flex-1 items-center bg-background px-12 py-14 lg:flex xl:px-20"
      >
        {evidence && <div className="mx-auto w-full max-w-[680px]">{evidence}</div>}
      </aside>
    </div>
  )
}
