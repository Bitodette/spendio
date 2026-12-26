/**
 * A sample year of one person's money, for the public pages (landing, sign-in,
 * sign-up). Every figure here is synthetic and is shown labelled as sample.
 *
 * It is deterministic: the same numbers render on the server and the client,
 * and every month's days and categories add up exactly to its total.
 */

export const SAMPLE_YEAR = 2026

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

export interface SampleCategory {
  name: string
  color: string
  amount: number
}

export interface SampleMonth {
  /** 0 = January. */
  index: number
  name: string
  short: string
  income: number
  expense: number
  net: number
  /** Spending per day, 1st first; sums to `expense`. */
  days: number[]
  /** Weekday of the 1st, Monday = 0. */
  firstWeekday: number
  /** Spending by category, biggest first; sums to `expense`. */
  categories: SampleCategory[]
}

/** Income and spending per month, in whole rupiah. March carries THR, December a bonus and a holiday. */
const TOTALS: Array<[income: number, expense: number]> = [
  [12_600_000, 11_212_400],
  [12_150_000, 10_118_750],
  [21_000_000, 12_309_300],
  [13_250_000, 10_602_150],
  [13_150_000, 10_317_600],
  [13_000_000, 8_934_200],
  [10_600_000, 9_102_850],
  [14_200_000, 10_085_400],
  [10_550_000, 9_064_900],
  [14_300_000, 12_318_550],
  [10_519_500, 8_641_870],
  [18_625_000, 15_209_690],
]

const CATEGORY_COLORS: Record<string, string> = {
  Makanan: '#ea580c',
  Transport: '#0891b2',
  Tagihan: '#ca8a04',
  Rumah: '#475569',
  Belanja: '#db2777',
  Hiburan: '#7c3aed',
  Kesehatan: '#059669',
  Liburan: '#2563eb',
}

/** Rent is fixed; the rest share what is left, with a few months that run hot. */
const RENT = 2_500_000
const BASE_SHARES: Record<string, number> = {
  Makanan: 0.42, Transport: 0.14, Tagihan: 0.14, Belanja: 0.12, Hiburan: 0.1, Kesehatan: 0.08,
}
const SPIKES: Record<number, Partial<Record<string, number>>> = {
  2: { Belanja: 2_100_000 }, // Lebaran shopping
  5: { Liburan: 900_000 },
  9: { Belanja: 1_400_000 },
  11: { Liburan: 6_013_000 }, // the December holiday
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Round to the nearest Rp 500, the way real receipts land. */
const toReceipt = (value: number) => Math.round(value / 500) * 500

function splitCategories(index: number, expense: number): SampleCategory[] {
  const spikes = SPIKES[index] ?? {}
  const spikeTotal = Object.values(spikes).reduce((sum: number, v) => sum + (v ?? 0), 0)
  const rest = expense - RENT - spikeTotal
  const random = mulberry32(9100 + index)
  const weights = Object.entries(BASE_SHARES).map(([name, share]) => [name, share * (0.85 + random() * 0.3)] as const)
  const weightSum = weights.reduce((sum, [, w]) => sum + w, 0)
  const amounts = new Map<string, number>([['Rumah', RENT]])
  let assigned = RENT
  weights.forEach(([name, w], i) => {
    const amount = i === weights.length - 1 ? 0 : toReceipt((rest * w) / weightSum)
    amounts.set(name, amount)
    assigned += amount
  })
  for (const [name, value] of Object.entries(spikes)) {
    amounts.set(name, (amounts.get(name) ?? 0) + (value ?? 0))
    assigned += value ?? 0
  }
  // The last base category takes the remainder, so the month adds up exactly.
  const last = weights[weights.length - 1][0]
  amounts.set(last, (amounts.get(last) ?? 0) + (expense - assigned))
  return [...amounts.entries()]
    .filter(([, amount]) => amount > 0)
    .map(([name, amount]) => ({ name, amount, color: CATEGORY_COLORS[name] }))
    .sort((a, b) => b.amount - a.amount)
}

function splitDays(index: number, expense: number, daysInMonth: number, firstWeekday: number): number[] {
  const random = mulberry32(4200 + index)
  const weights = Array.from({ length: daysInMonth }, (_, d) => {
    const weekday = (firstWeekday + d) % 7
    if (random() < 0.12) return 0 // a no-spend day
    const weekend = weekday >= 4 ? 1.6 : 1 // Friday to Sunday run higher
    return weekend * (0.3 + random() ** 2 * 2.2)
  })
  // Rent goes out on the 3rd, and a holiday month has one big booking day.
  weights[2] += 9
  if (SPIKES[index]?.Liburan) weights[8] += 6
  const total = weights.reduce((sum, w) => sum + w, 0)
  const days = weights.map(w => toReceipt((expense * w) / total))
  const drift = expense - days.reduce((sum, v) => sum + v, 0)
  days[2] += drift
  return days
}

export const SAMPLE_MONTHS: SampleMonth[] = TOTALS.map(([income, expense], index) => {
  const daysInMonth = new Date(Date.UTC(SAMPLE_YEAR, index + 1, 0)).getUTCDate()
  const firstWeekday = (new Date(Date.UTC(SAMPLE_YEAR, index, 1)).getUTCDay() + 6) % 7
  return {
    index,
    name: MONTH_NAMES[index],
    short: MONTH_SHORT[index],
    income,
    expense,
    net: income - expense,
    days: splitDays(index, expense, daysInMonth, firstWeekday),
    firstWeekday,
    categories: splitCategories(index, expense),
  }
})

/** The month the pages open on. */
export const LATEST_MONTH = SAMPLE_MONTHS.length - 1

/** The category whose change did most to move the month's total, in the same direction. */
export function movedMost(month: SampleMonth, previous: SampleMonth | undefined): { name: string; color: string; delta: number } | null {
  if (!previous) return null
  const direction = Math.sign(month.expense - previous.expense)
  if (direction === 0) return null
  const before = new Map(previous.categories.map(c => [c.name, c.amount]))
  const names = new Set([...month.categories.map(c => c.name), ...before.keys()])
  let best: { name: string; color: string; delta: number } | null = null
  for (const name of names) {
    const delta = (month.categories.find(c => c.name === name)?.amount ?? 0) - (before.get(name) ?? 0)
    if (Math.sign(delta) !== direction) continue
    if (!best || Math.abs(delta) > Math.abs(best.delta)) best = { name, color: CATEGORY_COLORS[name], delta }
  }
  return best
}

/** Whole-percent change, or null with nothing to compare against. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

/**
 * Sample accounts, as the sum on the landing page adds them: bank, e-wallet
 * and cash, the account kinds the app has. Their sum is the total balance.
 */
export const SAMPLE_ACCOUNTS = [
  { name: 'BCA', kind: 'Bank', amount: 31_261_600, color: '#1d4ed8' },
  { name: 'Jago', kind: 'Bank', amount: 28_809_000, color: '#f59e0b' },
  { name: 'GoPay', kind: 'E-wallet', amount: 789_240, color: '#10b981' },
  { name: 'Tunai', kind: 'Cash', amount: 987_500, color: '#64748b' },
] as const

/**
 * A paylater plan, as the app tracks it: an installment schedule beside the
 * balance (under Recurring), not an account inside it.
 */
export const SAMPLE_PAYLATER = {
  provider: 'Kredivo',
  plan: 'Cicilan HP',
  perInstallment: 600_000,
  paid: 4,
  of: 6,
  color: '#7c3aed',
} as const
