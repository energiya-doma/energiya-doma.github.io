import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { useStore } from '../storage/store'
import type { PlannerItem } from '../storage/types'
import { WEEKDAYS_SHORT, addDays, formatDayMonth, toISO, weekdayIndex } from '../utils/dates'
import { Icon } from './Icons'

interface Transition {
  id: number
  from: PlannerItem
  dir: 1 | -1
}

function slideDate(date: string, today: string): string {
  if (date === today) return 'сегодня'
  if (date === addDays(today, 1)) return 'завтра'
  return WEEKDAYS_SHORT[weekdayIndex(date)].toLowerCase() + ', ' + formatDayMonth(date)
}

export function PlanSlides({ now }: { now: Date }) {
  const { data, update } = useStore()
  const today = toISO(now)
  const hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0')

  const slides = useMemo(() => {
    const end = addDays(today, 7)
    const active = data.planner.items.filter((i) => !i.done)
    const byTime = (a: PlannerItem, b: PlannerItem) =>
      (a.date + ' ' + (a.time || '99:99')).localeCompare(b.date + ' ' + (b.time || '99:99'))
    const todays = active.filter((i) => i.date === today).sort(byTime)
    // Сегодняшние записи с уже прошедшим временем показываем после предстоящих на сегодня.
    const todayUpcoming = todays.filter((i) => !i.time || i.time >= hhmm)
    const todayPassed = todays.filter((i) => i.time && i.time < hhmm)
    const future = active.filter((i) => i.date > today && i.date <= end).sort(byTime)
    const overdue = active.filter((i) => i.kind === 'task' && i.date < today).sort(byTime)
    return [...todayUpcoming, ...todayPassed, ...future, ...overdue]
  }, [data.planner.items, today, hhmm])

  const [index, setIndex] = useState(0)
  const [touching, setTouching] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pauseUntil, setPauseUntil] = useState(0)
  const [drag, setDrag] = useState(0)
  const [transition, setTransition] = useState<Transition | null>(null)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  const count = slides.length
  const current = count ? index % count : 0
  const item = count ? slides[current] : undefined

  const gesture = useRef<{ x: number; y: number; id: number; horizontal: boolean } | null>(null)
  const suppressClick = useRef(false)
  const seq = useRef(0)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (index >= count) setIndex(0)
  }, [index, count])

  const moveTo = (next: number, dir: 1 | -1) => {
    if (count < 2 || !item) return
    const target = (next + count) % count
    if (target === current) return
    seq.current += 1
    setTransition(reduced ? null : { id: seq.current, from: item, dir })
    setIndex(target)
  }

  const moveRef = useRef(moveTo)
  moveRef.current = moveTo
  const currentRef = useRef(current)
  currentRef.current = current

  useEffect(() => {
    if (!transition) return
    const t = window.setTimeout(() => setTransition(null), 480)
    return () => window.clearTimeout(t)
  }, [transition])

  useEffect(() => {
    if (reduced || count < 2 || touching || focused) return
    let interval = 0
    const wait = Math.max(4000, pauseUntil - Date.now())
    const first = window.setTimeout(() => {
      if (!document.hidden) moveRef.current((currentRef.current + 1) % count, 1)
      interval = window.setInterval(() => {
        if (!document.hidden) moveRef.current((currentRef.current + 1) % count, 1)
      }, 4000)
    }, wait)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(interval)
    }
  }, [reduced, count, touching, focused, pauseUntil, current])

  const manual = (target: number, dir: 1 | -1) => {
    moveTo(target, dir)
    setPauseUntil(Date.now() + 6000)
  }

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    suppressClick.current = false
    gesture.current = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: false }
    setTouching(true)
  }

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.horizontal && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      g.horizontal = true
      suppressClick.current = true
    }
    if (g.horizontal && count > 1 && !reduced) setDrag(dx)
  }

  const finish = (e: PointerEvent<HTMLElement>, cancelled = false) => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    gesture.current = null
    setDrag(0)
    setTouching(false)
    setPauseUntil(Date.now() + 6000)
    if (!cancelled && count > 1 && Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      suppressClick.current = true
      const dir = dx < 0 ? 1 : -1
      moveTo(current + dir, dir)
    }
  }

  const complete = (id: string) => {
    setTransition(null)
    setIndex(count > 1 ? current % (count - 1) : 0)
    update((d) => ({
      ...d,
      planner: { ...d.planner, items: d.planner.items.map((i) => (i.id === id ? { ...i, done: true } : i)) },
    }))
  }

  if (!item) {
    return (
      <section className="plan-slides empty-slides" aria-label="Ближайшие планы">
        <div className="plan-empty">
          <div className="plan-empty-ic"><Icon name="calendar" /></div>
          <div className="plan-empty-text">
            <p>Пока нет планов. Добавьте первое дело</p>
            <a className="btn secondary small-btn" href="#/planner/new">Добавить дело</a>
          </div>
        </div>
      </section>
    )
  }

  const renderSlide = (i: PlannerItem, active: boolean) => {
    const overdue = i.kind === 'task' && i.date < today
    return (
      <div className="plan-slide-inner">
        <a
          className="plan-slide-link"
          href={'#/planner/' + encodeURIComponent(i.id)}
          draggable={false}
          tabIndex={active ? 0 : -1}
          onClick={(e) => {
            if (suppressClick.current) {
              e.preventDefault()
              suppressClick.current = false
            }
          }}
        >
          <span className="plan-labels">
            <span className={'plan-label ' + i.kind}>{i.kind === 'event' ? 'Событие' : 'Дело'}</span>
            {i.category && <span className="plan-category">{i.category}</span>}
            {overdue && <span className="plan-overdue">просрочено</span>}
          </span>
          <span className="plan-title">{i.title}</span>
          <span className="plan-date">
            <Icon name="calendar" />
            <span>{slideDate(i.date, today)}{i.time ? ' · ' + i.time : ''}</span>
          </span>
        </a>
        {i.kind === 'task' && (
          <button
            type="button"
            className="plan-done"
            aria-label={'Отметить выполненным: ' + i.title}
            title="Отметить выполненным"
            tabIndex={active ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation()
              if (suppressClick.current) {
                suppressClick.current = false
                return
              }
              complete(i.id)
            }}
          >
            <Icon name="check" />
          </button>
        )}
      </div>
    )
  }

  const maxDots = 7
  const dotStart = count <= maxDots ? 0 : Math.min(Math.max(0, current - 3), count - maxDots)
  const dotEnd = Math.min(count, dotStart + maxDots)

  const dragStyle: CSSProperties = drag
    ? { transform: `translateX(${drag}px)`, transition: 'none' }
    : {}

  return (
    <section
      className="plan-slides"
      aria-roledescription="carousel"
      aria-label="Ближайшие планы"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finish(e)}
      onPointerCancel={(e) => finish(e, true)}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse' && gesture.current) finish(e, true)
      }}
      onFocus={(e) => {
        if ((e.target as HTMLElement).matches(':focus-visible')) setFocused(true)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') manual(current + 1, 1)
        if (e.key === 'ArrowLeft') manual(current - 1, -1)
      }}
    >
      <div className="plan-viewport">
        {transition && (
          <div key={'out-' + transition.id} className={'plan-slide outgoing ' + (transition.dir === 1 ? 'out-left' : 'out-right')} aria-hidden="true">
            {renderSlide(transition.from, false)}
          </div>
        )}
        <div
          key={item.id}
          className={'plan-slide current' + (transition ? (transition.dir === 1 ? ' in-right' : ' in-left') : '')}
          style={dragStyle}
          data-item-id={item.id}
        >
          {renderSlide(item, true)}
        </div>
      </div>
      {count > 1 && (
        <div className="plan-dots">
          {Array.from({ length: dotEnd - dotStart }, (_, k) => {
            const i = dotStart + k
            return (
              <button
                key={i}
                type="button"
                className={'plan-dot' + (i === current ? ' active' : '')}
                aria-label={'Показать запись ' + (i + 1) + ' из ' + count}
                aria-current={i === current ? 'true' : undefined}
                onClick={() => manual(i, i > current ? 1 : -1)}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}

