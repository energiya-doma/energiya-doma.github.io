import type { ReactNode } from 'react'
import { Icon } from './Icons'
import type { IconName } from './Icons'

const NAV: { path: string; label: string; icon: IconName; match: string[] }[] = [
  { path: '/', label: 'Главная', icon: 'home', match: ['/'] },
  { path: '/planner', label: 'Планер', icon: 'calendar', match: ['/planner'] },
  { path: '/shopping', label: 'Покупки', icon: 'bag', match: ['/shopping'] },
  { path: '/print', label: 'Материалы', icon: 'doc', match: ['/print'] },
  { path: '/more', label: 'Ещё', icon: 'dots', match: ['/more', '/settings', '/install', '/cleaning', '/menu', '/inspiration', '/encyclopedia', '/finance', '/habits'] },
]

export function Layout({ route, children }: { route: string; children: ReactNode }) {
  const base = '/' + (route.split('/')[1] ?? '')
  return (
    <div className="app">
      <div className="app-body">{children}</div>
      <nav className="nav no-print" aria-label="Основная навигация">
        <div className="nav-inner">
          {NAV.map((n) => {
            const active = n.match.includes(base === '/' && route !== '/' ? route : base) || (n.path === '/' && route === '/')
            return (
              <a key={n.path} href={'#' + n.path} className={'nav-item' + (active ? ' active' : '')} aria-current={active ? 'page' : undefined}>
                <span className="nav-ic"><Icon name={n.icon} /></span>
                <span>{n.label}</span>
              </a>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
