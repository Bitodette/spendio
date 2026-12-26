'use client'

import { useId, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { Check, Moon, Sun } from 'lucide-react'
import { BrandMark } from '@/components/brand-mark'
import { CategoryGlyph } from '@/components/category-glyph'
import { BalanceCard } from '@/components/dashboard/BalanceCard'
import { ACCENT_PRESETS, type AccentPreset, type Corners } from '@/lib/appearance'
import { LATEST_MONTH, SAMPLE_ACCOUNTS, SAMPLE_MONTHS } from '@/lib/sample-year'
import { cn } from '@/lib/utils'

type Mode = 'light' | 'dark'

/*
 * A working Appearance demo, scoped to this section. It never touches <html>,
 * localStorage or the API: the preview re-themes through tokens set on its own
 * wrapper.
 *
 * Why the wrapper sets so much: globals.css derives --background, --card,
 * --foreground, --muted-foreground, --border and the rest on :root only, and
 * custom properties inherit as computed values. A `dark` class on a wrapper
 * changes --paper and --surface there, but --card and --foreground keep the
 * page's values. So an explicit mode restates the palette and the derived
 * tokens on the wrapper, with the same values and formulas as globals.css.
 */
const PALETTE: Record<Mode, Record<string, string>> = {
  light: {
    '--paper': '#f3f5f8', '--surface': '#ffffff', '--raised': '#ffffff', '--ink': '#0f172a', '--ink-soft': '#5b6577',
    '--rule': '#e4e8ee', '--rule-strong': '#d0d7e1', '--income': '#147a3a', '--destructive': '#dc2626',
    '--card-shadow': '0 1px 2px rgb(15 23 42 / 0.04), 0 8px 24px -14px rgb(15 23 42 / 0.22)',
    '--accent': 'color-mix(in oklab, var(--primary) 9%, var(--surface))',
    '--accent-foreground': 'color-mix(in oklab, var(--primary) 75%, var(--ink))',
    '--secondary': 'color-mix(in oklab, var(--ink) 5%, var(--surface))',
    '--muted': 'color-mix(in oklab, var(--ink) 4%, var(--surface))',
    '--income-soft': 'color-mix(in oklab, var(--income) 10%, var(--surface))',
    colorScheme: 'light',
  },
  dark: {
    '--paper': '#0b1220', '--surface': '#121a2b', '--raised': '#172137', '--ink': '#e7ecf3', '--ink-soft': '#97a3b6',
    '--rule': '#222e45', '--rule-strong': '#2e3c58', '--income': '#4ade80', '--destructive': '#f87171',
    '--card-shadow': '0 0 0 1px var(--rule)',
    '--accent': 'color-mix(in oklab, var(--primary) 16%, var(--surface))',
    '--accent-foreground': 'color-mix(in oklab, var(--primary) 70%, var(--ink))',
    '--secondary': 'color-mix(in oklab, var(--ink) 5%, var(--surface))',
    '--muted': 'color-mix(in oklab, var(--ink) 4%, var(--surface))',
    '--income-soft': 'color-mix(in oklab, var(--income) 14%, var(--surface))',
    colorScheme: 'dark',
  },
}

/** The tokens globals.css derives from the palette, restated so they resolve on the wrapper. */
const DERIVED: Record<string, string> = {
  '--background': 'var(--paper)',
  '--foreground': 'var(--ink)',
  '--card': 'var(--surface)',
  '--card-foreground': 'var(--ink)',
  '--popover': 'var(--raised)',
  '--popover-foreground': 'var(--ink)',
  '--secondary-foreground': 'var(--ink)',
  '--muted-foreground': 'var(--ink-soft)',
  '--border': 'var(--rule)',
  '--input': 'var(--rule-strong)',
  // Tailwind's theme aliases, read by the ink() chart steps.
  '--color-foreground': 'var(--ink)',
  '--color-card': 'var(--surface)',
}

/** Each preset's dark-mode partner and the text colour on each, as in globals.css. */
const DARK_PARTNER: Record<AccentPreset, string> = {
  green: '#4ade80', blue: '#60a5fa', red: '#f87171', purple: '#a78bfa', brown: '#fbbf24', grey: '#94a3b8',
}
const CONTRAST = { light: '#ffffff', dark: '#0b1220' }

/*
 * Until a mode is picked, the preview follows the page's mode, so a dark page
 * never flashes a light preview: only the accent tokens are set, in both modes,
 * and the page's `dark` class picks between them.
 */
const FOLLOW_PAGE = cn(
  '[--primary:var(--pv-brand)] [--primary-foreground:var(--pv-brand-contrast)]',
  'dark:[--primary:var(--pv-brand-dark)] dark:[--primary-foreground:var(--pv-brand-dark-contrast)]',
  '[--accent:color-mix(in_oklab,var(--primary)_9%,var(--card))]',
  'dark:[--accent:color-mix(in_oklab,var(--primary)_16%,var(--card))]',
  '[--accent-foreground:color-mix(in_oklab,var(--primary)_75%,var(--foreground))]',
  'dark:[--accent-foreground:color-mix(in_oklab,var(--primary)_70%,var(--foreground))]',
  '[--ring:var(--primary)]',
)

const RADIUS: Record<Corners, string> = { sharp: '0.3rem', soft: '0.75rem', round: '0.95rem' }

const MODES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const

const CORNERS = [
  { value: 'sharp', label: 'Sharp', radius: '4px' },
  { value: 'soft', label: 'Soft', radius: '10px' },
  { value: 'round', label: 'Round', radius: '18px' },
] as const

function subscribeToPageMode(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

function usePageDark() {
  return useSyncExternalStore(
    subscribeToPageMode,
    () => document.documentElement.classList.contains('dark'),
    () => false,
  )
}

function themeFor(mode: Mode | null, accent: AccentPreset, corners: Corners): { style: CSSProperties; className: string } {
  const light = ACCENT_PRESETS.find(preset => preset.id === accent)!.hex
  const dark = DARK_PARTNER[accent]
  const brand = {
    '--pv-brand': light,
    '--pv-brand-contrast': CONTRAST.light,
    '--pv-brand-dark': dark,
    '--pv-brand-dark-contrast': CONTRAST.dark,
    '--radius': RADIUS[corners],
  }
  if (mode === null) return { style: brand as CSSProperties, className: FOLLOW_PAGE }
  const style = {
    ...brand,
    ...PALETTE[mode],
    ...DERIVED,
    '--primary': mode === 'dark' ? dark : light,
    '--primary-foreground': CONTRAST[mode],
    '--ring': 'var(--primary)',
  }
  return { style: style as CSSProperties, className: mode === 'dark' ? 'dark' : '' }
}

/** "Make it look like yours": mode, accent and corners, tried out on a small piece of the app. */
export function MakeItYours() {
  const uid = useId()
  const pageDark = usePageDark()
  const [mode, setMode] = useState<Mode | null>(null)
  const [accent, setAccent] = useState<AccentPreset>('green')
  const [corners, setCorners] = useState<Corners>('soft')
  const shownMode: Mode = mode ?? (pageDark ? 'dark' : 'light')
  const theme = themeFor(mode, accent, corners)

  return (
    <section
      id="appearance"
      aria-labelledby="appearance-title"
      className="mx-auto w-full max-w-[1680px] scroll-mt-20 px-5 py-16 sm:px-8 sm:py-24 lg:px-16"
    >
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-x-8">
        <div className="lg:col-span-5">
          <h2
            id="appearance-title"
            className="text-3xl leading-[1.05] font-extrabold tracking-[-0.035em] text-foreground sm:text-5xl"
          >
            Make it look like yours.
          </h2>
          <p className="mt-4 max-w-[38ch] text-lg text-muted-foreground">
            Pick light or dark, your own accent colour and how round the corners are. The whole app follows.
          </p>

          <div className="mt-8 space-y-6 sm:mt-10">
            <Group legend="Colour mode">
              <div className="grid max-w-xs grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
                {MODES.map(option => (
                  <Segment
                    key={option.value}
                    name={`${uid}-mode`}
                    checked={shownMode === option.value}
                    onChange={() => setMode(option.value)}
                  >
                    <option.icon aria-hidden="true" className="size-4" />
                    {option.label}
                  </Segment>
                ))}
              </div>
            </Group>

            <Group legend="Accent colour">
              <div className="grid max-w-md grid-cols-6 gap-1 sm:gap-3">
                {ACCENT_PRESETS.map(preset => (
                  <label
                    key={preset.id}
                    className="group flex min-w-0 cursor-pointer touch-manipulation flex-col items-center gap-1.5 text-xs font-semibold text-muted-foreground has-checked:text-foreground sm:text-[0.8125rem]"
                  >
                    <input
                      type="radio"
                      name={`${uid}-accent`}
                      value={preset.id}
                      checked={accent === preset.id}
                      onChange={() => setAccent(preset.id)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        'relative flex size-10 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-shadow sm:size-11',
                        'group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-4 group-has-focus-visible:outline-ring',
                        accent === preset.id && 'ring-2 ring-foreground',
                      )}
                      style={{ background: preset.hex }}
                    >
                      {accent === preset.id && <Check className="size-5 text-white" strokeWidth={3} />}
                    </span>
                    {preset.name}
                  </label>
                ))}
              </div>
            </Group>

            <Group legend="Corners">
              <div className="grid max-w-sm grid-cols-3 gap-1 rounded-xl bg-secondary p-1">
                {CORNERS.map(option => (
                  <Segment
                    key={option.value}
                    name={`${uid}-corners`}
                    checked={corners === option.value}
                    onChange={() => setCorners(option.value)}
                  >
                    <span
                      aria-hidden="true"
                      className="block size-3.5 border-2 border-b-0 border-l-0 border-current opacity-70"
                      style={{ borderTopRightRadius: option.radius }}
                    />
                    {option.label}
                  </Segment>
                ))}
              </div>
            </Group>
          </div>

          <p className="mt-8 max-w-[46ch] text-[0.9375rem] leading-relaxed text-muted-foreground sm:mt-10">
            Everyone sets their own look in Appearance settings, and it follows their account to their other devices.
            Compact spacing and an easier-to-read font are in there too.
          </p>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 lg:self-center">
          <div
            role="group"
            aria-label="Preview of the app with these settings, sample figures"
            style={theme.style}
            className={cn(
              theme.className,
              'rounded-[calc(var(--radius)*2.6)] border border-border bg-background p-2.5 text-foreground transition-[background-color,border-radius] duration-200 sm:p-5 lg:p-6',
            )}
          >
            <Preview />
          </div>
        </div>
      </div>
    </section>
  )
}

function Group({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-[0.9375rem] font-bold text-foreground">{legend}</legend>
      {children}
    </fieldset>
  )
}

/** A native radio set as one segment of a segmented control. */
function Segment({
  name, checked, onChange, children,
}: {
  name: string
  checked: boolean
  onChange: () => void
  children: ReactNode
}) {
  return (
    <label
      className={cn(
        'flex h-10 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
        checked ? 'bg-card text-foreground shadow-card' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  )
}

const ROWS = [
  { name: 'Nasi padang', meta: 'Makan di Luar, GoPay', amount: '\u2212Rp 32.000', type: 'expense' as const, category: 'Makan di Luar', color: '#f97316', selected: true },
  { name: 'GoRide', meta: 'Ojek Online, GoPay', amount: '\u2212Rp 18.000', type: 'expense' as const, category: 'Ojek', color: '#0891b2', selected: false },
  { name: 'Gaji Desember', meta: 'Gaji, BCA', amount: '+Rp 12.500.000', type: 'income' as const, category: 'Gaji', color: '#16a34a', selected: false },
]

/** A small piece of the app drawn only with tokens, so it takes whatever the wrapper sets. */
function Preview() {
  const month = SAMPLE_MONTHS[LATEST_MONTH]
  const total = SAMPLE_ACCOUNTS.reduce((sum, account) => sum + account.amount, 0)
  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex items-center justify-between px-1">
        <BrandMark size="sm" />
        <span
          aria-hidden="true"
          className="flex size-8 items-center justify-center rounded-full bg-accent text-[0.8125rem] font-bold text-accent-foreground"
        >
          A
        </span>
      </div>
      <BalanceCard
        total={total}
        income={month.income}
        expense={month.expense}
        periodLabel={`${month.name} 2026`}
        hidden={false}
        footnote={`${month.name} 2026, sample figures`}
        className="p-4 sm:p-6 [&_[data-money]]:text-[clamp(1.75rem,7vw,2.5rem)] [&_dd]:text-[0.9375rem] sm:[&_dd]:text-[1.0625rem]"
      />
      <ul className="overflow-hidden rounded-2xl bg-card shadow-card">
        {ROWS.map(row => (
          <li
            key={row.name}
            className={cn(
              'flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0',
              row.selected && 'bg-accent',
            )}
          >
            <CategoryGlyph name={row.category} type={row.type} color={row.color} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.9375rem] font-semibold text-foreground">{row.name}</p>
              <p className="truncate text-[0.8125rem] text-muted-foreground">{row.meta}</p>
            </div>
            <p
              className={cn(
                'shrink-0 text-[0.9375rem] font-bold tabular-nums',
                row.type === 'income' ? 'text-income' : 'text-foreground',
              )}
            >
              {row.amount}
            </p>
          </li>
        ))}
      </ul>
      <span
        aria-hidden="true"
        className="flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
      >
        Add transaction
      </span>
    </div>
  )
}
