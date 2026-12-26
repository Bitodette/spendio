import { createElement } from 'react'
import {
  ArrowDownLeft, Baby, Banknote, Bus, Car, Coffee, Dumbbell, Fuel, Gamepad2, Gift, GraduationCap, HeartPulse,
  Home, Landmark, Lightbulb, type LucideIcon, Package, PawPrint, PiggyBank, Plane, Receipt, Shirt, ShoppingBag,
  ShoppingCart, Smartphone, Sparkles, TrendingUp, Utensils, Wifi, Wrench,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TxType } from '@/types/database'

// Keywords in English and Indonesian, matched against the category name.
const BY_KEYWORD: Array<[RegExp, LucideIcon]> = [
  [/coffee|kopi|cafe/, Coffee],
  [/food|makan|eat|resto|kuliner|jajan|snack|dining/, Utensils],
  [/grocer|belanja harian|sembako|pasar|supermarket/, ShoppingCart],
  [/fuel|bensin|bbm|petrol|gas station/, Fuel],
  [/transport|ojek|ojol|taxi|taksi|grab|gojek|parkir|toll|tol|car|mobil|motor/, Car],
  [/bus|kereta|train|krl|mrt|commute/, Bus],
  [/travel|liburan|holiday|flight|pesawat|hotel/, Plane],
  [/rent|sewa|kos|kost|house|rumah|home/, Home],
  [/electric|listrik|pln|utilit|air|water|tagihan|bill/, Lightbulb],
  [/internet|wifi|data|indihome/, Wifi],
  [/phone|pulsa|hp|mobile/, Smartphone],
  [/health|sehat|doctor|dokter|obat|medic|hospital|rumah sakit|bpjs/, HeartPulse],
  [/gym|sport|olahraga|fitness/, Dumbbell],
  [/school|sekolah|kuliah|course|kursus|education|pendidikan|book|buku/, GraduationCap],
  [/cloth|baju|pakaian|fashion|shoe|sepatu/, Shirt],
  [/shop|belanja|online|marketplace|tokopedia|shopee/, ShoppingBag],
  [/game|hiburan|entertain|movie|film|netflix|spotify|subscri|langganan/, Gamepad2],
  [/gift|hadiah|kado|donat|zakat|sedekah|charity/, Gift],
  [/pet|kucing|anjing|hewan/, PawPrint],
  [/kid|anak|baby|bayi/, Baby],
  [/beauty|skincare|salon|cantik/, Sparkles],
  [/repair|servis|service|bengkel|maint/, Wrench],
  [/salary|gaji|payroll|wage|upah/, Banknote],
  [/bonus|thr|invest|dividen|interest|bunga/, TrendingUp],
  [/saving|tabung|nabung/, PiggyBank],
  [/bank|transfer/, Landmark],
  [/paket|delivery|kirim|shipping/, Package],
]

const BY_KEY: Record<string, LucideIcon> = {
  utensils: Utensils, car: Car, banknote: Banknote, coffee: Coffee, home: Home, landmark: Landmark,
  'shopping-bag': ShoppingBag, 'shopping-cart': ShoppingCart, plane: Plane, gift: Gift,
}

export function categoryIcon(name: string | null | undefined, type: TxType, key?: string | null): LucideIcon {
  if (key && BY_KEY[key]) return BY_KEY[key]
  const n = (name ?? '').toLowerCase()
  for (const [pattern, icon] of BY_KEYWORD) if (pattern.test(n)) return icon
  return type === 'income' ? ArrowDownLeft : Receipt
}

/** A rounded-square tile that marks a category, tinted with its colour. */
export function CategoryGlyph({
  name, type, color, icon, size = 'md', className,
}: {
  name?: string | null
  type: TxType
  color?: string | null
  icon?: string | null
  size?: 'sm' | 'md'
  className?: string
}) {
  // createElement rather than <Icon />: the icon is looked up, not a component defined here.
  const glyph = createElement(categoryIcon(name, type, icon), { className: size === 'md' ? 'size-5' : 'size-4' })
  const tint = color ?? (type === 'income' ? 'var(--income)' : 'var(--muted-foreground)')
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center',
        size === 'md' ? 'size-10 rounded-xl' : 'size-8 rounded-lg',
        className,
      )}
      style={{
        backgroundColor: `color-mix(in oklab, ${tint} 14%, var(--card))`,
        color: `color-mix(in oklab, ${tint} 78%, var(--foreground))`,
      }}
    >
      {glyph}
    </span>
  )
}
