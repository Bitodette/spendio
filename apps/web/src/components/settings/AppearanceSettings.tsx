'use client'

import { useId, useState, type ReactNode } from 'react'
import { Check, Monitor, Moon, RotateCcw, Sun } from 'lucide-react'
import { useAppearance } from '@/components/appearance'
import { BalanceCard } from '@/components/dashboard/BalanceCard'
import { CategoryGlyph } from '@/components/category-glyph'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  ACCENT_PRESETS,
  DEFAULT_APPEARANCE,
  accentHex,
  isCustomAccent,
  sameAppearance,
  type Appearance,
} from '@/lib/appearance'
import { cn } from '@/lib/utils'

function Group({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl bg-card p-4 shadow-card sm:p-5">
      <legend className="float-left w-full text-base font-extrabold tracking-tight text-foreground">{legend}</legend>
      {hint && <p className="clear-left pt-0.5 text-sm text-muted-foreground">{hint}</p>}
      <div className="clear-left pt-4">{children}</div>
    </fieldset>
  )
}

/** A native radio styled as a tile; arrow keys move between options in a group. */
function Option<T extends string>({
  name, value, checked, onChange, children, className,
}: {
  name: string
  value: T
  checked: boolean
  onChange: (value: T) => void
  children: ReactNode
  className?: string
}) {
  return (
    <label
      className={cn(
        'relative flex min-h-11 cursor-pointer touch-manipulation flex-col rounded-xl bg-secondary p-3 text-sm ring-inset transition-colors',
        'hover:bg-muted has-checked:bg-accent has-checked:text-accent-foreground has-checked:ring-2 has-checked:ring-primary',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      {children}
      {checked && (
        <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
    </label>
  )
}

/** A colour swatch as a native radio: a round chip with its name under it. */
function Swatch({
  name, checked, label, color, children,
}: {
  name?: string
  checked: boolean
  label: string
  color: string
  children: ReactNode
}) {
  return (
    <label
      className="group flex cursor-pointer touch-manipulation flex-col items-center gap-1.5 text-[0.8125rem] font-semibold text-muted-foreground has-checked:text-foreground"
      data-name={name}
    >
      <span
        className={cn(
          'relative flex size-12 items-center justify-center rounded-full ring-offset-2 ring-offset-card transition-shadow',
          'group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-4 group-has-focus-visible:outline-ring',
          checked && 'ring-2 ring-foreground',
        )}
        style={{ background: color }}
      >
        {children}
        {checked && <Check className="pointer-events-none absolute size-5 text-white drop-shadow" strokeWidth={3} aria-hidden="true" />}
      </span>
      {label}
    </label>
  )
}

const MODES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Match device', icon: Monitor },
] as const

const CORNERS = [
  { value: 'sharp', label: 'Sharp', radius: '4px' },
  { value: 'soft', label: 'Soft', radius: '10px' },
  { value: 'round', label: 'Round', radius: '18px' },
] as const

const DENSITIES = [
  { value: 'comfortable', label: 'Comfortable', hint: 'More room between rows', gap: 'gap-1.5' },
  { value: 'compact', label: 'Compact', hint: 'Fits more on the screen', gap: 'gap-0.5' },
] as const

const FONTS = [
  { value: 'standard', label: 'Standard', family: 'var(--font-manrope)', sample: 'Manrope' },
  { value: 'legible', label: 'Easier to read', family: 'var(--font-atkinson)', sample: 'Atkinson Hyperlegible' },
] as const

function SyncMessage({ status, signedOutCopy }: { status: string; signedOutCopy?: boolean }) {
  if (signedOutCopy) return null
  const text = {
    idle: 'Changes apply right away and are saved to your account.',
    saving: 'Saving to your account…',
    saved: 'Saved to your account. Your other devices pick this up next time you open Spendio.',
    error: 'Couldn’t save to your account, so these settings apply on this device only. Check your connection and change any setting to try again.',
  }[status]
  return (
    <p role="status" className={cn('text-sm', status === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
      {text}
    </p>
  )
}

export function AppearanceSettings() {
  const { appearance, update, reset, syncStatus } = useAppearance()
  const uid = useId()
  const customValue = isCustomAccent(appearance.accent) ? appearance.accent : accentHex(appearance.accent)
  const [hexDraft, setHexDraft] = useState<string | null>(null)
  const set = <K extends keyof Appearance>(key: K) => (value: Appearance[K]) => update({ [key]: value } as Partial<Appearance>)

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
      <Preview />
      <div className="space-y-4 lg:col-start-1 lg:row-start-1">
        <Group legend="Colour mode">
          <div className="grid grid-cols-3 gap-2">
            {MODES.map(mode => (
              <Option key={mode.value} name={`${uid}-mode`} value={mode.value} checked={appearance.mode === mode.value} onChange={set('mode')} className="items-center text-center">
                <mode.icon className="mb-2 size-5" />
                <span className="font-semibold">{mode.label}</span>
              </Option>
            ))}
          </div>
        </Group>

        <Group legend="Accent colour" hint="Colours buttons, the selected tab and anything you can act on.">
          <div className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-7">
            {ACCENT_PRESETS.map(preset => (
              <Swatch key={preset.id} checked={appearance.accent === preset.id} label={preset.name} color={preset.hex}>
                <input
                  type="radio"
                  name={`${uid}-accent`}
                  value={preset.id}
                  checked={appearance.accent === preset.id}
                  onChange={() => update({ accent: preset.id })}
                  className="sr-only"
                />
              </Swatch>
            ))}
            <Swatch
              checked={isCustomAccent(appearance.accent)}
              label="Your own"
              color={isCustomAccent(appearance.accent) ? appearance.accent : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)'}
            >
              <input
                type="color"
                value={customValue}
                onChange={event => {
                  setHexDraft(null)
                  update({ accent: event.target.value.toLowerCase() as Appearance['accent'] })
                }}
                className="absolute inset-0 size-full cursor-pointer rounded-full opacity-0"
                aria-label="Pick your own accent colour"
              />
            </Swatch>
          </div>
          {isCustomAccent(appearance.accent) && (
            <div className="mt-4 flex max-w-xs items-center gap-3">
              <label htmlFor={`${uid}-hex`} className="shrink-0 text-sm text-muted-foreground">Hex code</label>
              <Input
                id={`${uid}-hex`}
                value={hexDraft ?? appearance.accent}
                maxLength={7}
                spellCheck={false}
                className="font-medium uppercase tabular-nums"
                onChange={event => {
                  const value = event.target.value.trim()
                  setHexDraft(value)
                  if (/^#[0-9a-f]{6}$/i.test(value)) update({ accent: value.toLowerCase() as Appearance['accent'] })
                }}
                onBlur={() => setHexDraft(null)}
              />
            </div>
          )}
        </Group>

        <Group legend="Corners">
          <div className="grid grid-cols-3 gap-2">
            {CORNERS.map(corner => (
              <Option key={corner.value} name={`${uid}-corners`} value={corner.value} checked={appearance.corners === corner.value} onChange={set('corners')} className="items-center text-center">
                <span
                  aria-hidden="true"
                  className="mb-2 block h-7 w-11 border-2 border-b-0 border-l-0 border-current opacity-70"
                  style={{ borderTopRightRadius: corner.radius }}
                />
                <span className="font-semibold">{corner.label}</span>
              </Option>
            ))}
          </div>
        </Group>

        <Group legend="Density">
          <div className="grid grid-cols-2 gap-2">
            {DENSITIES.map(density => (
              <Option key={density.value} name={`${uid}-density`} value={density.value} checked={appearance.density === density.value} onChange={set('density')}>
                <span aria-hidden="true" className={cn('mb-3 flex w-14 flex-col', density.gap)}>
                  {[0, 1, 2].map(i => <span key={i} className="h-1 rounded-full bg-current opacity-35" />)}
                </span>
                <span className="font-semibold">{density.label}</span>
                <span className="text-[0.8125rem] opacity-75">{density.hint}</span>
              </Option>
            ))}
          </div>
        </Group>

        <Group legend="Font">
          <div className="grid grid-cols-2 gap-2">
            {FONTS.map(font => (
              <Option key={font.value} name={`${uid}-font`} value={font.value} checked={appearance.font === font.value} onChange={set('font')}>
                <span className="mb-1 truncate text-xl font-extrabold tabular-nums sm:text-2xl" style={{ fontFamily: font.family }} aria-hidden="true">
                  Rp1.250.000
                </span>
                <span className="font-semibold">{font.label}</span>
                <span className="text-[0.8125rem] opacity-75" style={{ fontFamily: font.family }}>{font.sample}</span>
              </Option>
            ))}
          </div>
        </Group>

        <div className="flex flex-col gap-3 px-1 pt-2 sm:flex-row sm:items-center sm:justify-between">
          <SyncMessage status={syncStatus} />
          <Button
            variant="outline"
            onClick={reset}
            disabled={sameAppearance(appearance, DEFAULT_APPEARANCE)}
            className="shrink-0 gap-2"
          >
            <RotateCcw className="size-4" /> Reset to default
          </Button>
        </div>
      </div>

    </div>
  )
}

/** A small live sample of the app, drawn with the same tokens the settings change. */
function Preview() {
  return (
    <aside aria-label="Preview" className="order-last space-y-3 lg:order-none lg:sticky lg:top-10 lg:col-start-2 lg:self-start">
      <p className="px-1 text-sm font-semibold text-muted-foreground">Preview</p>
      <BalanceCard
        total={8_900_000}
        income={8_000_000}
        expense={1_100_000}
        periodLabel="December 2026"
        hidden={false}
        footnote="Sample figures"
        className="p-4 sm:p-5 [&_[data-money]]:text-[2rem]"
      />
      <div className="overflow-hidden rounded-2xl bg-card shadow-card">
        {[
          { name: 'Lunch', meta: 'Eating out, BCA', amount: '−Rp75.000', type: 'expense' as const, category: 'Food' },
          { name: 'Salary', meta: 'Salary, BCA', amount: '+Rp8.000.000', type: 'income' as const, category: 'Salary' },
        ].map(row => (
          <div key={row.name} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
            <CategoryGlyph name={row.category} type={row.type} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.9375rem] font-semibold">{row.name}</p>
              <p className="truncate text-[0.8125rem] text-muted-foreground">{row.meta}</p>
            </div>
            <p className={cn('shrink-0 text-[0.9375rem] font-bold tabular-nums', row.type === 'income' ? 'text-income' : 'text-foreground')}>
              {row.amount}
            </p>
          </div>
        ))}
      </div>
      <div className="hidden gap-2 sm:flex">
        <Button tabIndex={-1} className="flex-1">Add transaction</Button>
        <Button tabIndex={-1} variant="outline" className="flex-1">Transfer</Button>
      </div>
    </aside>
  )
}
