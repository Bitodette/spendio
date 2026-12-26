import { describe, expect, it } from 'vitest'
import { findCategoryGroup, groupCategories } from './categories'
import type { CategoryRef } from '../types/database'

const cat = (id: string, parent_id: string | null = null): CategoryRef => ({ id, name: id, parent_id, type: 'expense' })

const categories = [
  cat('makan-luar', 'makanan'),
  cat('makanan'),
  cat('transport'),
  cat('kopi', 'makanan'),
  cat('stray', 'deleted-parent'),
  cat('ojek', 'transport'),
]

describe('groupCategories', () => {
  it('puts each subcategory under its parent, in the order given', () => {
    expect(groupCategories(categories).map(g => [g.parent.id, g.children.map(c => c.id)])).toEqual([
      ['makanan', ['makan-luar', 'kopi']],
      ['transport', ['ojek']],
      ['stray', []],
    ])
  })

  it('finds the group of a parent or a subcategory', () => {
    const groups = groupCategories(categories)
    expect(findCategoryGroup(groups, 'kopi')?.parent.id).toBe('makanan')
    expect(findCategoryGroup(groups, 'transport')?.parent.id).toBe('transport')
    expect(findCategoryGroup(groups, null)).toBeUndefined()
    expect(findCategoryGroup(groups, 'missing')).toBeUndefined()
  })
})
