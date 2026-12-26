import type { CategoryRef } from '../types/database'

export interface CategoryGroup<T extends CategoryRef> {
  parent: T
  children: T[]
}

/**
 * Each top-level category with its subcategories, in the order given. A
 * subcategory whose parent is not in the list stands alone, after the rest.
 */
export function groupCategories<T extends CategoryRef>(categories: T[]): CategoryGroup<T>[] {
  const ids = new Set(categories.map(category => category.id))
  const roots = categories.filter(category => category.parent_id === null)
  const orphans = categories.filter(category => category.parent_id !== null && !ids.has(category.parent_id))
  return [
    ...roots.map(parent => ({
      parent,
      children: categories.filter(category => category.parent_id === parent.id),
    })),
    ...orphans.map(parent => ({ parent, children: [] })),
  ]
}

/** The group a category belongs to, as its parent or one of its subcategories. */
export function findCategoryGroup<T extends CategoryRef>(
  groups: CategoryGroup<T>[],
  id: string | null | undefined,
): CategoryGroup<T> | undefined {
  if (!id) return undefined
  return groups.find(group => group.parent.id === id || group.children.some(child => child.id === id))
}

