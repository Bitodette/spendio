'use client'

import { useId } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { ChoiceChip } from '@/components/forms/choice-chip'
import { findCategoryGroup, groupCategories } from '@/lib/categories'
import { cn } from '@/lib/utils'
import type { CategoryRef } from '@/types/database'

type PickerCategory = CategoryRef & { color?: string | null }

/**
 * A category picker in two steps: the top-level categories as chips, then,
 * once one with subcategories is chosen, its subcategories in a row beneath.
 * The parent stays a valid choice on its own; a subcategory refines it.
 */
export function CategoryChips({
  categories, value, onChange, labelledBy,
}: {
  /** Already narrowed to the transaction's type. */
  categories: PickerCategory[]
  value: string | null
  onChange: (id: string | null) => void
  labelledBy: string
}) {
  const subId = useId()
  const groups = groupCategories(categories)
  const open = findCategoryGroup(groups, value)

  return (
    <div className="space-y-2">
      <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
        {groups.map(({ parent, children }) => {
          const isOpen = open?.parent.id === parent.id
          const child = isOpen ? children.find(c => c.id === value) : undefined
          return (
            <ChoiceChip
              key={parent.id}
              selected={isOpen}
              // Tapping the chosen parent clears it; tapping it while a subcategory is chosen steps back to the parent.
              onSelect={() => onChange(value === parent.id ? null : parent.id)}
              color={parent.color ?? null}
              aria-controls={isOpen && children.length > 0 ? subId : undefined}
            >
              {parent.name}
              {child ? (
                <>
                  <ChevronRight aria-hidden="true" className="-mx-1 size-3.5 opacity-60" />
                  <span className="sr-only">, </span>
                  {child.name}
                </>
              ) : children.length > 0 ? (
                <ChevronDown
                  aria-hidden="true"
                  className={cn('-ml-0.5 size-3.5 opacity-55 transition-transform', isOpen && 'rotate-180')}
                />
              ) : null}
            </ChoiceChip>
          )
        })}
        <ChoiceChip selected={value === null} onSelect={() => onChange(null)} muted>
          Uncategorized
        </ChoiceChip>
      </div>

      {open && open.children.length > 0 && (
        <div id={subId} className="rounded-2xl bg-secondary p-2">
          <p id={`${subId}-label`} className="px-1.5 pt-0.5 pb-2 text-xs font-medium text-muted-foreground">
            In {open.parent.name} <span className="font-normal">(optional)</span>
          </p>
          <div role="group" aria-labelledby={`${subId}-label`} className="flex flex-wrap gap-2">
            {open.children.map(child => (
              <ChoiceChip
                key={child.id}
                selected={value === child.id}
                // A second tap on the chosen subcategory goes back to just the parent.
                onSelect={() => onChange(value === child.id ? open.parent.id : child.id)}
                // Only its own colour: the parent's, repeated on every chip, would say nothing.
                color={child.color ?? null}
              >
                {child.name}
              </ChoiceChip>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
