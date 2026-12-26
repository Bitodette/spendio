/**
 * Per-user appearance: colour mode, accent, corner radius, density and font.
 *
 * The chosen settings live in three places:
 * - attributes on <html> (`class="dark"`, `data-accent`, `data-corners`, ...),
 *   which globals.css turns into theme tokens;
 * - localStorage, read by an inline script in the root layout before the first
 *   paint so a reload never flashes the default theme;
 * - the API preference `appearance`, so the same settings follow the user to
 *   other devices.
 */

export const APPEARANCE_STORAGE_KEY = 'spendio:appearance'
export const APPEARANCE_PREFERENCE_KEY = 'appearance'

export type ColorMode = 'light' | 'dark' | 'system'
export type Corners = 'sharp' | 'soft' | 'round'
export type Density = 'comfortable' | 'compact'
export type FontChoice = 'standard' | 'legible'

/** Accent presets. Ids are stored in preferences, so they never change; the colours may. */
export const ACCENT_PRESETS = [
  { id: 'green', name: 'Green', hex: '#15803D' },
  { id: 'blue', name: 'Blue', hex: '#2563EB' },
  { id: 'red', name: 'Red', hex: '#DC2626' },
  { id: 'purple', name: 'Purple', hex: '#7C3AED' },
  { id: 'brown', name: 'Amber', hex: '#B45309' },
  { id: 'grey', name: 'Slate', hex: '#475569' },
] as const

export type AccentPreset = (typeof ACCENT_PRESETS)[number]['id']
/** A preset id, or a custom colour as #rrggbb. */
export type Accent = AccentPreset | `#${string}`

export interface Appearance {
  mode: ColorMode
  accent: Accent
  corners: Corners
  density: Density
  font: FontChoice
}

export const DEFAULT_APPEARANCE: Appearance = {
  mode: 'system',
  accent: 'green',
  corners: 'soft',
  density: 'comfortable',
  font: 'standard',
}

const MODES: readonly ColorMode[] = ['light', 'dark', 'system']
const CORNERS: readonly Corners[] = ['sharp', 'soft', 'round']
const DENSITIES: readonly Density[] = ['comfortable', 'compact']
const FONTS: readonly FontChoice[] = ['standard', 'legible']
const HEX_RE = /^#[0-9a-f]{6}$/i

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}

export function isPresetAccent(accent: string): accent is AccentPreset {
  return ACCENT_PRESETS.some(preset => preset.id === accent)
}

export function isCustomAccent(accent: string): accent is `#${string}` {
  return HEX_RE.test(accent)
}

/** Turns anything (stored JSON, API value) into a complete, valid Appearance. */
export function parseAppearance(input: unknown): Appearance {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const accent =
    typeof raw.accent === 'string' && (isPresetAccent(raw.accent) || isCustomAccent(raw.accent))
      ? (raw.accent.toLowerCase() as Accent)
      : DEFAULT_APPEARANCE.accent
  return {
    mode: pick(raw.mode, MODES, DEFAULT_APPEARANCE.mode),
    accent,
    corners: pick(raw.corners, CORNERS, DEFAULT_APPEARANCE.corners),
    density: pick(raw.density, DENSITIES, DEFAULT_APPEARANCE.density),
    font: pick(raw.font, FONTS, DEFAULT_APPEARANCE.font),
  }
}

export function sameAppearance(a: Appearance, b: Appearance): boolean {
  return a.mode === b.mode && a.accent === b.accent && a.corners === b.corners
    && a.density === b.density && a.font === b.font
}

export function accentHex(accent: Accent): string {
  return ACCENT_PRESETS.find(preset => preset.id === accent)?.hex ?? accent
}

function relativeLuminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

/** Mixes a colour toward white; dark mode uses the accent lifted by 30%. */
function lift(hex: string, amount = 0.3): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (c: number) => Math.round(c + (255 - c) * amount).toString(16).padStart(2, '0')
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`
}

/**
 * CSS tokens for a custom accent: the colour itself, its dark-mode lift, and a
 * readable text colour for each. Presets ship the same tokens in globals.css.
 */
export function customAccentTokens(hex: string): Record<string, string> {
  const dark = lift(hex)
  return {
    '--brand': hex,
    '--brand-contrast': relativeLuminance(hex) > 0.22 ? '#1E2A3A' : '#FFFFFF',
    '--brand-dark': dark,
    '--brand-dark-contrast': relativeLuminance(dark) > 0.19 ? '#0E141C' : '#FFFFFF',
  }
}

const CUSTOM_TOKEN_NAMES = ['--brand', '--brand-contrast', '--brand-dark', '--brand-dark-contrast']

export function prefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
}

/** Applies the settings to <html>. Mirrors APPEARANCE_INLINE_SCRIPT below. */
export function applyAppearance(appearance: Appearance, root: HTMLElement = document.documentElement): void {
  const dark = appearance.mode === 'dark' || (appearance.mode === 'system' && prefersDark())
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  if (isCustomAccent(appearance.accent)) {
    root.dataset.accent = 'custom'
    for (const [name, value] of Object.entries(customAccentTokens(appearance.accent))) {
      root.style.setProperty(name, value)
    }
  } else {
    root.dataset.accent = appearance.accent
    for (const name of CUSTOM_TOKEN_NAMES) root.style.removeProperty(name)
  }
  root.dataset.corners = appearance.corners
  root.dataset.density = appearance.density
  root.dataset.font = appearance.font
}

export function readStoredAppearance(): Appearance | null {
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY)
    return raw ? parseAppearance(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function storeAppearance(appearance: Appearance): void {
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance))
  } catch {
    // Private mode or storage full: the settings still apply for this visit.
  }
}

/**
 * Runs in <head> before the first paint. It must stay self-contained (no
 * imports) and match applyAppearance(); unknown values fall back to the
 * defaults that globals.css already renders.
 */
export const APPEARANCE_INLINE_SCRIPT = `(function(){try{
var d=document.documentElement,a={};
try{a=JSON.parse(localStorage.getItem(${JSON.stringify(APPEARANCE_STORAGE_KEY)})||"{}")||{}}catch(e){}
var dark=a.mode==="dark"||(a.mode!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);
d.classList.toggle("dark",dark);d.style.colorScheme=dark?"dark":"light";
var presets=${JSON.stringify(ACCENT_PRESETS.map(p => p.id))};
if(typeof a.accent==="string"&&/^#[0-9a-f]{6}$/i.test(a.accent)){
var L=function(h){var n=parseInt(h.slice(1),16),c=function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*c((n>>16)&255)+0.7152*c((n>>8)&255)+0.0722*c(n&255)};
var n=parseInt(a.accent.slice(1),16),m=function(v){return ("0"+Math.round(v+(255-v)*0.3).toString(16)).slice(-2)};
var k="#"+m((n>>16)&255)+m((n>>8)&255)+m(n&255),s=d.style;
d.dataset.accent="custom";s.setProperty("--brand",a.accent);s.setProperty("--brand-contrast",L(a.accent)>0.22?"#1E2A3A":"#FFFFFF");
s.setProperty("--brand-dark",k);s.setProperty("--brand-dark-contrast",L(k)>0.19?"#0E141C":"#FFFFFF");
}else if(presets.indexOf(a.accent)>=0){d.dataset.accent=a.accent}
if(["sharp","soft","round"].indexOf(a.corners)>=0)d.dataset.corners=a.corners;
if(["comfortable","compact"].indexOf(a.density)>=0)d.dataset.density=a.density;
if(["standard","legible"].indexOf(a.font)>=0)d.dataset.font=a.font;
}catch(e){}})()`
