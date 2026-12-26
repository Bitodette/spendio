'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthShell } from '../_components/auth-shell'
import {
  AuthHeading, DemoRow, FormError, GoogleButton, OrDivider, PasswordInput, SubmitLabel, SwitchLink,
} from '../_components/form-parts'
import { SampleMonthEvidence } from '../_components/sample-month-evidence'

export default function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { signIn, signInWithGoogle } = useAuth()
  const callbackUrl = searchParams.get('callbackUrl') || '/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await signIn(email, password)
    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      router.push(callbackUrl)
      router.refresh()
    }
  }

  const handleGoogleSignIn = async () => {
    setError('')
    setLoading(true)
    const { error } = await signInWithGoogle()
    if (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  return (
    <AuthShell
      evidence={<SampleMonthEvidence card="calendar" />}
      compactEvidence={<SampleMonthEvidence card="calendar" compact />}
      footer={<DemoRow />}
    >
      <AuthHeading title="Welcome back" sub="Pick up where you left off." />

      <div className="mt-8">
        {error && <FormError message={error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@email.com"
              required
              disabled={loading}
              autoComplete="email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              visible={showPassword}
              onToggleVisible={() => setShowPassword(!showPassword)}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              disabled={loading}
              autoComplete="current-password"
            />
          </div>

          <Button type="submit" size="lg" className="mt-2 w-full" disabled={loading}>
            <SubmitLabel loading={loading} idle="Sign in" busy="Signing in…" />
          </Button>
        </form>

        <OrDivider />
        <GoogleButton onClick={handleGoogleSignIn} disabled={loading} />
      </div>

      <SwitchLink prompt="New to Spendio?" href="/register">Create an account</SwitchLink>
    </AuthShell>
  )
}
