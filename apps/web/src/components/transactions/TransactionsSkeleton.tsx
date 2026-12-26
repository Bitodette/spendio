export function TransactionsSkeleton() {
  return (
    <>
      <DesktopSkeleton />
      <PhoneSkeleton />
    </>
  )
}

/** Mirrors the desktop table layout: toolbar, then table and detail panel side by side. */
function DesktopSkeleton() {
  return (
    <div aria-hidden="true" className="hidden h-[calc(100dvh_-_var(--spacing)_*_22)] min-h-[34rem] flex-col gap-5 lg:flex">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="mb-2 h-9 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-72 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-10 w-40 animate-pulse rounded-xl bg-muted" />
      </div>
      <div className="rounded-2xl bg-card shadow-card">
        <div className="flex gap-2 p-3">
          <div className="h-11 flex-1 animate-pulse rounded-xl bg-muted" />
          <div className="h-11 w-40 animate-pulse rounded-xl bg-muted" />
          <div className="h-11 w-44 animate-pulse rounded-xl bg-muted" />
          <div className="h-11 w-48 animate-pulse rounded-xl bg-muted" />
        </div>
        <div className="flex items-center gap-6 border-t border-border px-4 py-3.5">
          {[1, 2, 3].map(item => <div key={item} className="h-4 w-36 animate-pulse rounded bg-muted" />)}
          <div className="ml-auto h-4 w-32 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_20rem] grid-rows-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="overflow-hidden rounded-2xl bg-card shadow-card">
          <div className="flex h-10 items-center justify-between border-b border-border px-4">
            <div className="h-3 w-24 animate-pulse rounded bg-muted" />
            <div className="h-3 w-16 animate-pulse rounded bg-muted" />
          </div>
          <div className="border-b border-border bg-secondary px-4 py-2.5">
            <div className="h-3 w-32 animate-pulse rounded bg-muted" />
          </div>
          <div className="divide-y divide-border">
            {[1, 2, 3, 4, 5, 6].map(item => (
              <div key={item} className="flex h-12 items-center gap-3 px-4">
                <div className="size-8 shrink-0 animate-pulse rounded-lg bg-muted" />
                <div className="h-3.5 w-44 max-w-full animate-pulse rounded bg-muted" />
                <div className="ml-auto h-3.5 w-24 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl bg-card p-5 shadow-card">
          <div className="size-10 animate-pulse rounded-xl bg-muted" />
          <div className="mt-3 h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-3 w-56 max-w-full animate-pulse rounded bg-muted" />
        </div>
      </div>
    </div>
  )
}

function PhoneSkeleton() {
  return (
    <div className="space-y-8 lg:hidden">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 h-9 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="h-10 w-40 animate-pulse rounded-lg bg-muted" />
      </div>

      <div>
        <div className="mb-2 flex items-end justify-between">
          <div className="h-3 w-16 animate-pulse rounded bg-muted" />
          <div className="h-3 w-20 animate-pulse rounded bg-muted" />
        </div>
        <div className="grid overflow-hidden rounded-2xl bg-card shadow-card sm:grid-cols-3 sm:divide-x sm:divide-border">
          {[1, 2, 3].map(item => (
            <div key={item} className="flex min-w-0 items-center justify-between gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:block sm:border-b-0 sm:p-5">
              <div className="mb-2 h-3 w-16 animate-pulse rounded bg-muted" />
              <div className="h-7 w-28 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="h-10 flex-1 animate-pulse rounded-lg bg-muted" />
          <div className="flex gap-2">
            <div className="h-10 w-36 animate-pulse rounded-lg bg-muted" />
            <div className="h-10 w-24 animate-pulse rounded-lg bg-muted" />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-card shadow-card">
        <div className="border-b border-border bg-muted/40 px-4 py-2">
          <div className="h-3 w-40 animate-pulse rounded bg-muted" />
        </div>
        <div className="divide-y divide-border">
          {[1, 2, 3, 4].map(item => (
            <div key={item} className="flex items-center gap-3 px-4 py-3">
              <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-muted" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-40 max-w-full animate-pulse rounded bg-muted" />
                <div className="h-3 w-28 animate-pulse rounded bg-muted" />
              </div>
              <div className="h-4 w-24 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
