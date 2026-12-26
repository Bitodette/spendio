'use client'

import { useState, type ComponentProps } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api/client'
import { authClient } from '@/lib/auth-client'

/** Whether this build offers the shared demo account (set at build time). */
export const DEMO_ENABLED = process.env.NEXT_PUBLIC_DEMO_ENABLED === 'true'

type TryDemoButtonProps = {
  size?: ComponentProps<typeof Button>['size']
  className?: string
  /** Label for the demo button. Without the demo it always reads "Create account". */
  label?: string
}

/**
 * The public pages' primary action: signs into the shared sample account and
 * opens the dashboard where the demo is enabled (`NEXT_PUBLIC_DEMO_ENABLED`),
 * and links to sign-up where it is not.
 */
export function TryDemoButton(props: TryDemoButtonProps) {
  return DEMO_ENABLED ? <DemoButton {...props} /> : <CreateAccountLink {...props} />
}

function CreateAccountLink({ size = 'lg', className }: TryDemoButtonProps) {
  return (
    <Button asChild size={size} className={className}>
      <Link href="/register" data-primary-action>Create account</Link>
    </Button>
  )
}

function DemoButton({ size = 'lg', className, label = 'Try the demo' }: TryDemoButtonProps) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  const openDemo = async () => {
    setFailed(false)
    setPending(true)
    try {
      // The API sets the session cookie; nothing secret comes back.
      await apiFetch<{ ok: true }>('/api/v1/demo/session', { method: 'POST' })
    } catch {
      setFailed(true)
      setPending(false)
      return
    }
    // Same session refresh Better Auth runs after its own sign-in.
    authClient.$store.notify('$sessionSignal')
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <>
      <Button
        type="button"
        size={size}
        className={className}
        onClick={openDemo}
        disabled={pending}
        data-primary-action
      >
        {pending ? (
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
            />
            Opening the demo…
          </span>
        ) : label}
      </Button>
      {failed && (
        <p role="alert" className="mt-2 w-full text-sm text-destructive">
          The demo isn&apos;t available right now.{' '}
          <Link href="/register" className="font-medium underline underline-offset-4">
            Create an account
          </Link>{' '}
          instead.
        </p>
      )}
    </>
  )
}
