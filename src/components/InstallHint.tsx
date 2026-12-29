import { useSyncExternalStore } from 'react'
import { Icon } from './Icons'
import { PageHeader } from './ui'
import { MASCOT_ICON_NOTE } from '../utils/mascotIcons'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Platform = 'ios' | 'chromium' | 'other'

const KEY = 'energiya-doma:install-hint'
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000

const IOS_STEPS = 'Нажмите «Поделиться» (квадрат со стрелкой) → «На экран Домой» → «Добавить»'
const ANDROID_STEPS = 'Меню браузера (⋮) → «Установить приложение» или «Добавить на главный экран»'
const IOS_WHY = 'На iPhone так ваши записи сохранятся надёжнее: Safari может удалить данные сайта, если вы долго его не открываете.'

let deferred: InstallEvent | null = null
let installed = false
let memoryDismiss = ''
let version = 0
const listeners = new Set<() => void>()

function emit() {
  version++
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

function detectPlatform(): Platform {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
  if (ios) {
    // Для других браузеров на iOS инструкция всегда доступна в разделе «Ещё».
    if (/CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser|Instagram|FBAN|FBAV/i.test(ua) || !/Safari/i.test(ua)) return 'other'
    return 'ios'
  }
  if (/Chrome|Chromium|Edg|OPR|YaBrowser|SamsungBrowser/i.test(ua)) return 'chromium'
  return 'other'
}

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(
    (m) => window.matchMedia?.('(display-mode: ' + m + ')').matches,
  )
}

function readDismiss(): string {
  try {
    return localStorage.getItem(KEY) ?? memoryDismiss
  } catch {
    return memoryDismiss
  }
}

function isDismissed(): boolean {
  const v = readDismiss()
  if (v === 'never') return true
  const until = Number(v)
  return Number.isFinite(until) && until > Date.now()
}

function dismiss(value: string) {
  memoryDismiss = value
  try {
    localStorage.setItem(KEY, value)
  } catch {
    /* останется скрытым до закрытия страницы */
  }
  emit()
}

/** Слушаем событие установки с самого запуска, до загрузки данных приложения. */
export function initInstallHint() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
    installed = false
    emit()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    deferred = null
    emit()
  })
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) emit()
  })
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', emit)
}

async function promptInstall() {
  const e = deferred
  if (!e) return
  deferred = null
  try {
    await e.prompt()
    const choice = await e.userChoice
    if (choice.outcome === 'accepted') installed = true
    else dismiss(String(Date.now() + SNOOZE_MS))
  } catch {
    /* покажем текстовую инструкцию */
  }
  emit()
}

function useInstallState() {
  useSyncExternalStore(subscribe, () => version)
  return {
    platform: detectPlatform(),
    hiddenInstalled: installed || isStandalone(),
    dismissed: isDismissed(),
    canPrompt: deferred !== null,
  }
}

function InstallButton() {
  return (
    <button className="btn primary install-btn" onClick={() => void promptInstall()}>
      <Icon name="download" />
      <span>Установить приложение</span>
    </button>
  )
}

export function InstallHint() {
  const s = useInstallState()
  if (s.hiddenInstalled || s.dismissed) return null
  if (s.platform === 'other' && !(s.canPrompt && !/iPhone|iPad|iPod/i.test(navigator.userAgent))) return null

  return (
    <aside className="install-card" aria-label="Установка на главный экран">
      <div className="install-head">
        <span className="install-ic"><Icon name="home" /></span>
        <div>
          <h3>Добавьте «Энергию дома» на главный экран</h3>
          <p>Приложение будет открываться одним нажатием, как обычное.</p>
        </div>
      </div>
      {s.platform === 'ios' ? (
        <>
          <p className="install-steps">{IOS_STEPS}</p>
          <p className="install-why">{IOS_WHY}</p>
        </>
      ) : s.canPrompt ? (
        <InstallButton />
      ) : (
        <p className="install-steps">{ANDROID_STEPS}</p>
      )}
      <div className="install-actions">
        <button className="install-later" onClick={() => dismiss(String(Date.now() + SNOOZE_MS))}>Позже</button>
        <button className="install-later" onClick={() => dismiss('never')}>Больше не показывать</button>
      </div>
    </aside>
  )
}

export function InstallHelp() {
  const s = useInstallState()
  return (
    <div className="page">
      <div className="install-back">
        <PageHeader title="Как установить на телефон" subtitle="Бесплатно, без загрузки из магазина приложений" />
      </div>
      {s.hiddenInstalled && <p className="tip">Приложение уже установлено на этом устройстве.</p>}
      {!s.hiddenInstalled && s.canPrompt && s.platform !== 'ios' && (
        <section className="card"><InstallButton /></section>
      )}
      <section className="card">
        <h2 className="card-title">iPhone и iPad (Safari)</h2>
        <p className="install-steps">{IOS_STEPS}</p>
        <p className="muted">{IOS_WHY}</p>
        <p className="hint">Если вы открыли ссылку внутри Instagram, сначала откройте её в Safari.</p>
      </section>
      <section className="card">
        <h2 className="card-title">Android и другие устройства (Chrome)</h2>
        <p className="install-steps">{ANDROID_STEPS}</p>
      </section>
      <section className="card">
        <h2 className="card-title">Значок с вашим талисманом</h2>
        <p className="muted">{MASCOT_ICON_NOTE}</p>
        <p className="hint">Перед удалением приложения с экрана сохраните резервную копию записей: «Ещё» → «Настройки и данные». На iPhone удаление приложения может стереть его данные.</p>
      </section>
      <section className="card">
        <h2 className="card-title">Как перенести записи</h2>
        <p className="muted">На iPhone приложение на главном экране может хранить данные отдельно от Safari. Чтобы перенести существующие записи, сохраните резервную копию в Safari и загрузите её в установленном приложении: «Ещё» → «Настройки и данные».</p>
      </section>
      <a className="btn ghost" href="#/more">Назад к разделу «Ещё»</a>
    </div>
  )
}
