import { useState } from 'react'
import { AddForm, Empty, IconButton, PageHeader, Tabs } from '../components/ui'
import { FamilyPanel } from '../components/FamilyGame'
import { useStore } from '../storage/store'
import { WEEKDAYS_SHORT, addDays, formatDayMonth, mondayOf, todayISO, uid } from '../utils/dates'

type Tab = 'habits' | 'family'

export function Habits() {
  const { data, update } = useStore()
  const h = data.habits
  const today = todayISO()
  const [tab, setTab] = useState<Tab>('habits')
  const [weekStart, setWeekStart] = useState(mondayOf(today))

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

  return (
    <div className="page">
      <PageHeader title="Привычки и семейные задания" subtitle="Привычки и задания для всех" />
      <Tabs tabs={[{ id: 'habits', label: 'Привычки' }, { id: 'family', label: 'Семейные задания' }]} value={tab} onChange={(next) => { if (next !== tab) setTab(next) }} />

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

      {tab === 'family' && <FamilyPanel />}
    </div>
  )
}
