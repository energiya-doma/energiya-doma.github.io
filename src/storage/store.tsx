import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppData, Settings } from './types'
import { clearData, loadData, loadSettings, saveData, saveSettings } from './db'
import { createDefaultData, normalizeData } from '../data/defaults'
import { mondayOf, todayISO } from '../utils/dates'

interface StoreValue {
  data: AppData
  ready: boolean
  update: (fn: (draft: AppData) => AppData) => void
  replaceAll: (next: AppData) => void
  resetAll: () => Promise<void>
  settings: Settings
  setSettings: (s: Settings) => void
}

const StoreContext = createContext<StoreValue | null>(null)

/** Снимает отметки с ежедневных дел в новый день и с недельного плана в новую неделю. */
function applyResets(data: AppData): AppData {
  const today = todayISO()
  const monday = mondayOf(today)
  let cleaning = data.cleaning
  if (cleaning.dailyResetOn !== today) {
    cleaning = { ...cleaning, daily: cleaning.daily.map((t) => ({ ...t, done: false })), dailyResetOn: today }
  }
  if (mondayOf(cleaning.weeklyResetOn || today) !== monday) {
    const weekly: typeof cleaning.weekly = {}
    for (const k of Object.keys(cleaning.weekly)) weekly[k] = cleaning.weekly[k].map((t) => ({ ...t, done: false }))
    cleaning = { ...cleaning, weekly, weeklyResetOn: today }
  }
  return cleaning === data.cleaning ? data : { ...data, cleaning }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => createDefaultData())
  const [ready, setReady] = useState(false)
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings())
  const saveTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    loadData().then((saved) => {
      if (cancelled) return
      const next = applyResets(normalizeData(saved))
      setData(next)
      setReady(true)
      void saveData(next)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const persist = useCallback((next: AppData) => {
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => void saveData(next), 150)
  }, [])

  const update = useCallback(
    (fn: (draft: AppData) => AppData) => {
      setData((prev) => {
        const next = fn(prev)
        persist(next)
        return next
      })
    },
    [persist],
  )

  const replaceAll = useCallback(
    (next: AppData) => {
      const normalized = normalizeData(next)
      setData(normalized)
      void saveData(normalized)
    },
    [],
  )

  const resetAll = useCallback(async () => {
    await clearData()
    const fresh = createDefaultData()
    setData(fresh)
    void saveData(fresh)
  }, [])

  const setSettings = useCallback((s: Settings) => {
    setSettingsState(s)
    saveSettings(s)
  }, [])

  const value = useMemo(
    () => ({ data, ready, update, replaceAll, resetAll, settings, setSettings }),
    [data, ready, update, replaceAll, resetAll, settings, setSettings],
  )

  return createElement(StoreContext.Provider, { value }, children)
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
