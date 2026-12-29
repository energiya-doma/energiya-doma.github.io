const KEY = 'energiya-doma:mascot'
const MASCOTS = ['house', 'cat', 'dog', 'bird', 'lion', 'bunny', 'fox', 'hedgehog', 'carrot', 'tomato', 'avocado', 'broccoli']

export const MASCOT_ICON_NOTE = 'Значок на экране телефона будет с тем талисманом, который выбран при добавлении на экран. Чтобы сменить значок, удалите приложение с экрана и добавьте заново.'

function updateLink(rel: string, href: string, type?: string) {
  let link = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (link && link.getAttribute('href') === href) return
  if (link) {
    // Заменяем элемент, чтобы браузер заново прочитал манифест и значки.
    const next = link.cloneNode() as HTMLLinkElement
    next.setAttribute('href', href)
    if (type) next.type = type
    link.replaceWith(next)
    return
  }
  link = document.createElement('link')
  link.rel = rel
  link.href = href
  if (type) link.type = type
  document.head.appendChild(link)
}

export function applyMascotIcons(id: string) {
  const base = import.meta.env.BASE_URL
  if (id === 'house' || !MASCOTS.includes(id)) {
    updateLink('icon', base + 'favicon.svg', 'image/svg+xml')
    updateLink('apple-touch-icon', base + 'apple-touch-icon.png')
    updateLink('manifest', base + 'manifest.webmanifest')
    return
  }
  updateLink('icon', `${base}icons/${id}-favicon.png`, 'image/png')
  updateLink('apple-touch-icon', `${base}icons/${id}-apple-touch-icon.png`)
  updateLink('manifest', `${base}manifest-${id}.webmanifest`)
}

function savedChoice(): string {
  try {
    return localStorage.getItem(KEY) ?? 'house'
  } catch {
    return 'house'
  }
}

export function initMascotIcons() {
  applyMascotIcons(savedChoice())
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) applyMascotIcons(savedChoice())
  })
}
