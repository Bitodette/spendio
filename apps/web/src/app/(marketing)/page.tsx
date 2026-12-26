import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { BrandMark } from '@/components/brand-mark'
import { MonthReportHero } from './_components/month-report-hero'
import { AccountsSum } from './_components/accounts-sum'
import { OnePurchase } from './_components/one-purchase'
import { MakeItYours } from './_components/make-it-yours'
import { MadeForIndonesia } from './_components/made-for-indonesia'
import { Closing } from './_components/closing'
import { SiteFooter } from './_components/site-footer'

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex h-16 w-full max-w-[1680px] items-center justify-between px-5 sm:h-20 sm:px-8 lg:px-16">
        <Link href="/" aria-label="Spendio home" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <BrandMark size="lg" />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-3" aria-label="Account">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-bold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Sign in
          </Link>
          <Button asChild variant="outline" className="hidden sm:inline-flex">
            <Link href="/register">Create account</Link>
          </Button>
        </nav>
      </header>
      <main>
        <MonthReportHero />
        <AccountsSum />
        <OnePurchase />
        <MakeItYours />
        <MadeForIndonesia />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  )
}
