import { Fragment } from 'react'
import { ChevronRight } from 'lucide-react'
import { SelectItem } from '@/components/ui/select'
import { findCategoryGroup, groupCategories } from '@/lib/categories'
import { cn } from '@/lib/utils'
import type { CategoryRef } from '@/types/database'

type OptionCategory = CategoryRef & { color?: string | null }

function Dot({ color, small }: { color: string | null | undefined; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn('shrink-0 rounded-full', small ? 'size-2' : 'size-2.5', !color && 'bg-muted-foreground/40')}
      style={color ? { backgroundColor: color } : undefined}
    />
  )
}

/**
 * Select options grouped by parent: each top-level category, then its
 * subcategories indented beneath it. Pair with `categoryValue()` in the
 * trigger, so a chosen subcategory still shows its parent.
 */
export function CategoryOptions({ categories, dots = true }: { categories: OptionCategory[]; dots?: boolean }) {
  return groupCategories(categories).map(({ parent, children }) => (
    <Fragment key={parent.id}>
      <SelectItem value={parent.id}>
        {dots && <Dot color={parent.color} />}
        <span className="truncate font-semibold">{parent.name}</span>
      </SelectItem>
      {children.map(child => (
        // The default inset leaves room for the tick; children sit one step further in.
        <SelectItem key={child.id} value={child.id} className="pl-12">
          {dots && <Dot color={child.color ?? parent.color} small />}
          <span className="truncate">{child.name}</span>
          <span className="sr-only">, in {parent.name}</span>
        </SelectItem>
      ))}
    </Fragment>
  ))
}

/**
 * What the trigger shows for the chosen category: "Parent › Child" for a
 * subcategory. Undefined when the value is not a category, so the select
 * falls back to the chosen item's own text (or its placeholder). Call it, do
 * not render it as an element: Radix treats any element child of
 * `SelectValue` as a custom value, even one that renders nothing.
 */
export function categoryValue(
  categories: OptionCategory[],
  value: string | null | undefined,
  {
    dots = true,
    parentClassName,
  }: {
    dots?: boolean
    /** For a subcategory, classes on the parent part, e.g. to hide it where the trigger is narrow. */
    parentClassName?: string
  } = {},
): React.ReactNode {
  const group = findCategoryGroup(groupCategories(categories), value)
  if (!group) return undefined
  const child = group.children.find(c => c.id === value)
  return (
    <span className="flex min-w-0 items-center gap-2">
      {dots && <Dot color={child?.color ?? group.parent.color} />}
      {/* In a narrow trigger the parent gives way first, so the subcategory stays readable. */}
      <span className={cn('truncate', child && cn('shrink-[3]', parentClassName))}>{group.parent.name}</span>
      {child && (
        <>
          <ChevronRight aria-hidden="true" className={cn('-mx-1 size-3.5 shrink-0 text-muted-foreground', parentClassName)} />
          <span className={cn('sr-only', parentClassName && 'hidden')}>, </span>
          <span className="truncate">{child.name}</span>
        </>
      )}
    </span>
  )
}
