import { useState } from 'react'
import { CollapsibleGroup, CollapsibleList, useCollapsibleGroups, groupItems } from '../components/CollapsibleGroup'
import { AddForm, Checkbox, Empty, IconButton, PageHeader, Tabs } from '../components/ui'
import { useStore } from '../storage/store'
import type { FamilyTask } from '../storage/types'
import { WEEKDAYS_SHORT, addDays, formatDayMonth, mondayOf, todayISO, uid } from '../utils/dates'

type Tab = 'habits' | 'family'

export function Habits() {
  const { data, update } = useStore()
  const h = data.habits
  const today = todayISO()
  const [tab, setTab] = useState<Tab>('habits')
  const [weekStart, setWeekStart] = useState(mondayOf(today))
  const [member, setMember] = useState('')
  const [taskTitle, setTaskTitle] = useState('')
  const [assignee, setAssignee] = useState('')
  const familyGroups = useCollapsibleGroups()

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  const toggleHabit = (id: string, date: string) =>
    update((d) => ({
      ...d,
      habits: {
        ...d.habits,
        habits: d.habits.habits.map((x) =>
          x.id === id ? { ...x, doneDates: x.doneDates.includes(date) ? x.doneDates.filter((y) => y !== date) : [...x.doneDates, date] } : x,
        ),
      },
    }))

  const addMember = () => {
    const m = member.trim()
    if (!m || h.members.includes(m)) return
    update((d) => ({ ...d, habits: { ...d.habits, members: [...d.habits.members, m] } }))
    setMember('')
  }

  const addTask = (e: React.FormEvent) => {
    e.preventDefault()
    const title = taskTitle.trim()
    if (!title) return
    const task: FamilyTask = { id: uid(), title, assignee: assignee || 'Все', done: false }
    update((d) => ({ ...d, habits: { ...d.habits, family: [...d.habits.family, task] } }))
    familyGroups.expand(task.assignee, true)
    setTaskTitle('')
  }

  return (
    <div className="page">
      <PageHeader title="Привычки и семейные задания" subtitle="Привычки и задания для всех" />
      <Tabs tabs={[{ id: 'habits', label: 'Привычки' }, { id: 'family', label: 'Семейные задания' }]} value={tab} onChange={(next) => { if (next !== tab) { familyGroups.reset(); setTab(next) } }} />

      {tab === 'habits' && (
        <>
          <section className="card">
            <div className="cal-head">
              <IconButton icon="chevronLeft" label="Предыдущая неделя" onClick={() => setWeekStart(addDays(weekStart, -7))} />
              <b>{formatDayMonth(weekStart)} — {formatDayMonth(addDays(weekStart, 6))}</b>
              <IconButton icon="chevronRight" label="Следующая неделя" onClick={() => setWeekStart(addDays(weekStart, 7))} />
            </div>
            {h.habits.length === 0 && <Empty text="Привычек пока нет. Добавьте первую." />}
            <div className="habit-table">
              {h.habits.length > 0 && (
                <div className="habit-row head">
                  {days.map((d, i) => <span key={d} className={d === today ? 'today' : ''}>{WEEKDAYS_SHORT[i]}</span>)}
                  <span />
                </div>
              )}
              {h.habits.map((x) => {
                const count = days.filter((d) => x.doneDates.includes(d)).length
                return (
                  <div key={x.id} className="habit-row">
                    <span className="habit-title">{x.title}<small>{count} из 7</small></span>
                    {days.map((d) => (
                      <button
                        key={d}
                        className={'habit-cell' + (x.doneDates.includes(d) ? ' on' : '') + (d === today ? ' today' : '')}
                        aria-label={`${x.title}, ${formatDayMonth(d)}`}
                        aria-pressed={x.doneDates.includes(d)}
                        onClick={() => toggleHabit(x.id, d)}
                      />
                    ))}
                    <IconButton
                      icon="trash"
                      label="Удалить привычку"
                      danger
                      onClick={() => {
                        if (window.confirm(`Удалить привычку «${x.title}»?`)) update((d) => ({ ...d, habits: { ...d.habits, habits: d.habits.habits.filter((y) => y.id !== x.id) } }))
                      }}
                    />
                  </div>
                )
              })}
            </div>
          </section>
          <section className="card">
            <h2 className="card-title">Новая привычка</h2>
            <AddForm placeholder="Например, читать 20 минут" onAdd={(title) => update((d) => ({ ...d, habits: { ...d.habits, habits: [...d.habits.habits, { id: uid(), title, doneDates: [] }] } }))} />
          </section>
        </>
      )}

      {tab === 'family' && (
        <>
          <section className="card">
            <h2 className="card-title">Члены семьи</h2>
            <div className="chips">
              {h.members.map((m) => (
                <span key={m} className="chip static">{m}
                  <button aria-label={`Убрать ${m}`} onClick={() => update((d) => ({ ...d, habits: { ...d.habits, members: d.habits.members.filter((x) => x !== m) } }))}>×</button>
                </span>
              ))}
            </div>
            <form className="add-form" onSubmit={(e) => { e.preventDefault(); addMember() }}>
              <input className="input" value={member} onChange={(e) => setMember(e.target.value)} placeholder="Имя члена семьи" />
              <button className="btn ghost" type="submit">Добавить</button>
            </form>
          </section>
          <section className="card">
            <h2 className="card-title">Задания</h2>
            <form className="stack" onSubmit={addTask}>
              <input className="input" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Задание, например: полить цветы" />
              <div className="add-form">
                <select className="input" value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Исполнитель">
                  <option value="">Все</option>
                  {h.members.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <button className="btn primary" type="submit">Добавить</button>
              </div>
            </form>
            {h.family.length === 0 && <Empty text="Заданий пока нет." />}
            {groupItems(h.family, (t) => t.assignee).length > 1 ? (
              <CollapsibleList>
                {groupItems(h.family, (t) => t.assignee, ['Все', ...h.members]).map((g) => (
                  <CollapsibleGroup key={g.key} groups={familyGroups} id={g.key} title={g.key} count={g.items.filter((t) => !t.done).length} countLabel="Осталось заданий">
            <ul className="list">
              {g.items.map((t) => (
                <li key={t.id} className={'row' + (t.done ? ' done' : '')}>
                  <Checkbox checked={t.done} onChange={() => update((d) => ({ ...d, habits: { ...d.habits, family: d.habits.family.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) } }))} label="Отметить выполнение" />
                  <div className="row-text">
                    <span className="row-title">{t.title}</span>
                    <span className="row-sub">Исполнитель: {t.assignee}</span>
                  </div>
                  <IconButton icon="trash" label="Удалить" danger onClick={() => update((d) => ({ ...d, habits: { ...d.habits, family: d.habits.family.filter((x) => x.id !== t.id) } }))} />
                </li>
              ))}
            </ul>
                  </CollapsibleGroup>
                ))}
              </CollapsibleList>
            ) : (
            <ul className="list">
              {h.family.map((t) => (
                <li key={t.id} className={'row' + (t.done ? ' done' : '')}>
                  <Checkbox checked={t.done} onChange={() => update((d) => ({ ...d, habits: { ...d.habits, family: d.habits.family.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) } }))} label="Отметить выполнение" />
                  <div className="row-text">
                    <span className="row-title">{t.title}</span>
                    <span className="row-sub">Исполнитель: {t.assignee}</span>
                  </div>
                  <IconButton icon="trash" label="Удалить" danger onClick={() => update((d) => ({ ...d, habits: { ...d.habits, family: d.habits.family.filter((x) => x.id !== t.id) } }))} />
                </li>
              ))}
            </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
