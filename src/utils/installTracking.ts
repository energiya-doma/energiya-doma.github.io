type GoatEvent = { path: string; title: string; event: true }

type GoatCounter = {
  count?: (vars: GoatEvent) => void
}

const SESSION_KEY = 'energiya-doma:analytics:open-from-icon'
const DEVICE_KEY = 'energiya-doma:analytics:installed-device'
const RETRY_MS = 500
const MAX_ATTEMPTS = 20

let initialized = false

function skipped(): boolean {
  try {
    return window.localStorage.getItem('skipgc') === 't'
  } catch {
    return false
  }
}

function readFlag(storage: 'localStorage' | 'sessionStorage', key: string): boolean {
  try {
    return window[storage].getItem(key) === '1'
  } catch {
    return false
  }
}

function writeFlag(storage: 'localStorage' | 'sessionStorage', key: string): void {
  try {
    window[storage].setItem(key, '1')
  } catch {
    // Учёт статистики не должен мешать работе приложения.
  }
}

function send(event: GoatEvent, onSent?: () => void): void {
  let attempts = 0
  const attempt = () => {
    try {
      if (skipped()) return
      const gc = (window as Window & { goatcounter?: GoatCounter }).goatcounter
      if (typeof gc?.count === 'function') {
        // Другая вкладка могла уже отправить событие, пока загружался счётчик.
        if (event.path === 'installed-device' && readFlag('localStorage', DEVICE_KEY)) return
        if (event.path === 'open-from-icon' && readFlag('sessionStorage', SESSION_KEY)) return
        gc.count(event)
        onSent?.()
        return
      }
    } catch {
      return
    }
    attempts += 1
    if (attempts < MAX_ATTEMPTS) window.setTimeout(attempt, RETRY_MS)
  }
  attempt()
}

export function initInstallTracking(): void {
  if (initialized) return
  initialized = true

  window.addEventListener('appinstalled', () => {
    send({ path: 'install', title: 'Установили приложение', event: true })
  })

  try {
    const standalone =
      (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    if (!standalone || skipped()) return

    if (!readFlag('sessionStorage', SESSION_KEY)) {
      send(
        { path: 'open-from-icon', title: 'Открыли с иконки', event: true },
        () => writeFlag('sessionStorage', SESSION_KEY),
      )
    }
    if (!readFlag('localStorage', DEVICE_KEY)) {
      send(
        { path: 'installed-device', title: 'Новое устройство с иконкой', event: true },
        () => writeFlag('localStorage', DEVICE_KEY),
      )
    }
  } catch {
    // Ошибка счётчика не должна мешать работе приложения.
  }
}
