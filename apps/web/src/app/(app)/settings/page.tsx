import type { Metadata } from 'next'
import { AppearanceSettings } from '@/components/settings/AppearanceSettings'

export const metadata: Metadata = {
  title: 'Appearance - Spendio',
}

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl">Appearance</h1>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">
          Choose how Spendio looks for you. Your choices follow your account to every device.
        </p>
      </header>
      <AppearanceSettings />
    </div>
  )
}
