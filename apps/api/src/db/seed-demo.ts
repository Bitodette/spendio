import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { db, pool } from './client.js'
import {
  account,
  accounts,
  budgets,
  categories,
  profiles,
  recurringTransactions,
  savingsGoals,
  transactions,
  user,
  userPreferences,
} from './schema.js'

/**
 * Local development demo data: two years of everyday money for a young
 * professional in Jakarta, so Insights, Transactions and Budgets have
 * something real to show. Re-running replaces the demo user only; the seed
 * user (`db:seed`) is left alone.
 *
 * Sign in as `demo@spendio.local` / `password123`.
 * `npm run db:seed:demo -- --dry-run` builds it all and rolls back.
 *
 * The numbers come from a fixed pseudo-random sequence, so every run on the
 * same day produces the same data. Dates are relative to today.
 */

const DEMO_USER_ID = '00000000-0000-4000-8000-000000000002'
const DEMO_EMAIL = 'demo@spendio.local'
const DEMO_PASSWORD = 'password123'
const MONTHS_BACK = 23
/** `--dry-run`: build everything, print the totals, then roll back. */
const DRY_RUN = process.argv.includes('--dry-run')
// Monthly moves between the demo's own accounts, tuned so every balance ends
// in a believable place after two years (check with --dry-run).
const SAVE = 1_500_000
const TOPUP = 800_000
const CASH = 450_000
const FREELANCE_TO = 'bca' as const

/* ------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* ------------------------------------------------------------------------- */

/** mulberry32: small, fast and deterministic. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const random = rng(20261225)
const chance = (p: number) => random() < p
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]
/** A rupiah amount between min and max, rounded to `step`. */
const amount = (min: number, max: number, step = 500) =>
  Math.round((min + random() * (max - min)) / step) * step

/** Local-date `yyyy-MM-dd`; `toISOString()` would shift the day in UTC+ zones. */
function isoDate(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}
const money = (rupiah: number) => `${rupiah}.00`

const now = new Date()
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
const todayIso = isoDate(today)
const start = new Date(today.getFullYear(), today.getMonth() - MONTHS_BACK, 1)
const dayOf = (year: number, month: number, day: number) => {
  const last = new Date(year, month + 1, 0).getDate()
  return new Date(year, month, Math.min(day, last))
}

/* ------------------------------------------------------------------------- */
/* Seed                                                                       */
/* ------------------------------------------------------------------------- */

type AccountKey = 'bca' | 'jago' | 'gopay' | 'cash'
type Row = {
  account: AccountKey
  category: string | null
  type: 'income' | 'expense'
  amount: number
  description: string
  date: Date
}

