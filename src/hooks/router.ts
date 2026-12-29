import { useEffect, useState } from 'react'

/** Старая ссылка на удалённую страницу ведёт на главную. */
function redirectLegacyRoute() {
  const h = window.location.hash.replace(/^#/, '')
  if (h.split('/').filter(Boolean)[0] === 'install') {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + '#/')
  }
}

/** Простой роутер на hash: работает на GitHub Pages без настройки сервера. */
export function useRoute(): string {
  const read = () => {
    redirectLegacyRoute()
    const h = window.location.hash.replace(/^#/, '')
    return h || '/'
  }
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const onChange = (event: HashChangeEvent) => {
      setRoute(read())
      window.scrollTo(0, 0)
      // Первый просмотр считает сам GoatCounter.
      try {
        const previous = new URL(event.oldURL).hash.replace(/^#/, '') || '/'
        const path = read()
        const gc = (window as Window & { goatcounter?: { count?: (vars: { path: string }) => void } }).goatcounter
        if (previous !== path && navigator.onLine && typeof gc?.count === 'function') {
          gc.count({ path })
        }
      } catch {
        // Ошибка счётчика не должна мешать работе приложения.
      }
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function navigate(path: string) {
  window.location.hash = path
}
