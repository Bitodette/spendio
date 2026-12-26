function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-secondary ${className}`} />
}

/** The Insights page's shape while its figures load. */
export function InsightsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading insights">
      <div className="grid overflow-hidden rounded-2xl bg-card shadow-card sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="space-y-2 border-b border-border p-4 sm:p-5 xl:border-b-0">
            <Block className="h-4 w-20" />
            <Block className="h-7 w-32" />
            <Block className="hidden h-4 w-36 sm:block" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-card p-5 shadow-card">
        <Block className="h-5 w-28" />
        <Block className="mt-5 h-[240px] w-full xl:h-[300px]" />
      </div>
      <div className="grid gap-6 rounded-2xl bg-card p-5 shadow-card lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-3">
          <Block className="h-5 w-44" />
          {[0, 1, 2, 3, 4].map(i => <Block key={i} className="h-11 w-full" />)}
        </div>
        <div className="space-y-3">
          <Block className="h-10 w-full" />
          <Block className="h-[120px] w-full" />
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="rounded-2xl bg-card p-5 shadow-card"><Block className="h-64 w-full" /></div>
        <div className="rounded-2xl bg-card p-5 shadow-card"><Block className="h-64 w-full" /></div>
      </div>
    </div>
  )
}