async function seed() {
  await db.transaction(async tx => {
    await tx.delete(profiles).where(eq(profiles.id, DEMO_USER_ID))
    await tx.delete(user).where(eq(user.id, DEMO_USER_ID))

    await tx.insert(user).values({ id: DEMO_USER_ID, name: 'Demo User', email: DEMO_EMAIL, emailVerified: true })
    await tx.insert(account).values({
      accountId: DEMO_USER_ID,
      providerId: 'credential',
      userId: DEMO_USER_ID,
      password: await bcrypt.hash(DEMO_PASSWORD, 12),
    })
    await tx.insert(profiles).values({ id: DEMO_USER_ID, fullName: 'Demo User', defaultCurrency: 'IDR' })

    /* Categories: parents first, then their children. ------------------- */
    const parentSpecs = [
      { key: 'makanan', name: 'Makanan', type: 'expense', color: '#EF4444', icon: 'utensils' },
      { key: 'transport', name: 'Transport', type: 'expense', color: '#06B6D4', icon: 'car' },
      { key: 'tagihan', name: 'Tagihan', type: 'expense', color: '#F59E0B', icon: null },
      { key: 'rumah', name: 'Rumah', type: 'expense', color: '#64748B', icon: 'home' },
      { key: 'belanja', name: 'Belanja', type: 'expense', color: '#8B5CF6', icon: 'shopping-bag' },
      { key: 'hiburan', name: 'Hiburan', type: 'expense', color: '#EC4899', icon: null },
      { key: 'kesehatan', name: 'Kesehatan', type: 'expense', color: '#10B981', icon: null },
      { key: 'liburan', name: 'Liburan', type: 'expense', color: '#0EA5E9', icon: 'plane' },
      { key: 'cicilan', name: 'Cicilan', type: 'expense', color: '#A16207', icon: null },
      { key: 'gaji', name: 'Gaji', type: 'income', color: '#16A34A', icon: 'banknote' },
      { key: 'freelance', name: 'Freelance', type: 'income', color: '#0D9488', icon: null },
      { key: 'bonus', name: 'Bonus & THR', type: 'income', color: '#65A30D', icon: null },
      { key: 'cashback', name: 'Cashback', type: 'income', color: '#84CC16', icon: 'gift' },
    ] as const
    const parents = await tx.insert(categories).values(
      parentSpecs.map(c => ({ userId: DEMO_USER_ID, name: c.name, type: c.type, color: c.color, icon: c.icon })),
    ).returning()
    const cat = new Map<string, string>(parentSpecs.map((c, i) => [c.key, parents[i].id]))

    const childSpecs = [
      { key: 'makan-luar', parent: 'makanan', name: 'Makan di Luar', color: '#F97316', icon: 'utensils' },
      { key: 'dapur', parent: 'makanan', name: 'Belanja Dapur', color: '#EA580C', icon: 'shopping-cart' },
      { key: 'kopi', parent: 'makanan', name: 'Kopi & Jajan', color: '#B45309', icon: 'coffee' },
      { key: 'ojek', parent: 'transport', name: 'Ojek Online', color: '#0891B2', icon: null },
      { key: 'bensin', parent: 'transport', name: 'Bensin', color: '#0E7490', icon: null },
      { key: 'parkir', parent: 'transport', name: 'Parkir & Tol', color: '#155E75', icon: null },
      { key: 'listrik', parent: 'tagihan', name: 'Listrik', color: '#D97706', icon: null },
      { key: 'internet', parent: 'tagihan', name: 'Internet', color: '#CA8A04', icon: null },
      { key: 'pulsa', parent: 'tagihan', name: 'Pulsa & Data', color: '#A16207', icon: null },
      { key: 'pakaian', parent: 'belanja', name: 'Pakaian', color: '#7C3AED', icon: null },
      { key: 'elektronik', parent: 'belanja', name: 'Elektronik', color: '#6D28D9', icon: null },
      { key: 'streaming', parent: 'hiburan', name: 'Streaming', color: '#DB2777', icon: null },
      { key: 'nonton', parent: 'hiburan', name: 'Nonton & Main', color: '#BE185D', icon: null },
    ] as const
    const children = await tx.insert(categories).values(
      childSpecs.map(c => ({
        userId: DEMO_USER_ID,
        parentId: cat.get(c.parent)!,
        name: c.name,
        type: 'expense' as const,
        color: c.color,
        icon: c.icon,
      })),
    ).returning()
    childSpecs.forEach((c, i) => cat.set(c.key, children[i].id))

    /* Transactions ------------------------------------------------------ */
    const rows: Row[] = []
    const add = (
      date: Date,
      accountKey: AccountKey,
      category: string | null,
      type: 'income' | 'expense',
      rupiah: number,
      description: string,
    ) => {
      if (isoDate(date) > todayIso) return
      rows.push({ account: accountKey, category, type, amount: rupiah, description, date })
    }
    const names: Record<AccountKey, string> = { bca: 'BCA', jago: 'Jago', gopay: 'GoPay', cash: 'Tunai' }
    const transfer = (date: Date, from: AccountKey, to: AccountKey, rupiah: number, note: string) => {
      add(date, from, null, 'expense', rupiah, `${note} → ${names[to]}`)
      add(date, to, null, 'income', rupiah, `${note} ← ${names[from]}`)
    }

    for (let m = 0; m <= MONTHS_BACK; m++) {
      const first = new Date(start.getFullYear(), start.getMonth() + m, 1)
      const year = first.getFullYear()
      const month = first.getMonth()
      const daysInMonth = new Date(year, month + 1, 0).getDate()
      const salary = year >= today.getFullYear() ? 10_500_000 : 9_500_000
      const holiday = month === 11
      // Lebaran falls in late March or April in these years: THR and the trip home.
      const lebaran = month === (year % 2 === 0 ? 2 : 3)

      /* Fixed monthly money */
      add(dayOf(year, month, 1), 'bca', cat.get('gaji')!, 'income', salary, 'Gaji bulanan')
      add(dayOf(year, month, 3), 'bca', cat.get('rumah')!, 'expense', 2_500_000, 'Kos Bulanan')
      add(dayOf(year, month, 5), 'bca', cat.get('internet')!, 'expense', 330_000, 'IndiHome')
      add(dayOf(year, month, 10), 'bca', cat.get('listrik')!, 'expense', amount(280_000, 520_000, 1000), 'PLN Token')
      add(dayOf(year, month, 12), 'bca', cat.get('streaming')!, 'expense', 65_000, 'Netflix')
      add(dayOf(year, month, 15), 'gopay', cat.get('streaming')!, 'expense', 54_990, 'Spotify')
      add(dayOf(year, month, 20), 'gopay', cat.get('pulsa')!, 'expense', pick([100_000, 105_000, 150_000]), 'Telkomsel')

      /* Moving money between the owner's own accounts */
      transfer(dayOf(year, month, 1), 'bca', 'jago', SAVE, 'Tabungan')
      transfer(dayOf(year, month, 2), 'bca', 'gopay', TOPUP, 'Top up')
      transfer(dayOf(year, month, 16), 'bca', 'gopay', 750_000, 'Top up')
      transfer(dayOf(year, month, 4), 'bca', 'cash', CASH, 'Tarik tunai')

      if (lebaran) {
        add(dayOf(year, month, 18), 'bca', cat.get('bonus')!, 'income', salary, 'THR')
        add(dayOf(year, month, 24), 'bca', cat.get('liburan')!, 'expense', amount(1_200_000, 1_800_000, 10_000), 'Tiket mudik')
        add(dayOf(year, month, 26), 'bca', null, 'expense', amount(1_000_000, 2_000_000, 50_000), 'Angpao lebaran')
      }
      if (month % 2 === 1 || chance(0.25)) {
        add(dayOf(year, month, 8 + Math.floor(random() * 15)), FREELANCE_TO, cat.get('freelance')!, 'income', amount(1_500_000, 4_500_000, 50_000), pick(['Proyek desain', 'Proyek website', 'Freelance ilustrasi']))
      }
      if (holiday) {
        add(dayOf(year, month, 8), 'jago', cat.get('liburan')!, 'expense', amount(1_800_000, 2_600_000, 10_000), 'Tiket pesawat')
        add(dayOf(year, month, 9), 'jago', cat.get('liburan')!, 'expense', amount(1_400_000, 2_200_000, 10_000), 'Hotel')
        add(dayOf(year, month, 10), 'bca', cat.get('bonus')!, 'income', Math.round(salary * 0.5), 'Bonus akhir tahun')
      }
      if (chance(0.45)) {
        add(dayOf(year, month, 5 + Math.floor(random() * 20)), 'bca', cat.get('pakaian')!, 'expense', amount(180_000, 750_000, 1000), pick(['Uniqlo', 'H&M', 'Shopee', 'Zalora']))
      }
      if (chance(0.15)) {
        add(dayOf(year, month, 5 + Math.floor(random() * 20)), 'bca', cat.get('elektronik')!, 'expense', amount(350_000, 2_400_000, 10_000), pick(['Tokopedia', 'Erafone', 'Shopee']))
      }
      if (chance(0.6)) {
        add(dayOf(year, month, 3 + Math.floor(random() * 24)), 'bca', cat.get('kesehatan')!, 'expense', amount(45_000, 260_000, 500), pick(['Apotek K-24', 'Kimia Farma', 'Klinik']))
      }
      if (chance(0.3)) {
        add(dayOf(year, month, 3 + Math.floor(random() * 24)), 'bca', null, 'expense', pick([200_000, 300_000, 500_000]), pick(['Kondangan', 'Sumbangan', 'Patungan kado']))
      }

      /* Everyday spending */
      for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(year, month, d)
        const weekday = date.getDay() // 0 Sunday
        const weekend = weekday === 0 || weekday === 6
        const friday = weekday === 5

        if (!weekend) {
          if (chance(0.8)) {
            const place = pick(['Warteg Bahari', 'Nasi Padang Sederhana', 'Warteg Bahari', 'Bakmi GM', 'GoFood'])
            add(date, place === 'GoFood' ? 'gopay' : place.startsWith('Warteg') ? 'cash' : 'bca', cat.get('makan-luar')!, 'expense',
              place === 'GoFood' ? amount(38_000, 75_000) : amount(18_000, 48_000), place === 'GoFood' ? 'GoFood' : place)
          }
          if (chance(0.55)) add(date, 'gopay', cat.get('kopi')!, 'expense', amount(22_000, 48_000), pick(['Kopi Kenangan', 'Kopi Kenangan', 'Fore Coffee', 'Janji Jiwa']))
          if (chance(0.65)) add(date, 'gopay', cat.get('ojek')!, 'expense', amount(14_000, 36_000), pick(['GoRide', 'GoRide', 'GrabBike']))
          if (chance(0.45)) add(date, 'gopay', cat.get('ojek')!, 'expense', amount(14_000, 36_000), pick(['GoRide', 'GrabBike']))
          if (chance(0.12)) add(date, 'cash', cat.get('kopi')!, 'expense', amount(8_000, 25_000), 'Jajan sore')
        }
        if (friday && chance(0.7)) {
          add(date, 'bca', cat.get('makan-luar')!, 'expense', amount(90_000, 260_000, 1000), pick(['Makan malam', 'Sushi Tei', 'Hokben', 'Pizza Hut']))
        }
        if (weekend) {
          if (chance(0.7)) add(date, 'bca', cat.get('makan-luar')!, 'expense', amount(65_000, 320_000, 1000), pick(['Makan bareng teman', 'Brunch', 'Sate Khas Senayan', 'Mie Gacoan']))
          if (chance(0.35)) add(date, 'gopay', cat.get('kopi')!, 'expense', amount(35_000, 85_000), pick(['Starbucks', 'Kopi Kenangan', 'Tomoro Coffee']))
          if (chance(0.25)) add(date, 'bca', cat.get('nonton')!, 'expense', amount(55_000, 140_000, 1000), pick(['CGV', 'XXI', 'Timezone']))
          if (chance(0.5)) add(date, 'cash', cat.get('parkir')!, 'expense', pick([5_000, 10_000, 15_000]), 'Parkir')
        }
        if (weekday === 6 && chance(0.85)) {
          add(date, 'bca', cat.get('dapur')!, 'expense', amount(150_000, 480_000, 100), pick(['Superindo', 'Indomaret', 'Alfamart', 'Superindo']))
        }
        if (weekday === 3 && chance(0.5)) add(date, 'bca', cat.get('dapur')!, 'expense', amount(30_000, 120_000, 100), pick(['Indomaret', 'Alfamart']))
        if (weekday === 0 && chance(0.8)) add(date, 'bca', cat.get('bensin')!, 'expense', amount(40_000, 110_000, 1000), pick(['Pertamina', 'Shell']))
        if (chance(0.04)) add(date, 'gopay', cat.get('cashback')!, 'income', amount(2_000, 25_000), 'Cashback GoPay')
        if (holiday && d >= 8 && d <= 12) add(date, 'jago', cat.get('liburan')!, 'expense', amount(150_000, 600_000, 1000), pick(['Makan di Bali', 'Oleh-oleh', 'Sewa motor', 'Tiket wisata']))
        if (weekday === 2 && chance(0.6)) add(date, 'cash', cat.get('hiburan')!, 'expense', 50_000, 'Futsal')
      }
    }

    // Paylater: a phone on 6 installments, four already paid, plus a laptop on 12.
    for (let i = 1; i <= 4; i++) {
      add(dayOf(today.getFullYear(), today.getMonth() - 5 + i, 28), 'bca', cat.get('cicilan')!, 'expense', 850_000, 'Cicilan HP (Kredivo)')
    }
    for (let i = 1; i <= 3; i++) {
      add(dayOf(today.getFullYear(), today.getMonth() - 3 + i, 10), 'bca', cat.get('cicilan')!, 'expense', 1_200_000, 'Cicilan laptop (Akulaku)')
    }

    /* Accounts: the stored balance is the opening balance plus every row. */
    const opening: Record<AccountKey, number> = { bca: 6_000_000, jago: 4_000_000, gopay: 150_000, cash: 200_000 }
    const balance = { ...opening }
    for (const row of rows) balance[row.account] += row.type === 'income' ? row.amount : -row.amount

    const accountSpecs: Array<{ key: AccountKey; type: 'bank' | 'e-wallet' | 'cash'; icon: string; color: string }> = [
      { key: 'bca', type: 'bank', icon: 'landmark', color: '#3B82F6' },
      { key: 'jago', type: 'bank', icon: 'landmark', color: '#F59E0B' },
      { key: 'gopay', type: 'e-wallet', icon: 'wallet', color: '#22C55E' },
      { key: 'cash', type: 'cash', icon: 'banknote', color: '#64748B' },
    ]
    const accountRows = await tx.insert(accounts).values(
      accountSpecs.map((a, i) => ({
        userId: DEMO_USER_ID,
        name: names[a.key],
        type: a.type,
        balance: money(balance[a.key]),
        icon: a.icon,
        color: a.color,
        sortOrder: i,
      })),
    ).returning()
    const accountId = new Map<AccountKey, string>(accountSpecs.map((a, i) => [a.key, accountRows[i].id]))

    for (let i = 0; i < rows.length; i += 500) {
      await tx.insert(transactions).values(
        rows.slice(i, i + 500).map(row => ({
          userId: DEMO_USER_ID,
          accountId: accountId.get(row.account)!,
          categoryId: row.category,
          type: row.type,
          amount: money(row.amount),
          description: row.description,
          date: isoDate(row.date),
        })),
      )
    }

    /* Budgets this month (on the categories that transactions use) ------ */
    const monthStart = isoDate(new Date(today.getFullYear(), today.getMonth(), 1))
    await tx.insert(budgets).values([
      { key: 'makan-luar', amount: 1_600_000 },
      { key: 'dapur', amount: 1_300_000 },
      { key: 'kopi', amount: 450_000 },
      { key: 'ojek', amount: 650_000 },
      { key: 'streaming', amount: 150_000 },
      { key: 'pakaian', amount: 500_000 },
      { key: 'liburan', amount: 3_000_000 },
    ].map(b => ({
      userId: DEMO_USER_ID,
      categoryId: cat.get(b.key)!,
      amount: money(b.amount),
      period: 'monthly' as const,
      startDate: monthStart,
    })))

    /* Recurring rules, due after today ---------------------------------- */
    const next = (day: number) => {
      const thisMonth = dayOf(today.getFullYear(), today.getMonth(), day)
      return isoDate(thisMonth > today ? thisMonth : dayOf(today.getFullYear(), today.getMonth() + 1, day))
    }
    const nextTuesday = (() => {
      const d = new Date(today)
      do d.setDate(d.getDate() + 1)
      while (d.getDay() !== 2)
      return isoDate(d)
    })()
    await tx.insert(recurringTransactions).values([
      { accountId: 'bca', category: 'gaji', type: 'income', amount: 10_500_000, description: 'Gaji bulanan', frequency: 'monthly', nextDate: next(1) },
      { accountId: 'bca', category: 'rumah', type: 'expense', amount: 2_500_000, description: 'Kos Bulanan', frequency: 'monthly', nextDate: next(3) },
      { accountId: 'bca', category: 'internet', type: 'expense', amount: 330_000, description: 'IndiHome', frequency: 'monthly', nextDate: next(5) },
      { accountId: 'bca', category: 'streaming', type: 'expense', amount: 65_000, description: 'Netflix', frequency: 'monthly', nextDate: next(12) },
      { accountId: 'gopay', category: 'streaming', type: 'expense', amount: 54_990, description: 'Spotify', frequency: 'monthly', nextDate: next(15) },
      { accountId: 'cash', category: 'hiburan', type: 'expense', amount: 50_000, description: 'Futsal', frequency: 'weekly', nextDate: nextTuesday },
      { accountId: 'bca', category: 'cicilan', type: 'expense', amount: 850_000, description: 'Cicilan HP (Kredivo)', frequency: 'monthly', nextDate: next(28), totalInstallments: 6, paidInstallments: 4 },
      { accountId: 'bca', category: 'cicilan', type: 'expense', amount: 1_200_000, description: 'Cicilan laptop (Akulaku)', frequency: 'monthly', nextDate: next(10), totalInstallments: 12, paidInstallments: 3 },
    ].map(r => ({
      userId: DEMO_USER_ID,
      accountId: accountId.get(r.accountId as AccountKey)!,
      categoryId: cat.get(r.category)!,
      type: r.type as 'income' | 'expense',
      amount: money(r.amount),
      description: r.description,
      frequency: r.frequency as 'weekly' | 'monthly',
      nextDate: r.nextDate,
      totalInstallments: r.totalInstallments ?? null,
      paidInstallments: r.paidInstallments ?? 0,
    })))

    await tx.insert(savingsGoals).values([
      { userId: DEMO_USER_ID, name: 'Dana Darurat', targetAmount: money(30_000_000), currentAmount: money(12_500_000), deadline: `${today.getFullYear() + 1}-12-31`, icon: 'piggy-bank', color: '#8B5CF6' },
      { userId: DEMO_USER_ID, name: 'Liburan Jepang', targetAmount: money(25_000_000), currentAmount: money(6_400_000), deadline: `${today.getFullYear() + 1}-10-01`, icon: 'plane', color: '#0EA5E9' },
      { userId: DEMO_USER_ID, name: 'Laptop Baru', targetAmount: money(15_000_000), currentAmount: money(15_000_000), deadline: null, icon: 'laptop', color: '#10B981' },
    ])

    await tx.insert(userPreferences).values({ userId: DEMO_USER_ID, key: 'hide_balance', value: false })

    const income = rows.filter(r => r.type === 'income').length
    console.log(`Seeded ${DEMO_EMAIL} (${DEMO_USER_ID})`)
    console.log(`  password: ${DEMO_PASSWORD} (local only)`)
    console.log(`  ${rows.length} transactions (${income} income), ${isoDate(start)} to ${todayIso}`)
    console.log(`  balances: ${accountSpecs.map(a => `${names[a.key]} ${balance[a.key].toLocaleString('id-ID')}`).join(', ')}`)
    console.log(`  categories: ${parents.length + children.length}, budgets: 7, recurring: 8, savings: 3`)
    if (DRY_RUN) throw new DryRun()
  })
}

class DryRun extends Error {}

try {
  await seed()
} catch (err) {
  if (err instanceof DryRun) {
    console.log('Dry run: rolled back, nothing was saved.')
  } else {
    console.error('Demo seed failed:', err)
    process.exitCode = 1
  }
} finally {
  await pool.end()
}
