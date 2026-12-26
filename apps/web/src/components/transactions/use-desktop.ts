'use client'

import { useSyncExternalStore } from 'react'

// Tailwind's `lg`: from here the Transactions page becomes a table with a detail panel.
const DESKTOP_QUERY = '(min-width: 64rem)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  )
}
