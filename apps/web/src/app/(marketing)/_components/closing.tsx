import Link from 'next/link'
import { TryDemoButton } from '@/components/try-demo-button'
import { Button } from '@/components/ui/button'

// Without the demo, TryDemoButton itself reads "Create account", so the second action becomes Sign in.
const DEMO_ENABLED = process.env.NEXT_PUBLIC_DEMO_ENABLED === 'true'

/** The close, in the hero's voice: one sentence, then the two ways in. */
export function Closing() {
  return (
    <section
      id="start"
      aria-labelledby="start-title"
      className="mx-auto w-full max-w-[1680px] scroll-mt-20 px-5 py-16 sm:px-8 sm:py-24 lg:px-16"
    >
      <div className="grid gap-8 border-t border-border pt-12 sm:pt-16 lg:grid-cols-12 lg:items-end lg:gap-x-8">
        <h2
          id="start-title"
          className="text-[2.5rem] leading-[1.02] font-extrabold tracking-[-0.035em] text-foreground sm:text-6xl lg:col-span-8 lg:text-[4.5rem]"
        >
          Your December could read like this.
        </h2>
        <div className="lg:col-span-4 lg:pb-2">
          <p className="max-w-[38ch] text-lg text-muted-foreground">
            {DEMO_ENABLED
              ? 'Look around a sample account first, or start your own from today’s balances.'
              : 'Add your accounts, start from today’s balances, and log as you go.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <TryDemoButton className="w-full sm:w-auto" />
            <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
              {DEMO_ENABLED ? <Link href="/register">Create account</Link> : <Link href="/login">Sign in</Link>}
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">Free to use. No credit card required.</p>
        </div>
      </div>
    </section>
  )
}
