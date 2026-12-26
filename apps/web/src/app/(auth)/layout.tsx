import { Suspense } from 'react'
import { AuthProviders } from '@/components/providers'
import { AuthShell } from './_components/auth-shell'

/** While a page waits on its search params: the same frame, empty, so nothing jumps when the form lands. */
function AuthFallback() {
  return (
    <AuthShell>
      <p role="status" className="sr-only">Loading</p>
    </AuthShell>
  )
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProviders>
      <Suspense fallback={<AuthFallback />}>{children}</Suspense>
    </AuthProviders>
  )
}
