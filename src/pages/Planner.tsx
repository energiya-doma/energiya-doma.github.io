import { useMemo, useState } from 'react'
import { Checkbox, Empty, IconButton, Modal, PageHeader, Tabs } from '../components/ui'
import { Icon } from '../components/Icons'
import { useStore } from '../storage/store'
import type { PlannerItem, PlannerKind } from '../storage/types'
import {
  MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addDays, formatDayMonth, mondayOf, parseISO, todayISO, uid, weekdayIndex,
} from '../utils/dates'

type View = 'day' | 'week' | 'month'

const VIEWS: { id: View; label: string }[] = [
  { id: 'day', label: 'День' },
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
]

const CATEGORY_COLORS: Record<string, string> = {
  'Дом': '#87977C',
  'Семья': '#B8795E',
  'Работа': '#7a6247',
  'Покупки': '#a08a5e',
  'Личное': '#8d7b9c',
  'Другое': '#8a7f74',
}

interface Draft {
  id?: string
  title: string
  date: string
  time: string
  kind: PlannerKind
  category: string
  note: string
}

export function Planner({ itemId }: { itemId?: string }) {
  const { data, update } = useStore()
  const p = data.planner
  const today = todayISO()
  const initial = itemId ? p.items.find((i) => i.id === itemId) : undefined
  const [view, setView] = useState<View>('day')
  const [selected, setSelected] = useState(initial?.date ?? today)
  const [draft, setDraft] = useState<Draft | null>(() => {
    if (initial) return { id: initial.id, title: initial.title, date: initial.date, time: initial.time ?? '', kind: initial.kind, category: initial.category, note: initial.note ?? '' }
    if (itemId === 'new') return { title: '', date: today, time: '', kind: 'task', category: p.categories[0] ?? 'Дом', note: '' }
    return null
  })
  const [newCategory, setNewCategory] = useState('')
  const [showImportant, setShowImportant] = useState(false)

  const byDate = useMemo(() => {
    const map: Record<string, PlannerItem[]> = {}
    for (const it of p.items) (map[it.date] ??= []).push(it)
    for (const k of Object.keys(map)) map[k].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
    return map
  }, [p.items])

  const setItems = (items: PlannerItem[]) => update((d) => ({ ...d, planner: { ...d.planner, items } }))
  const toggle = (id: string) => setItems(p.items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)))
  const remove = (id: string) => {
    if (window.confirm('Удалить эту запись?')) setItems(p.items.filter((i) => i.id !== id))
  }
  const moveTo = (id: string, date: string) => setItems(p.items.map((i) => (i.id === id ? { ...i, date } : i)))

  const openNew = (date: string, kind: PlannerKind = 'task') =>
    setDraft({ title: '', date, time: '', kind, category: p.categories[0] ?? 'Дом', note: '' })
  const openEdit = (i: PlannerItem) =>
    setDraft({ id: i.id, title: i.title, date: i.date, time: i.time ?? '', kind: i.kind, category: i.category, note: i.note ?? '' })

  const saveDraft = () => {
    if (!draft) return
    const title = draft.title.trim()
    if (!title || !draft.date) return
    if (draft.id) {
      setItems(p.items.map((i) => (i.id === draft.id ? { ...i, title, date: draft.date, time: draft.time || undefined, kind: draft.kind, category: draft.category, note: draft.note.trim() || undefined } : i)))
    } else {
      setItems([...p.items, { id: uid(), title, date: draft.date, time: draft.time || undefined, kind: draft.kind, category: draft.category, note: draft.note.trim() || undefined, done: false }])
    }
    setSelected(draft.date)
    setDraft(null)
  }

  const addCategory = () => {
    const c = newCategory.trim()
    if (!c || p.categories.includes(c)) return
    update((d) => ({ ...d, planner: { ...d.planner, categories: [...d.planner.categories, c] } }))
    if (draft) setDraft({ ...draft, category: c })
    setNewCategory('')
  }

  const overdue = p.items.filter((i) => i.kind === 'task' && !i.done && i.date < today)

  const renderItem = (i: PlannerItem, showDate = false) => (
    <li key={i.id} className={'row' + (i.done ? ' done' : '')}>
      {i.kind === 'task' ? (
        <Checkbox checked={i.done} onChange={() => toggle(i.id)} label="Отметить выполнение" />
      ) : (
        <span className="event-dot" title="Событие" />
      )}
      <div className="row-text" onClick={() => openEdit(i)}>
        <span className="row-title">{i.title}</span>
        <span className="row-sub">
          <i className="cat-dot" style={{ background: CATEGORY_COLORS[i.category] ?? '#8a7f74' }} />
          {[i.kind === 'event' ? 'Событие' : '', showDate ? formatDayMonth(i.date) : '', i.time ?? '', i.category, i.note ?? ''].filter(Boolean).join(' · ')}
        </span>
      </div>
      <div className="row-actions">
        {i.kind === 'task' && !i.done && i.date < today && (
          <button className="link" onClick={() => moveTo(i.id, today)}>На сегодня</button>
        )}
        <IconButton icon="edit" label="Изменить" onClick={() => openEdit(i)} />
        <IconButton icon="trash" label="Удалить" danger onClick={() => remove(i.id)} />
      </div>
    </li>
  )

  // Месяц
  const sel = parseISO(selected)
  const firstOfMonth = new Date(sel.getFullYear(), sel.getMonth(), 1)
  const daysInMonth = new Date(sel.getFullYear(), sel.getMonth() + 1, 0).getDate()
  const lead = (firstOfMonth.getDay() + 6) % 7
  const shiftMonth = (n: number) => {
    const d = new Date(sel.getFullYear(), sel.getMonth() + n, 1)
    setSelected(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`)
  }

  const weekStart = mondayOf(selected)
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  const dayItems = byDate[selected] ?? []

  return (
    <div className="page">
      <PageHeader
        title="Планер и календарь"
        subtitle="Дела, события и напоминания"
        action={<button className="btn primary small-btn" onClick={() => openNew(selected)}><Icon name="plus" /><span>Добавить</span></button>}
      />
      <Tabs tabs={VIEWS} value={view} onChange={setView} />

      {overdue.length > 0 && (
        <div className="notice">
          <span>Не выполнено ранее: {overdue.length}</span>
          <button className="btn ghost small-btn" onClick={() => setItems(p.items.map((i) => (i.kind === 'task' && !i.done && i.date < today ? { ...i, date: today } : i)))}>
            Перенести на сегодня
          </button>
        </div>
      )}

      {view === 'month' && (
        <section className="card">
          <div className="cal-head">
            <IconButton icon="chevronLeft" label="Предыдущий месяц" onClick={() => shiftMonth(-1)} />
            <b>{MONTHS[sel.getMonth()]} {sel.getFullYear()}</b>
            <IconButton icon="chevronRight" label="Следующий месяц" onClick={() => shiftMonth(1)} />
          </div>
          <div className="cal-grid cal-weekdays">{WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}</div>
          <div className="cal-grid">
            {Array.from({ length: lead }, (_, i) => <span key={'e' + i} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const d = `${sel.getFullYear()}-${String(sel.getMonth() + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`
              const items = byDate[d] ?? []
              return (
                <button key={d} className={'cal-day' + (d === selected ? ' selected' : '') + (d === today ? ' today' : '')} onClick={() => setSelected(d)}>
                  {i + 1}
                  {items.length > 0 && <span className="cal-dots">{items.slice(0, 3).map((it) => <i key={it.id} className={it.kind} />)}</span>}
                </button>
              )
            })}
          </div>
        </section>
      )}

      {view === 'week' && (
        <section className="card">
          <div className="cal-head">
            <IconButton icon="chevronLeft" label="Предыдущая неделя" onClick={() => setSelected(addDays(selected, -7))} />
            <b>{formatDayMonth(weekStart)} — {formatDayMonth(addDays(weekStart, 6))}</b>
            <IconButton icon="chevronRight" label="Следующая неделя" onClick={() => setSelected(addDays(selected, 7))} />
          </div>
          <div className="week-list">
            {weekDays.map((d, i) => {
              const items = byDate[d] ?? []
              return (
                <div key={d} className={'week-day' + (d === today ? ' today' : '')}>
                  <button className="week-day-head" onClick={() => { setSelected(d); setView('day') }}>
                    <b>{WEEKDAYS[i]}</b>
                    <span>{formatDayMonth(d)}</span>
                  </button>
                  {items.length === 0 ? <p className="muted small">Нет записей</p> : <ul className="list compact">{items.map((it) => renderItem(it))}</ul>}
                  <button className="link" onClick={() => openNew(d)}>+ Добавить</button>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {(view === 'day' || view === 'month') && (
        <section className="card">
          <div className="cal-head">
            <IconButton icon="chevronLeft" label="Предыдущий день" onClick={() => setSelected(addDays(selected, -1))} />
            <b>{WEEKDAYS[weekdayIndex(selected)]}, {formatDayMonth(selected)}{selected === today ? ' · сегодня' : ''}</b>
            <IconButton icon="chevronRight" label="Следующий день" onClick={() => setSelected(addDays(selected, 1))} />
          </div>
          {selected !== today && <button className="link center" onClick={() => setSelected(today)}>Вернуться к сегодняшнему дню</button>}
          {dayItems.length === 0 ? <Empty text="На этот день пока ничего не запланировано." /> : <ul className="list">{dayItems.map((it) => renderItem(it))}</ul>}
          <div className="btn-row">
            <button className="btn primary" onClick={() => openNew(selected, 'task')}><Icon name="plus" /><span>Задача</span></button>
            <button className="btn secondary" onClick={() => openNew(selected, 'event')}><Icon name="plus" /><span>Событие</span></button>
          </div>
        </section>
      )}

      <section className="card">
        <button className="collapse-head" onClick={() => setShowImportant((v) => !v)}>
          <b>Важные и ближайшие дела</b>
          <Icon name={showImportant ? 'up' : 'down'} />
        </button>
        {showImportant && (() => {
          const list = p.items.filter((i) => !i.done && i.date >= today).sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')))
          return list.length === 0 ? <Empty text="Ближайших дел нет." /> : <ul className="list">{list.slice(0, 20).map((i) => renderItem(i, true))}</ul>
        })()}
      </section>

      {draft && (
        <Modal title={draft.id ? 'Изменить запись' : draft.kind === 'event' ? 'Новое событие' : 'Новая задача'} onClose={() => setDraft(null)}>
          <div className="seg">
            <button className={draft.kind === 'task' ? 'active' : ''} onClick={() => setDraft({ ...draft, kind: 'task' })}>Задача</button>
            <button className={draft.kind === 'event' ? 'active' : ''} onClick={() => setDraft({ ...draft, kind: 'event' })}>Событие</button>
          </div>
          <label className="field">
            <span>Название</span>
            <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} autoFocus placeholder="Например, оплатить коммунальные услуги" />
          </label>
          <div className="field-row">
            <label className="field">
              <span>Дата</span>
              <input className="input" type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            </label>
            <label className="field">
              <span>Время</span>
              <input className="input" type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
            </label>
          </div>
          <label className="field">
            <span>Категория</span>
            <select className="input" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
              {p.categories.map((c) => <option key={c} value={c}>{c}</option>)}
              {!p.categories.includes(draft.category) && <option value={draft.category}>{draft.category}</option>}
            </select>
          </label>
          <div className="add-form">
            <input className="input" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Своя категория" />
            <button className="btn ghost" type="button" onClick={addCategory}>Добавить</button>
          </div>
          <label className="field">
            <span>Заметка</span>
            <textarea className="input" rows={3} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>
          <div className="btn-row end">
            <button className="btn ghost" onClick={() => setDraft(null)}>Отмена</button>
            <button className="btn primary" onClick={saveDraft}>Сохранить</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
