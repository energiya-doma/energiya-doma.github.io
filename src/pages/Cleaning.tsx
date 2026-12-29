import { useState } from 'react'
import { CollapsibleGroup, CollapsibleList, useCollapsibleGroups } from '../components/CollapsibleGroup'
import { AddForm, Checkbox, Empty, IconButton, Modal, PageHeader, Progress, Tabs } from '../components/ui'
import { useStore } from '../storage/store'
import type { CleanTask } from '../storage/types'
import { makeDaily, makeGeneral, makeRooms, makeSeasonal, makeWeekly, ROOM_TEMPLATES } from '../data/defaults'
import { WEEKDAYS, WEEKDAYS_SHORT, moveItem, todayISO, uid, weekdayIndex } from '../utils/dates'

type Tab = 'today' | 'week' | 'rooms' | 'general' | 'season'

const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'На день' },
  { id: 'week', label: 'На неделю' },
  { id: 'rooms', label: 'По комнатам' },
  { id: 'general', label: 'Генеральная' },
  { id: 'season', label: 'Сезонная' },
]

interface ListProps {
  tasks: CleanTask[]
  onChange: (tasks: CleanTask[]) => void
  onReset?: () => void
  resetLabel?: string
  addPlaceholder?: string
}

function TaskList({ tasks, onChange, onReset, resetLabel, addPlaceholder }: ListProps) {
  const [editing, setEditing] = useState<CleanTask | null>(null)

  const toggle = (id: string) => onChange(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
  const remove = (id: string) => onChange(tasks.filter((t) => t.id !== id))
  const move = (i: number, dir: -1 | 1) => onChange(moveItem(tasks, i, i + dir))
  const add = (title: string) => onChange([...tasks, { id: uid(), title, done: false }])
  const saveEdit = () => {
    if (!editing) return
    const title = editing.title.trim()
    if (!title) return
    onChange(tasks.map((t) => (t.id === editing.id ? { ...editing, title } : t)))
    setEditing(null)
  }

  const done = tasks.filter((t) => t.done).length

  return (
    <div className="stack">
      <Progress done={done} total={tasks.length} />
      {tasks.length === 0 && <Empty text="Список пуст. Добавьте своё первое дело." />}
      <ul className="list">
        {tasks.map((t, i) => (
          <li key={t.id} className={'row' + (t.done ? ' done' : '')}>
            <Checkbox checked={t.done} onChange={() => toggle(t.id)} label={t.done ? 'Снять отметку' : 'Отметить выполненным'} />
            <div className="row-text" onClick={() => setEditing(t)}>
              <span className="row-title">{t.title}</span>
              {(t.note || t.date) && (
                <span className="row-sub">{[t.date ? t.date.split('-').reverse().join('.') : '', t.note ?? ''].filter(Boolean).join(' · ')}</span>
              )}
            </div>
            <div className="row-actions">
              <IconButton icon="up" label="Выше" onClick={() => move(i, -1)} />
              <IconButton icon="down" label="Ниже" onClick={() => move(i, 1)} />
              <IconButton icon="edit" label="Изменить" onClick={() => setEditing(t)} />
              <IconButton icon="trash" label="Удалить" danger onClick={() => remove(t.id)} />
            </div>
          </li>
        ))}
      </ul>
      <AddForm placeholder={addPlaceholder ?? 'Новое дело'} onAdd={add} />
      <div className="btn-row">
        {done > 0 && <button className="btn ghost" onClick={() => onChange(tasks.map((t) => ({ ...t, done: false })))}>Снять все отметки</button>}
        {onReset && (
          <button
            className="btn ghost"
            onClick={() => {
              if (window.confirm('Вернуть исходный список? Ваши изменения в этом списке будут заменены шаблоном.')) onReset()
            }}
          >
            {resetLabel ?? 'Вернуть исходный шаблон'}
          </button>
        )}
      </div>

      {editing && (
        <Modal title="Изменить дело" onClose={() => setEditing(null)}>
          <label className="field">
            <span>Название</span>
            <input className="input" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} autoFocus />
          </label>
          <label className="field">
            <span>Дата выполнения</span>
            <input className="input" type="date" value={editing.date ?? ''} onChange={(e) => setEditing({ ...editing, date: e.target.value || undefined })} />
          </label>
          <label className="field">
            <span>Заметка</span>
            <textarea className="input" rows={3} value={editing.note ?? ''} onChange={(e) => setEditing({ ...editing, note: e.target.value })} />
          </label>
          <div className="btn-row end">
            <button className="btn ghost" onClick={() => setEditing(null)}>Отмена</button>
            <button className="btn primary" onClick={saveEdit}>Сохранить</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export function Cleaning() {
  const { data, update } = useStore()
  const [tab, setTab] = useState<Tab>('today')
  const c = data.cleaning
  const todayIdx = weekdayIndex(todayISO())
  const [weekDay, setWeekDay] = useState<number>(todayIdx)
  const roomGroups = useCollapsibleGroups()
  const [newRoom, setNewRoom] = useState(false)
  const [roomName, setRoomName] = useState('')

  const setCleaning = (patch: Partial<typeof c>) => update((d) => ({ ...d, cleaning: { ...d.cleaning, ...patch } }))

  const addRoom = () => {
    const title = roomName.trim()
    if (!title) return
    const id = uid()
    setCleaning({ rooms: [...c.rooms, { id, title, tasks: [] }] })
    roomGroups.expand(id, true)
    setRoomName('')
    setNewRoom(false)
  }

  return (
    <div className="page">
      <PageHeader title="Уборка и порядок" subtitle="Планы и чек-листы по дому" />
      <Tabs tabs={TABS} value={tab} onChange={(next) => { if (next !== tab) { roomGroups.reset(); setTab(next) } }} />

      {tab === 'today' && (
        <section className="card">
          <h2 className="card-title">Ежедневные домашние дела</h2>
          <p className="muted">Отметки снимаются автоматически каждый новый день.</p>
          <TaskList
            tasks={c.daily}
            onChange={(daily) => setCleaning({ daily })}
            onReset={() => setCleaning({ daily: makeDaily() })}
          />
        </section>
      )}

      {tab === 'week' && (
        <section className="card">
          <h2 className="card-title">План уборки на неделю</h2>
          <div className="chips">
            {WEEKDAYS.map((d, i) => {
              const list = c.weekly[String(i)] ?? []
              const allDone = list.length > 0 && list.every((t) => t.done)
              return (
                <button key={d} className={'chip' + (weekDay === i ? ' active' : '') + (i === todayIdx ? ' today' : '')} onClick={() => setWeekDay(i)}>
                  {WEEKDAYS_SHORT[i]}{allDone ? ' ✓' : ''}
                </button>
              )
            })}
          </div>
          <h3 className="sub-title">{WEEKDAYS[weekDay]}{weekDay === todayIdx ? ' · сегодня' : ''}</h3>
          <TaskList
            tasks={c.weekly[String(weekDay)] ?? []}
            onChange={(list) => setCleaning({ weekly: { ...c.weekly, [String(weekDay)]: list } })}
            onReset={() => setCleaning({ weekly: makeWeekly() })}
            resetLabel="Вернуть исходный план недели"
          />
        </section>
      )}

      {tab === 'rooms' && (
        <>
          <div className="sub-title-row">
            <h2 className="card-title">Чек-листы по комнатам</h2>
            <button className="chip add" onClick={() => setNewRoom(true)}>+ Комната</button>
          </div>
          {newRoom && (
            <form className="add-form" onSubmit={(e) => { e.preventDefault(); addRoom() }}>
              <input className="input" value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="Название комнаты" autoFocus />
              <button className="btn primary" type="submit">Добавить</button>
            </form>
          )}
          {c.rooms.length === 0 && <Empty text="Комнат пока нет. Добавьте первую." />}
          <CollapsibleList>
          {c.rooms.map((room) => (
            <CollapsibleGroup key={room.id} groups={roomGroups} id={room.id} title={room.title} count={room.tasks.filter((t) => !t.done).length} countLabel="Осталось дел">
              <div className="sub-title-row collapsible-room-actions">
                {!ROOM_TEMPLATES.some((r) => r.id === room.id) && (
                  <button
                    className="link danger"
                    onClick={() => {
                      if (window.confirm(`Удалить комнату «${room.title}» вместе со списком?`)) {
                        setCleaning({ rooms: c.rooms.filter((r) => r.id !== room.id) })
                        roomGroups.remove(room.id)
                      }
                    }}
                  >
                    Удалить комнату
                  </button>
                )}
              </div>
              <div className="collapsible-inset">
              <TaskList
                tasks={room.tasks}
                onChange={(tasks) => setCleaning({ rooms: c.rooms.map((r) => (r.id === room.id ? { ...r, tasks } : r)) })}
                onReset={ROOM_TEMPLATES.some((r) => r.id === room.id) ? () => {
                  const tpl = makeRooms().find((r) => r.id === room.id)
                  if (tpl) setCleaning({ rooms: c.rooms.map((r) => (r.id === room.id ? { ...r, tasks: tpl.tasks } : r)) })
                } : undefined}
              />
              </div>
            </CollapsibleGroup>
          ))}
          </CollapsibleList>
        </>
      )}

      {tab === 'general' && (
        <section className="card">
          <h2 className="card-title">Генеральная уборка</h2>
          <TaskList tasks={c.general} onChange={(general) => setCleaning({ general })} onReset={() => setCleaning({ general: makeGeneral() })} />
        </section>
      )}

      {tab === 'season' && (
        <section className="card">
          <h2 className="card-title">Сезонная уборка</h2>
          <TaskList tasks={c.seasonal} onChange={(seasonal) => setCleaning({ seasonal })} onReset={() => setCleaning({ seasonal: makeSeasonal() })} />
        </section>
      )}
    </div>
  )
}
