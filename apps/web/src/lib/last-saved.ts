'use client'

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'

// Kept outside the 'transactions' key so invalidating transaction data never touches it.
const KEY = ['ui', 'last-saved-transaction'] as const

/** Remember the transaction just saved, so lists can briefly mark where it landed. */
export function markSavedTransaction(queryClient: QueryClient, id: string) {
  queryClient.setQueryData(KEY, id)
}

export function useLastSavedTransaction() {
  const queryClient = useQueryClient()
  const { data } = useQuery<string | null>({
    queryKey: KEY,
    queryFn: () => null,
    enabled: false,
    staleTime: Infinity,
    gcTime: Infinity,
  })
  return {
    id: data ?? null,
    // Called once the row's highlight has played, so it doesn't replay on the next visit.
    clear: () => queryClient.setQueryData(KEY, null),
  }
}
