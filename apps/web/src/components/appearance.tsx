'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import {
  APPEARANCE_PREFERENCE_KEY,
  APPEARANCE_STORAGE_KEY,
  DEFAULT_APPEARANCE,
  applyAppearance,
  parseAppearance,
  readStoredAppearance,
  sameAppearance,
  storeAppearance,
  type Appearance,
} from '@/lib/appearance'
import { getPreference, setPreference } from '@/lib/api/preferences'
import { useAuth } from '@/lib/auth'

/* A tiny store shared by every component on the page. */

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error'

let current: Appearance = DEFAULT_APPEARANCE
let syncStatus: SyncStatus = 'idle'
let loaded = false
let changedByUser = false
const listeners = new Set<() => void>()
const savers = new Set<(appearance: Appearance) => void>()

function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  current = readStoredAppearance() ?? DEFAULT_APPEARANCE
}

function emit() {
  for (const listener of listeners) listener()
}

function commit(next: Appearance, fromUser: boolean) {
  load()
  if (sameAppearance(next, current)) return
  current = next
  applyAppearance(next)
  storeAppearance(next)
  if (fromUser) {
    changedByUser = true
    for (const save of savers) save(next)
  }
  emit()
}

function setSyncStatus(status: SyncStatus) {
  syncStatus = status
  emit()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const getSnapshot = () => {
  load()
  return current
}
const getServerSnapshot = () => DEFAULT_APPEARANCE

export function useAppearance() {
  const appearance = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const status = useSyncExternalStore(subscribe, () => syncStatus, () => 'idle' as SyncStatus)
  const update = useCallback((patch: Partial<Appearance>) => commit({ ...getSnapshot(), ...patch }, true), [])
  const reset = useCallback(() => commit(DEFAULT_APPEARANCE, true), [])
  return { appearance, update, reset, syncStatus: status }
}

/**
 * Mounted once in the root layout: re-applies on "system" mode changes and
 * picks up changes made in another tab.
 */
export function AppearanceWatcher() {
  useEffect(() => {
    load()
    applyAppearance(current)
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onScheme = () => {
      if (current.mode === 'system') applyAppearance(current)
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key !== APPEARANCE_STORAGE_KEY) return
      const next = readStoredAppearance()
      if (next) commit(next, false)
    }
    media.addEventListener('change', onScheme)
    window.addEventListener('storage', onStorage)
    return () => {
      media.removeEventListener('change', onScheme)
      window.removeEventListener('storage', onStorage)
    }
  }, [])
  return null
}

/**
 * Mounted inside the signed-in area: loads the saved appearance from the
 * account and saves changes back, so it follows the user across devices.
 */
export function AppearanceSync() {
  const { user } = useAuth()
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    getPreference<unknown>(APPEARANCE_PREFERENCE_KEY)
      .then(value => {
        // A change made while this request was in flight wins over the stored one.
        if (cancelled || changedByUser) return
        if (value == null) {
          if (!sameAppearance(getSnapshot(), DEFAULT_APPEARANCE)) {
            void setPreference(APPEARANCE_PREFERENCE_KEY, getSnapshot()).catch(() => {})
          }
          return
        }
        commit(parseAppearance(value), false)
      })
      .catch(() => {
        // Offline or signed out mid-request: the device copy still applies.
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const save = (appearance: Appearance) => {
      clearTimeout(timer)
      setSyncStatus('saving')
      timer = setTimeout(() => {
        setPreference(APPEARANCE_PREFERENCE_KEY, appearance)
          .then(() => setSyncStatus('saved'))
          .catch(() => setSyncStatus('error'))
      }, 500)
    }
    savers.add(save)
    return () => {
      savers.delete(save)
      clearTimeout(timer)
    }
  }, [userId])

  return null
}
