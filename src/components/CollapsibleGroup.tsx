import { useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'

/** Раскрытые группы хранятся только в памяти и при новом входе снова свёрнуты. */
export function useCollapsibleGroups() {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const [reveal, setReveal] = useState<{ id: string } | null>(null)

  const isOpen = (id: string) => expanded.has(id)
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const expand = (id: string, scroll = false) => {
    setExpanded((prev) => new Set(prev).add(id))
    if (scroll) setReveal({ id })
  }
  const remove = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  const rename = (from: string, to: string) =>
    setExpanded((prev) => {
      if (!prev.has(from)) return prev
      const next = new Set(prev)
      next.delete(from)
      next.add(to)
      return next
    })
  const reset = () => {
    setExpanded(new Set())
    setReveal(null)
  }
  return { isOpen, toggle, expand, remove, rename, reset, reveal }
}

const handledReveals = new WeakSet<object>()

export type CollapsibleGroups = ReturnType<typeof useCollapsibleGroups>

interface Props {
  groups: CollapsibleGroups
  id: string
  title: string
  count: number
  countLabel?: string
  children: ReactNode
}

export function CollapsibleGroup({ groups, id, title, count, countLabel = 'Количество', children }: Props) {
  const panelId = useId()
  const open = groups.isOpen(id)
  const { reveal } = groups

  useEffect(() => {
    if (!open || reveal?.id !== id || handledReveals.has(reveal)) return
    handledReveals.add(reveal)
    const panel = document.getElementById(panelId)
    const section = panel?.parentElement
    if (!panel || !section) return
    const header = section.querySelector('.collapsible-toggle') ?? section
    const rect = header.getBoundingClientRect()
    const navRect = document.querySelector('nav.nav')?.getBoundingClientRect()
    const visibleBottom = navRect && navRect.height > 0 && navRect.top > window.innerHeight / 2 ? navRect.top : window.innerHeight
    const bottom = panel.getBoundingClientRect().bottom
    if (rect.top < 0 || Math.min(bottom, rect.bottom + 80) > visibleBottom) {
      window.scrollBy({ top: rect.top - 16, behavior: 'auto' })
    }
  }, [open, reveal, id, panelId])

  return (
    <section className={'card collapsible' + (open ? ' is-open' : '')} data-group={id}>
      <h2 className="collapsible-heading">
        <button
          type="button"
          className="collapsible-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => groups.toggle(id)}
        >
          <span className="collapsible-title">{title}</span>
          <span className={'collapsible-count' + (count === 0 ? ' zero' : '')} aria-hidden="true" title={countLabel + ': ' + count}>{count}</span>
          <span className="collapsible-sr">{countLabel}: {count}</span>
          <svg className="collapsible-chevron" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </h2>
      <div id={panelId} className="collapsible-content" hidden={!open}>
        {open && children}
      </div>
    </section>
  )
}

export function CollapsibleList({ children }: { children: ReactNode }) {
  return <div className="collapsible-list">{children}</div>
}

export function groupItems<T>(items: T[], key: (item: T) => string, order: string[] = []): { key: string; items: T[] }[] {
  const map = new Map<string, T[]>()
  for (const k of order) if (!map.has(k)) map.set(k, [])
  for (const item of items) {
    const k = key(item)
    const list = map.get(k)
    if (list) list.push(item)
    else map.set(k, [item])
  }
  return [...map].filter(([, list]) => list.length > 0).map(([k, list]) => ({ key: k, items: list }))
}
