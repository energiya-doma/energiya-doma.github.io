import { useEffect, useState } from 'react'

/** Простой роутер на hash: работает на GitHub Pages без настройки сервера. */
export function useRoute(): string {
  const read = () => {
    const h = window.location.hash.replace(/^#/, '')
    return h || '/'
  }
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const onChange = () => {
      setRoute(read())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function navigate(path: string) {
  window.location.hash = path
}
