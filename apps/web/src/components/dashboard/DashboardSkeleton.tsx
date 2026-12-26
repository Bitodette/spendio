/** Placeholder in the dashboard's own shape, so nothing jumps when data arrives. */
export function DashboardSkeleton() {
  const bar = 'animate-pulse rounded-md bg-muted'
  return (
    <div className="space-y-6 lg:space-y-8" aria-busy="true" aria-label="Loading your dashboard">
      <div className="space-y-6 xl:grid xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] xl:items-start xl:gap-8 xl:space-y-0">
        <div className="space-y-4">
          <div className="rounded-3xl bg-card p-5 shadow-card sm:p-6">
            <div className={`h-4 w-24 ${bar}`} />
            <div className={`mt-3 h-10 w-56 ${bar}`} />
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4">
              <div className="space-y-2"><div className={`h-3.5 w-16 ${bar}`} /><div className={`h-5 w-28 ${bar}`} /></div>
              <div className="space-y-2"><div className={`h-3.5 w-16 ${bar}`} /><div className={`h-5 w-28 ${bar}`} /></div>
            </div>
            <div className={`mt-4 h-3.5 w-40 ${bar}`} />
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map(i => <div key={i} className="h-[4.75rem] animate-pulse rounded-2xl bg-card shadow-card" />)}
          </div>
          <div>
            <div className={`mb-3 ml-1 h-5 w-44 ${bar}`} />
            <div className="overflow-hidden rounded-2xl bg-card shadow-card">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="flex min-h-16 items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
                  <div className="size-10 shrink-0 animate-pulse rounded-xl bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className={`h-3.5 w-32 ${bar}`} />
                    <div className={`h-3 w-24 ${bar}`} />
                  </div>
                  <div className={`h-4 w-20 ${bar}`} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-6">
          <div>
            <div className={`mb-3 ml-1 h-5 w-24 ${bar}`} />
            <div className="h-36 animate-pulse rounded-2xl bg-card shadow-card" />
          </div>
          <div>
            <div className={`mb-3 ml-1 h-5 w-24 ${bar}`} />
            <div className="h-28 animate-pulse rounded-2xl bg-card shadow-card" />
          </div>
        </div>
      </div>
    </div>
  )
}
