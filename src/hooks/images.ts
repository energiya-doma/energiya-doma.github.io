import { useEffect, useState } from 'react'

export interface MascotOption {
  id: string
  name: string
  image: string
}

export interface ImageConfig {
  dayCard: string
  /** Набор картинок для «Карточки дня»: каждый день следующая. */
  dayCards?: string[]
  mascot: string
  mascots?: MascotOption[]
  interior: string
  tea: string
  inspiration: string
}

const FALLBACK: ImageConfig = {
  dayCard: 'images/nature_hills.webp',
  mascot: 'images/mascot_house.webp',
  interior: 'images/interior_morning.webp',
  tea: 'images/tea_home.webp',
  inspiration: 'images/nature_hills.webp',
}

let cached: ImageConfig | null = null

/** Загружает список изображений из images.json, чтобы картинки можно было менять без правки кода. */
export function useImages(): ImageConfig {
  const [cfg, setCfg] = useState<ImageConfig>(cached ?? FALLBACK)
  useEffect(() => {
    if (cached) return
    fetch(`${import.meta.env.BASE_URL}images.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json) return
        cached = { ...FALLBACK, ...json }
        if (cached) setCfg(cached)
      })
      .catch(() => undefined)
  }, [])
  return cfg
}

export function imageUrl(path: string): string {
  if (/^(https?:)?\/\//.test(path) || path.startsWith('/')) return path
  return import.meta.env.BASE_URL + path
}
