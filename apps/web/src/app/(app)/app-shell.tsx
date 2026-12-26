'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChartColumn, ChevronRight, House, LogOut, MoreHorizontal, Palette, PieChart, PiggyBank, Plus, ReceiptText, Repeat, Target, WalletCards } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { queryKeys } from '@/lib/query-keys'
import { fetchAccountOptions, fetchCategories } from '@/lib/api/transactions'
import { listRecurring } from '@/lib/api/recurring'
import { dueNowCount, todayIso } from '@/lib/bills'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { TransactionDialog } from '@/components/transactions/TransactionDialog'
import { BrandMark } from '@/components/brand-mark'

type NavItem = { name: string; href: string; icon: React.ComponentType<{ className?: string }> }

// The four places people go most sit in the tab bar; the rest live under More.
const PRIMARY: NavItem[] = [
  { name: 'Home', href: '/dashboard', icon: House },
  { name: 'Activity', href: '/transactions', icon: ReceiptText },
  { name: 'Budgets', href: '/budgets', icon: Target },
]
const SECONDARY: NavItem[] = [
  { name: 'Insights', href: '/insights', icon: ChartColumn },
  { name: 'Accounts', href: '/accounts', icon: WalletCards },
  { name: 'Categories', href: '/categories', icon: PieChart },
  { name: 'Recurring', href: '/recurring', icon: Repeat },
  { name: 'Savings', href: '/savings', icon: PiggyBank },
  { name: 'Appearance', href: '/settings', icon: Palette },
]
/**
 * Bills due today or overdue, on the Recurring item and on More, which holds
 * it on phones. `decorative` when the control already says the count aloud.
 */
function DueBadge({ count, className, decorative }: { count: number; className?: string; decorative?: boolean }) {
  if (count === 0) return null
  return (
    <span
      aria-hidden={decorative || undefined}
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-full bg-warning-soft px-1.5 text-[11px] leading-5 font-bold text-warning tabular-nums',
        className,
      )}
    >
      {!decorative && <span className="sr-only">, </span>}
      {count}
      {!decorative && <span className="sr-only"> {count === 1 ? 'bill' : 'bills'} due</span>}
    </span>
  )
}

