// Хранение данных: IndexedDB для основных данных, localStorage для настроек.
import type { AppData, Settings } from './types'

const DB_NAME = 'energiya-doma'
const STORE = 'kv'
const DATA_KEY = 'appData'
const SETTINGS_KEY = 'energiya-doma:settings'
const BACKUP_KEY = 'energiya-doma:backup'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(key)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error)
  })
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function idbDelete(key: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function loadData(): Promise<AppData | undefined> {
  try {
    return await idbGet<AppData>(DATA_KEY)
  } catch {
    // Если IndexedDB недоступна (например, приватный режим), пробуем localStorage.
    try {
      const raw = localStorage.getItem(BACKUP_KEY)
      return raw ? (JSON.parse(raw) as AppData) : undefined
    } catch {
      return undefined
    }
  }
}

export async function saveData(data: AppData): Promise<void> {
  try {
    await idbSet(DATA_KEY, data)
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(BACKUP_KEY, JSON.stringify(data))
  } catch {
    /* ignore */
  }
}

export async function clearData(): Promise<void> {
  try {
    await idbDelete(DATA_KEY)
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(BACKUP_KEY)
  } catch {
    /* ignore */
  }
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) return { name: '', ...(JSON.parse(raw) as Partial<Settings>) }
  } catch {
    /* ignore */
  }
  return { name: '' }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
  } catch {
    /* ignore */
  }
}
