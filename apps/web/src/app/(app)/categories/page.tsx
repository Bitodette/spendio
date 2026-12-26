'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Folder, Pencil, Plus, Trash2 } from 'lucide-react'
import { CategoryGlyph } from '@/components/category-glyph'
import { useAuth } from '@/lib/auth'
import {
  createCategory, deleteCategory, listCategories, updateCategory,
  type CategoryInput, type CategoryRow as Category,
} from '@/lib/api/categories'
import { cn } from '@/lib/utils'
import { queryKeys } from '@/lib/query-keys'
import { invalidateCategoryQueries } from '@/lib/query-invalidation'
import { Button } from '@/components/ui/button'
import { ErrorNotice } from '@/components/ui/error-notice'
import { InlineConfirm } from '@/components/ui/inline-confirm'
import { SuccessNotice } from '@/components/ui/success-notice'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CategoryFormDialog } from '@/components/forms/category-form-dialog'

export default function CategoriesPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [addParentId, setAddParentId] = useState('')
  const [activeTab, setActiveTab] = useState<'income' | 'expense'>('expense')
  const [expandedParents, setExpandedParents] = useState<Set<string>>(new Set())
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 3000)
    return () => clearTimeout(timer)
  }, [notice])

  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories.list,
    queryFn: listCategories,
    enabled: Boolean(user),
  })
  const categories = categoriesQuery.data ?? []
  const loading = categoriesQuery.isPending

  const saveMutation = useMutation({
    mutationFn: async (input: CategoryInput) => {
      if (editingCategory) {
        await updateCategory(editingCategory.id, input)
      } else {
        await createCategory(input)
      }
    },
    onSuccess: async () => {
      const message = editingCategory ? 'Category updated' : 'Category added'
      setDialogOpen(false)
      setNotice(message)
      await invalidateCategoryQueries(queryClient)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: async () => {
      setConfirmingId(null)
      setNotice('Category deleted')
      await invalidateCategoryQueries(queryClient)
    },
  })

  const parents = categories.filter(c => c.parent_id === null)
  const childrenMap = categories.reduce((acc, c) => {
    if (c.parent_id) {
      if (!acc[c.parent_id]) acc[c.parent_id] = []
      acc[c.parent_id].push(c)
    }
    return acc
  }, {} as Record<string, Category[]>)

  const filteredParents = parents.filter(p => p.type === activeTab)
  const counts = {
    expense: categories.filter(c => c.type === 'expense').length,
    income: categories.filter(c => c.type === 'income').length,
  }

  // The wide layout's first column holds the first half, rounded up.
  const half = Math.ceil(filteredParents.length / 2)

  const toggleExpand = (id: string) => {
    const next = new Set(expandedParents)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setExpandedParents(next)
  }

  const openAddDialog = (parentId?: string) => {
    saveMutation.reset()
    deleteMutation.reset()
    setConfirmingId(null)
    setEditingCategory(null)
    setAddParentId(parentId || '')
    setDialogOpen(true)
  }

  const openEditDialog = (cat: Category) => {
    saveMutation.reset()
    deleteMutation.reset()
    setConfirmingId(null)
    setEditingCategory(cat)
    setAddParentId('')
    setDialogOpen(true)
  }

  const handleDelete = (id: string) => {
    deleteMutation.reset()
    deleteMutation.mutate(id)
  }

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 h-9 w-56 animate-pulse rounded bg-muted" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="h-10 w-36 animate-pulse rounded-lg bg-muted" />
        </div>
        <div>
          <div className="mb-3 flex items-center justify-between">
            <div className="h-4 w-32 animate-pulse rounded bg-muted" />
            <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />
          </div>
          <div className="overflow-hidden rounded-2xl bg-card shadow-card">
            {[1, 2, 3, 4].map(item => (
              <div key={item} className="border-b border-border p-4 last:border-b-0">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 animate-pulse rounded-xl bg-muted" />
                  <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (categoriesQuery.isError && !categoriesQuery.data) {
    return (
      <ErrorNotice
        error={categoriesQuery.error}
        onRetry={() => categoriesQuery.refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
        <div className="contents">
          <h1 className="text-[1.75rem] leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl">Categories</h1>
          <p className="col-span-2 row-start-2 text-sm text-muted-foreground">Organize income and expenses into clear groups</p>
        </div>
        <Button onClick={() => openAddDialog()} className="col-start-2 row-start-1 shrink-0">
          <Plus /> Add category
        </Button>
      </div>

      {categoriesQuery.isError && (
        <ErrorNotice
          error={categoriesQuery.error}
          onRetry={() => categoriesQuery.refetch()}
        />
      )}

      {deleteMutation.error && <ErrorNotice error={deleteMutation.error} />}

      <SuccessNotice message={notice} />

      <section>
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Your categories
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Group transactions with one level of subcategories.
            </p>
          </div>
          <Tabs value={activeTab} onValueChange={v => setActiveTab(v as 'expense' | 'income')}>
            <TabsList className="w-full sm:w-auto">
              <TabsTrigger value="expense" className="flex-1 gap-1.5 sm:flex-none">
                Expense
                <span className="rounded-full bg-muted px-1.5 text-[11px] tabular-nums text-muted-foreground">
                  {counts.expense}
                </span>
              </TabsTrigger>
              <TabsTrigger value="income" className="flex-1 gap-1.5 sm:flex-none">
                Income
                <span className="rounded-full bg-muted px-1.5 text-[11px] tabular-nums text-muted-foreground">
                  {counts.income}
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="overflow-hidden rounded-2xl bg-card shadow-card">
          {filteredParents.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                <Folder className="size-5" />
              </div>
              <p className="text-[0.9375rem] font-bold text-foreground">
                No {activeTab} categories yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Create your first {activeTab} category to start grouping transactions.
              </p>
              <Button onClick={() => openAddDialog()} className="mt-5">
                <Plus /> Add category
              </Button>
            </div>
          ) : (
            // Wide screens: two columns, so a row's actions stay near its name. Each column runs top to
            // bottom on its own (the first half, then the rest), so opening a group moves only the rows
            // under it, never the row beside it.
            <div className="2xl:grid 2xl:grid-cols-2">
              {[filteredParents.slice(0, half), filteredParents.slice(half)].map((column, columnIndex) => (
                <div key={columnIndex} className={cn(columnIndex === 0 && '2xl:border-r 2xl:border-border')}>
                  {column.map(parent => {
                    const children = childrenMap[parent.id] || []
                    const isExpanded = expandedParents.has(parent.id)
                    const color = parent.color || '#3B82F6'

                    return (
                      <div
                        key={parent.id}
                        // The first column's last row keeps its rule below 1536px, where the second column follows it.
                        className={cn('border-b border-border', columnIndex === 0 ? '2xl:last:border-b-0' : 'last:border-b-0')}
                      >
                        <div className="flex min-h-16 items-center gap-1 py-2 pr-2 pl-4 sm:gap-2">
                          {/* With subcategories, the name itself expands the group: a big target, no extra column. */}
                          {(() => {
                            const label = (
                              <>
                                <CategoryGlyph name={parent.name} type={parent.type} color={color} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[0.9375rem] font-semibold text-foreground">{parent.name}</span>
                                  <span className="flex items-center gap-1 text-[0.8125rem] text-muted-foreground">
                                    {children.length > 0
                                      ? `${children.length} ${children.length === 1 ? 'subcategory' : 'subcategories'}`
                                      : 'Top-level category'}
                                    {children.length > 0 && (
                                      <ChevronDown
                                        className={cn('size-4 transition-transform', !isExpanded && '-rotate-90')}
                                        aria-hidden="true"
                                      />
                                    )}
                                  </span>
                                </span>
                              </>
                            )
                            return children.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => toggleExpand(parent.id)}
                                aria-expanded={isExpanded}
                                className="-my-2 -ml-2 flex min-h-14 min-w-0 flex-1 touch-manipulation items-center gap-3 rounded-xl py-2 pl-2 text-left transition-colors hover:bg-muted"
                              >
                                {label}
                              </button>
                            ) : (
                              <div className="flex min-w-0 flex-1 items-center gap-3">{label}</div>
                            )
                          })()}

                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              aria-label={`Add subcategory to ${parent.name}`}
                              title="Add subcategory"
                              onClick={() => openAddDialog(parent.id)}
                              className="flex size-11 touch-manipulation items-center justify-center rounded-xl text-muted-foreground transition-colors sm:size-10 hover:bg-muted hover:text-foreground"
                            >
                              <Plus className="size-5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit ${parent.name}`}
                              title="Edit"
                              onClick={() => openEditDialog(parent)}
                              className="flex size-11 touch-manipulation items-center justify-center rounded-xl text-muted-foreground transition-colors sm:size-10 hover:bg-muted hover:text-foreground"
                            >
                              <Pencil className="size-[1.125rem]" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${parent.name}`}
                              title="Delete"
                              onClick={() => {
                                deleteMutation.reset()
                                setConfirmingId(parent.id)
                              }}
                              className="flex size-11 touch-manipulation items-center justify-center rounded-xl text-muted-foreground transition-colors sm:size-10 hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="size-[1.125rem]" />
                            </button>
                          </div>
                        </div>

                        {confirmingId === parent.id && (
                          <div className="px-3 pb-3 sm:pl-14">
                            <InlineConfirm
                              title={`Delete “${parent.name}”?`}
                              description={
                                children.length > 0
                                  ? `Its ${children.length === 1 ? 'subcategory' : 'subcategories'} will move to the top level, and related transactions will become uncategorized.`
                                  : 'Related transactions will keep their history but become uncategorized.'
                              }
                              onCancel={() => setConfirmingId(null)}
                              onConfirm={() => handleDelete(parent.id)}
                              isPending={deleteMutation.isPending && deleteMutation.variables === parent.id}
                            />
                          </div>
                        )}

                        {isExpanded && children.length > 0 && (
                          <div className="ml-9 border-l border-border sm:ml-12">
                            {children.map(child => {
                              const childColor = child.color || color
                              return (
                                <div key={child.id}>
                                  <div className="flex min-h-13 items-center gap-3 py-1 pr-2 pl-3">
                                    <span
                                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                                      style={{ backgroundColor: childColor }}
                                      aria-hidden="true"
                                    />
                                    <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-foreground">
                                      {child.name}
                                    </span>
                                    <div className="flex shrink-0 items-center gap-0.5">
                                      <button
                                        type="button"
                                        aria-label={`Edit ${child.name}`}
                                        title="Edit"
                                        onClick={() => openEditDialog(child)}
                                        className="flex size-11 touch-manipulation items-center justify-center rounded-xl text-muted-foreground transition-colors sm:size-10 hover:bg-muted hover:text-foreground"
                                      >
                                        <Pencil className="size-[1.125rem]" />
                                      </button>
                                      <button
                                        type="button"
                                        aria-label={`Delete ${child.name}`}
                                        title="Delete"
                                        onClick={() => {
                                          deleteMutation.reset()
                                          setConfirmingId(child.id)
                                        }}
                                        className="flex size-11 touch-manipulation items-center justify-center rounded-xl text-muted-foreground transition-colors sm:size-10 hover:bg-destructive/10 hover:text-destructive"
                                      >
                                        <Trash2 className="size-[1.125rem]" />
                                      </button>
                                    </div>
                                  </div>
                                  {confirmingId === child.id && (
                                    <InlineConfirm
                                      title={`Delete “${child.name}”?`}
                                      description="Related transactions will keep their history but become uncategorized."
                                      className="mx-3 mb-3"
                                      onCancel={() => setConfirmingId(null)}
                                      onConfirm={() => handleDelete(child.id)}
                                      isPending={deleteMutation.isPending && deleteMutation.variables === child.id}
                                    />
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <CategoryFormDialog
        open={dialogOpen}
        onOpenChange={open => {
          setDialogOpen(open)
          if (!open) saveMutation.reset()
        }}
        category={editingCategory}
        type={activeTab}
        parentId={addParentId || undefined}
        parents={parents}
        onSubmit={values => saveMutation.mutate(values)}
        isPending={saveMutation.isPending}
        error={saveMutation.error}
      />
    </div>
  )
}