const DESKTOP: NavItem[] = [PRIMARY[0], PRIMARY[1], SECONDARY[0], PRIMARY[2], SECONDARY[1], SECONDARY[2], SECONDARY[3], SECONDARY[4]]

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + '/')
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, signOut, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)

  useEffect(() => {
    if (!loading && !user) router.push('/login')
  }, [user, loading, router])

  const queryClient = useQueryClient()
  // Accounts and categories for the Add sheet; fetched on first use, then cached.
  const loadOptions = async () => {
    const [accounts, categories] = await Promise.all([fetchAccountOptions(), fetchCategories()])
    return { accounts, categories }
  }
  const options = useQuery({
    queryKey: queryKeys.transactions.options,
    queryFn: loadOptions,
    enabled: Boolean(user) && addOpen,
  })
  // Shares its cache with the Recurring page and the dashboard's Bills card.
  const recurring = useQuery({
    queryKey: queryKeys.recurring.list,
    queryFn: listRecurring,
    enabled: Boolean(user),
  })
  const dueCount = dueNowCount(recurring.data ?? [], todayIso())

  if (!user) return null

  const userInitial = (user.name || user.email || 'U').charAt(0).toUpperCase()
  const userName = user.name || user.email?.split('@')[0]
  const moreActive = SECONDARY.some(item => isActive(pathname, item.href))

  const handleSignOut = async () => {
    setMoreOpen(false)
    await signOut()
    router.push('/login')
    router.refresh()
  }

  // With no account yet there is nothing to add a transaction to: go and create one.
  const openAdd = async () => {
    try {
      const data = await queryClient.fetchQuery({ queryKey: queryKeys.transactions.options, queryFn: loadOptions, staleTime: 30_000 })
      if (data.accounts.length === 0) {
        router.push('/accounts')
        return
      }
    } catch {
      // Open anyway; the sheet's own error handling takes over.
    }
    setAddOpen(true)
  }

  return (
    <div className="min-h-dvh bg-background">
      {/* Desktop: a slim sidebar. */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-border bg-sidebar lg:flex">
        <div className="flex h-16 items-center px-5">
          <Link href="/dashboard" className="rounded-md" aria-label="Spendio home">
            <BrandMark />
          </Link>
        </div>
        <div className="px-3 pb-3">
          <Button className="w-full" onClick={openAdd}>
            <Plus /> Add transaction
          </Button>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="space-y-0.5">
            {DESKTOP.map(item => {
              const active = isActive(pathname, item.href)
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                      active
                        ? 'bg-accent font-bold text-accent-foreground'
                        : 'font-semibold text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <item.icon className="h-[1.125rem] w-[1.125rem] shrink-0" />
                    <span className="flex-1">{item.name === 'Activity' ? 'Transactions' : item.name}</span>
                    {item.href === '/recurring' && <DueBadge count={dueCount} />}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="border-t border-border p-3">
          <Link
            href="/settings"
            aria-current={pathname === '/settings' ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
              pathname === '/settings'
                ? 'bg-accent font-bold text-accent-foreground'
                : 'font-semibold text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Palette className="h-[1.125rem] w-[1.125rem] shrink-0" /> Appearance
          </Link>
          <div className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-accent text-xs font-bold text-accent-foreground">{userInitial}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{userName}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
            <Button variant="ghost" size="icon-sm" aria-label="Sign out" title="Sign out" onClick={handleSignOut}>
              <LogOut />
            </Button>
          </div>
        </div>
      </aside>

      {/* Phones and tablets: a top bar with the wordmark and the person's initial. */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-background px-4 lg:hidden">
        <Link href="/dashboard" className="rounded-md" aria-label="Spendio home">
          <BrandMark size="sm" />
        </Link>
        <Link
          href="/settings"
          aria-label="Appearance settings"
          className="flex size-11 items-center justify-center rounded-full"
        >
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-accent text-sm font-bold text-accent-foreground">{userInitial}</AvatarFallback>
          </Avatar>
        </Link>
      </header>

      <div className="lg:pl-60">
        <main className="px-4 pt-2 pb-32 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12">
          {/* Data pages use the screen they are given; the cap only stops lines running across an ultrawide. */}
          <div className="mx-auto w-full max-w-[1920px]">{children}</div>
        </main>
      </div>

      {/* Tab bar: Add sits in the middle, under the thumb. */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 bg-card shadow-float pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-stretch px-1">
          {[PRIMARY[0], PRIMARY[1]].map(item => (
            <TabLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
          <li className="flex items-center justify-center">
            <button
              type="button"
              onClick={openAdd}
              aria-label="Add transaction"
              className="flex size-14 -translate-y-3 touch-manipulation items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_10px_24px_-8px_color-mix(in_oklab,var(--primary),transparent_35%)] transition-transform active:scale-95"
            >
              <Plus className="size-7" strokeWidth={2.5} />
            </button>
          </li>
          <TabLink item={PRIMARY[2]} active={isActive(pathname, PRIMARY[2].href)} />
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-label={dueCount > 0 ? `More, ${dueCount} ${dueCount === 1 ? 'bill' : 'bills'} due` : undefined}
              className={cn(
                'flex h-full w-full touch-manipulation flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors',
                moreActive ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              <span className="relative">
                <MoreHorizontal className="size-6" />
                <DueBadge count={dueCount} decorative className="absolute -top-1.5 left-4" />
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>More</DialogTitle>
            <DialogDescription className="truncate">{user.email}</DialogDescription>
          </DialogHeader>
          <DialogBody className="pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <ul className="overflow-hidden rounded-2xl bg-secondary">
              {SECONDARY.map(item => {
                const active = isActive(pathname, item.href)
                return (
                  <li key={item.href} className="border-b border-border last:border-b-0">
                    <Link
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex min-h-14 items-center gap-3 px-4 text-[0.9375rem] font-semibold transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                        active ? 'text-primary' : 'text-foreground',
                      )}
                    >
                      <span className="flex size-9 items-center justify-center rounded-xl bg-card text-foreground">
                        <item.icon className="size-[1.125rem]" />
                      </span>
                      <span className="flex-1">{item.name}</span>
                      {item.href === '/recurring' && <DueBadge count={dueCount} />}
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </Link>
                  </li>
                )
              })}
            </ul>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-3 flex min-h-14 w-full touch-manipulation items-center gap-3 rounded-2xl bg-secondary px-4 text-[0.9375rem] font-semibold text-destructive active:bg-muted"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-card">
                <LogOut className="size-[1.125rem]" />
              </span>
              Sign out
            </button>
          </DialogBody>
        </DialogContent>
      </Dialog>

      <TransactionDialog
        open={addOpen && Boolean(options.data)}
        onOpenChange={setAddOpen}
        editing={null}
        accounts={options.data?.accounts ?? []}
        categories={options.data?.categories ?? []}
      />
    </div>
  )
}

function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex h-full touch-manipulation flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors',
          active ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        <item.icon className="size-6" />
        {item.name}
      </Link>
    </li>
  )
}
