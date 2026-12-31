import { useEffect, useState } from 'react'
import { Icon } from '../components/Icons'
import { NewYearGarland, NewYearGreeting, NewYearSnow, useNewYear } from '../components/NewYear'
import { MascotPicker } from '../components/Mascot'
import { PlanSlides } from '../components/PlanSlides'
import { SECTIONS } from '../data/sections'
import { PHRASES } from '../data/content'
import { useStore } from '../storage/store'
import { imageUrl, useImages } from '../hooks/images'
import { dayOfYear, formatLongDate, greetingByHour, plural, todayISO } from '../utils/dates'

export function Home() {
  const { data, settings } = useStore()
  const images = useImages()
  const [now, setNow] = useState(() => new Date())
  const [bellOpen, setBellOpen] = useState(false)

  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) setNow(new Date())
    }
    const id = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  const newYear = useNewYear(now)

  const today = todayISO()
  const phrase = PHRASES[dayOfYear(now) % PHRASES.length]
  const dayCards = images.dayCards && images.dayCards.length > 0 ? images.dayCards : [images.dayCard]
  const dayCardImage = dayCards[dayOfYear(now) % dayCards.length]

  const plannerToday = data.planner.items.filter((i) => i.date === today)
  const events = plannerToday.filter((i) => i.kind === 'event')
  const plannerTasks = plannerToday.filter((i) => i.kind === 'task')
  const daily = data.cleaning.daily
  const tasksTotal = plannerTasks.length + daily.length
  const tasksDone = plannerTasks.filter((i) => i.done).length + daily.filter((i) => i.done).length

  const segments = Math.min(Math.max(tasksTotal, 1), 8)
  const filled = tasksTotal ? Math.round((tasksDone / tasksTotal) * segments) : 0

  const upcoming = data.planner.items
    .filter((i) => i.date >= today && !i.done)
    .sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')))
    .slice(0, 5)

  const name = settings.name.trim()

  return (
    <>
      {newYear && <NewYearSnow />}
      <header className={'top' + (newYear ? ' ny-top' : '')}>
        {newYear && <NewYearGarland />}
        <div className="brand">
          <div className="logo-mark"><Icon name="leaf" /></div>
          <div>
            <h1>Энергия дома</h1>
            <p>Твой дом. Твои планы. Твой уют.</p>
          </div>
          <button className="bell" aria-label="Напоминания" onClick={() => setBellOpen((v) => !v)}>
            <Icon name="bell" />
            {upcoming.length > 0 && <span className="bell-dot" />}
          </button>
        </div>

        {bellOpen && (
          <div className="bell-panel card">
            <div className="bell-panel-head">
              <b>Ближайшие дела и события</b>
              <button className="icon-btn small" aria-label="Закрыть" onClick={() => setBellOpen(false)}><Icon name="close" /></button>
            </div>
            {upcoming.length === 0 ? (
              <p className="muted">Пока ничего не запланировано. Добавьте дела в планере.</p>
            ) : (
              <ul className="bell-list">
                {upcoming.map((i) => (
                  <li key={i.id}>
                    <span className="bell-date">{i.date === today ? 'Сегодня' : i.date.split('-').reverse().slice(0, 2).join('.')}{i.time ? ', ' + i.time : ''}</span>
                    <span>{i.title}</span>
                  </li>
                ))}
              </ul>
            )}
            <a className="btn ghost" href="#/planner" onClick={() => setBellOpen(false)}>Открыть планер</a>
            <p className="hint">Напоминания показываются внутри приложения, пока оно открыто.</p>
          </div>
        )}

        {newYear && <NewYearGreeting />}
        <div className="hello">
          <h2>{greetingByHour(now.getHours())}</h2>
          <p>{formatLongDate(now)}</p>
        </div>
        {name && <p className="hello-name">{name}, хорошего дня!</p>}

        <section className="day">
          <img className="bg" src={imageUrl(dayCardImage)} alt="" />
          <div className="in">
            <span className="tag">Карточка дня</span>
            <q>{phrase.text}</q>
          </div>
        </section>

        <section className="today">
          <a className="tcard" href="#/planner">
            <div className="t1">
              <span className="nw">Сегодня: {tasksTotal} {plural(tasksTotal, 'задача', 'задачи', 'задач')}</span><br /><span className="nw">{events.length} {plural(events.length, 'событие', 'события', 'событий')}</span>
            </div>
            <div className="t2">Выполнено {tasksDone} из {tasksTotal} {plural(tasksTotal, 'задачи', 'задач', 'задач')}</div>
            <div className="segs">
              {Array.from({ length: segments }, (_, i) => <i key={i} className={i < filled ? 'on' : ''} />)}
            </div>
          </a>
          <MascotPicker />
        </section>

        <PlanSlides now={now} />
      </header>

      <div className="sec-h"><h3>Разделы</h3><a href="#/more">Все разделы</a></div>
      <main className="grid">
        {SECTIONS.map((s) => (
          <a key={s.id} href={'#' + s.path} className={'tile' + (s.wide ? ' wide' : '')} style={{ background: s.bg }}>
            <div className="ic" style={{ color: s.color }}><Icon name={s.icon} /></div>
            <div>
              <h4>{s.title}</h4>
              <p>{s.description}</p>
            </div>
          </a>
        ))}
      </main>
      <p className="footer-note">Бесплатно · без регистрации · данные хранятся только на вашем устройстве</p>
    </>
  )
}
