'use client'

import Link from 'next/link'
import type { ComponentProps } from 'react'
import { CircleAlert, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TryDemoButton, DEMO_ENABLED } from '@/components/try-demo-button'
import { cn } from '@/lib/utils'

/** The page heading and its one-line sub. */
export function AuthHeading({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl lg:text-[2rem]">
        {title}
      </h1>
      <p className="mt-2 text-[0.9375rem] text-muted-foreground">{sub}</p>
    </div>
  )
}

/** A sign-in or sign-up failure, read out as soon as it appears. */
export function FormError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mb-5 flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm font-medium text-[color-mix(in_oklab,var(--destructive)_78%,var(--foreground))] dark:bg-destructive/15 dark:text-destructive"
    >
      <CircleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  )
}

/** The submit label, or a spinner with the in-progress label while it runs. */
export function SubmitLabel({ loading, idle, busy }: { loading: boolean; idle: string; busy: string }) {
  if (!loading) return <>{idle}</>
  return (
    <>
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      {busy}
    </>
  )
}

/** A password field with a show/hide toggle inside it. */
export function PasswordInput({
  visible,
  onToggleVisible,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, 'type'> & { visible: boolean; onToggleVisible: () => void }) {
  return (
    <div className="relative">
      <Input type={visible ? 'text' : 'password'} className={cn('pr-12', className)} {...props} />
      <button
        type="button"
        onClick={onToggleVisible}
        className="absolute top-1/2 right-0.5 flex size-11 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground sm:size-10"
        aria-label={visible ? 'Hide password' : 'Show password'}
        tabIndex={-1}
      >
        {visible ? <EyeOff className="size-[1.125rem]" /> : <Eye className="size-[1.125rem]" />}
      </button>
    </div>
  )
}

/** A hairline with "or" across it, between email and Google. */
export function OrDivider() {
  return (
    <div className="my-5 flex items-center gap-3 text-[0.8125rem] text-muted-foreground" aria-hidden="true">
      <span className="h-px flex-1 bg-border" />
      or
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}

export function GoogleButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <Button type="button" variant="outline" size="lg" className="w-full gap-2.5" onClick={onClick} disabled={disabled}>
      <svg className="size-[1.125rem]" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
      </svg>
      Continue with Google
    </Button>
  )
}

/** "New to Spendio? Create an account": the way to the other auth page, in bold ink. */
export function SwitchLink({ prompt, href, children }: { prompt: string; href: string; children: React.ReactNode }) {
  return (
    <p className="mt-6 flex flex-wrap items-center justify-center gap-x-1.5 text-sm text-muted-foreground">
      {prompt}
      <Link
        href={href}
        className="-mx-1 inline-flex min-h-11 items-center rounded-md px-1 font-bold text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/35"
      >
        {children}
      </Link>
    </p>
  )
}

/**
 * The demo, offered as the quiet way in. On the auth pages it wears the
 * outline look, so the submit stays the page's one accent button.
 */
const DEMO_AS_OUTLINE =
  'shrink-0 border-input bg-card text-foreground hover:bg-muted hover:text-foreground active:bg-muted dark:hover:bg-muted'

/**
 * Without the demo, TryDemoButton turns into "Create account", which would
 * repeat the switch link (and point sign-up at itself), so the row stays out.
 */

export function DemoRow() {
  if (!DEMO_ENABLED) return null
  return (
    // Wraps so the button's own "demo isn't available" alert can take a full line.
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-5">
      <p className="text-sm font-medium text-muted-foreground">Or look around first</p>
      <TryDemoButton size="lg" label="Try the demo" className={DEMO_AS_OUTLINE} />
    </div>
  )
}
