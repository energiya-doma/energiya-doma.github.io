import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { CSSProperties } from 'react'
import '../styles/newyear.css'

const KEY = 'energiya-doma:newyear'
const subscribers = new Set<() => void>()
let memoryValue: boolean | null = null

function readPreference(): boolean {
  if (memoryValue !== null) return memoryValue
  try {
    return window.localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

function notify() {
  subscribers.forEach((fn) => fn())
}

function subscribe(fn: () => void) {
  subscribers.add(fn)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      memoryValue = null
      fn()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    subscribers.delete(fn)
    window.removeEventListener('storage', onStorage)
  }
}

function setPreference(enabled: boolean) {
  try {
    window.localStorage.setItem(KEY, enabled ? 'on' : 'off')
    memoryValue = null
  } catch {
    memoryValue = enabled
  }
  notify()
}

function isNewYearSeason(date: Date): boolean {
  const month = date.getMonth()
  return month === 11 || (month === 0 && date.getDate() <= 14)
}

export function useNewYear(date: Date): boolean {
  const enabled = useSyncExternalStore(subscribe, readPreference, () => true)
  return enabled && isNewYearSeason(date)
}

const COLORS = ['#B8795E', '#74896A', '#C69D4E']

type Vars = CSSProperties & Record<string, string | number>

const LIGHTS = Array.from({ length: 9 }, (_, i) => {
  const swag = Math.floor(i / 3)
  const t = ((i % 3) + 1) / 4
  const y = (1 - t) * (1 - t) * 3 + 2 * (1 - t) * t * 29 + t * t * 3
  return { x: ((swag + t) / 3) * 100, y: y + 1, color: COLORS[i % COLORS.length] }
})

const POSITIONS = [
  [8, 9], [83, 18], [47, 43], [18, 73], [91, 86],
  [66, 5], [35, 22], [5, 39], [74, 34], [57, 62],
  [91, 51], [31, 55], [42, 81], [68, 91], [12, 96],
  [79, 70], [24, 3], [52, 15],
]

const FLAKES = POSITIONS.map(([x, y], i) => {
  const duration = 13 + ((i * 7) % 10)
  return {
    x, y, duration,
    size: 12 + ((i * 5) % 9),
    delay: -((y / 100) * duration),
    sway: 2.8 + (i % 4) * 0.65,
    drift: ((i % 5) - 2) * 12,
  }
})

const ARMS = 'M12 2.5v19M3.77 7.25l16.46 9.5M3.77 16.75l16.46-9.5M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5M4.1 10.7l3.4-.9-.9-3.4M16.6 7.3l3.4-.9-.9 3.4M7.5 17.6l-.9 3.4-3.4-.9M19.9 13.3l-3.4.9.9 3.4'

export function NewYearSnow() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const update = () => ref.current?.classList.toggle('is-paused', document.hidden)
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])

  return (
    <div className="ny-snow no-print" ref={ref} aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="ny-flake"
          style={{
            left: f.x + '%',
            width: f.size,
            height: f.size,
            animationDuration: f.duration + 's',
            animationDelay: f.delay + 's',
            '--sway': f.sway + 's',
            '--drift': f.drift + 'px',
            '--static-y': f.y + '%',
          } as Vars}
        >
          <span className="ny-sway">
            <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" focusable="false">
              <path d={ARMS} stroke="#71816a" strokeWidth="3.6" opacity=".9" />
              <path d={ARMS} stroke="#fff" strokeWidth="1.65" />
            </svg>
          </span>
        </span>
      ))}
    </div>
  )
}

function FirBranch() {
  const needles = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8
    const x = 8 + t * 57
    const y = 35 - t * 23
    const len = 1 - t * .55
    return { x, y, len }
  })
  return (
    <svg className="ny-fir" viewBox="0 0 76 46" aria-hidden="true" focusable="false">
      <path d="M3 38Q35 26 71 8" fill="none" stroke="#5f6f55" strokeWidth="2" strokeLinecap="round" />
      {needles.map((n, i) => (
        <g key={i} strokeLinecap="round" fill="none">
          <path d={'M' + n.x + ' ' + n.y + 'l' + (1 * n.len) + ' ' + (-15 * n.len) + 'm' + (-1 * n.len) + ' ' + (15 * n.len) + 'l' + (9 * n.len) + ' ' + (-13 * n.len)} stroke={i % 2 ? '#87977C' : '#6f8265'} strokeWidth="3.2" />
          <path d={'M' + n.x + ' ' + n.y + 'l' + (12 * n.len) + ' ' + (7 * n.len) + 'm' + (-12 * n.len) + ' ' + (-7 * n.len) + 'l' + (17 * n.len) + ' ' + (-1 * n.len)} stroke={i % 2 ? '#6f8265' : '#87977C'} strokeWidth="3.2" />
        </g>
      ))}
      <circle cx="32" cy="27" r="3.6" fill="#B8795E" />
      <circle cx="38" cy="28" r="3.2" fill="#9a5f47" />
      <circle cx="35" cy="22.5" r="3" fill="#C48A6C" />
      <circle cx="31.2" cy="25.8" r=".9" fill="#F5F0E7" />
    </svg>
  )
}

export function NewYearGarland() {
  return (
    <div className="ny-garland no-print" aria-hidden="true">
      <svg className="ny-wire" viewBox="0 0 300 40" preserveAspectRatio="none" focusable="false">
        <path d="M0 3Q50 29 100 3Q150 29 200 3Q250 29 300 3" fill="none" stroke="#6f7059" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {LIGHTS.map((l, i) => (
        <span key={i} className="ny-light" style={{ left: l.x + '%', top: (l.y / 40) * 100 + '%', '--bulb': l.color, animationDelay: -i * .47 + 's' } as Vars} />
      ))}
      <svg className="ny-ornament ny-left" viewBox="0 0 24 32" focusable="false">
        <path d="M12 0v10" stroke="#8a7b66" strokeWidth="1.2" />
        <rect x="9" y="9" width="6" height="4" rx="1" fill="#a98545" />
        <circle cx="12" cy="22" r="9" fill="#B8795E" />
        <path d="M3.5 20q8.5 4 17 0M3.5 25q8.5 4 17 0" fill="none" stroke="#F5F0E7" strokeWidth="1.5" />
        <path d="M7.5 17.5q1.5-2 3-2" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".7" />
      </svg>
      <svg className="ny-ornament ny-right" viewBox="0 0 24 32" focusable="false">
        <path d="M12 0v10" stroke="#8a7b66" strokeWidth="1.2" />
        <rect x="9" y="9" width="6" height="4" rx="1" fill="#a98545" />
        <circle cx="12" cy="22" r="9" fill="#87977C" />
        <path d="m12 16.5 1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#F5F0E7" />
      </svg>
    </div>
  )
}

export function NewYearGreeting() {
  return (
    <div className="ny-greeting no-print">
      <FirBranch />
      <p>С Новым годом! <span aria-hidden="true">✨</span></p>
      <span className="ny-fir-mirror"><FirBranch /></span>
    </div>
  )
}

export function NewYearSettings() {
  const enabled = useSyncExternalStore(subscribe, readPreference, () => true)
  return (
    <section className="card">
      <label className="ny-setting">
        <span className="ny-setting-text">
          <span className="card-title">Новогоднее настроение</span>
          <span className="hint">Снежинки и праздничные украшения на главном экране с 1 декабря по 14 января</span>
        </span>
        <input className="ny-switch" type="checkbox" role="switch" checked={enabled} onChange={(e) => setPreference(e.target.checked)} />
      </label>
    </section>
  )
}
