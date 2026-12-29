import { useRef, useState } from 'react'
import { PageHeader } from '../components/ui'
import { Icon } from '../components/Icons'
import { SECTIONS } from '../data/sections'
import { useStore } from '../storage/store'
import type { AppData } from '../storage/types'
import { downloadFile, todayISO } from '../utils/dates'

export function More() {
  return (
    <div className="page">
      <PageHeader title="Все разделы" subtitle="Энергия дома: мой домашний помощник" />
      <div className="more-list">
        {SECTIONS.map((s) => (
          <a key={s.id} href={'#' + s.path} className="more-item card" >
            <span className="ic" style={{ background: s.wide ? '#f1ddd2' : s.bg, color: s.color }}><Icon name={s.icon} /></span>
            <span className="more-text"><b>{s.title}</b><small>{s.description}</small></span>
            <Icon name="chevronRight" className="chev" />
          </a>
        ))}
        <a href="#/install" className="more-item card">
          <span className="ic" style={{ background: '#e3e8dc', color: '#5f6f55' }}><Icon name="download" /></span>
          <span className="more-text"><b>Как установить на телефон</b><small>Инструкция для iPhone и Android</small></span>
          <Icon name="chevronRight" className="chev" />
        </a>
        <a href="#/settings" className="more-item card">
          <span className="ic" style={{ background: '#e7d9c9', color: '#51483F' }}><Icon name="settings" /></span>
          <span className="more-text"><b>Настройки и данные</b><small>Резервная копия, перенос и сброс</small></span>
          <Icon name="chevronRight" className="chev" />
        </a>
      </div>
    </div>
  )
}

export function Settings() {
  const { data, settings, setSettings, replaceAll, resetAll } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState('')
  const [name, setName] = useState(settings.name)

  const exportJson = () => {
    const payload = { app: 'energiya-doma', exportedAt: new Date().toISOString(), data, settings }
    downloadFile(`energiya-doma-${todayISO()}.json`, JSON.stringify(payload, null, 2))
    setStatus('Файл с резервной копией сохранён.')
  }

  const importJson = async (file: File) => {
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as { app?: string; data?: AppData; settings?: { name?: string } } & Partial<AppData>
      const incoming = parsed.data ?? (parsed as AppData)
      if (!incoming || typeof incoming !== 'object' || !('cleaning' in incoming) || !('planner' in incoming)) {
        setStatus('Этот файл не похож на резервную копию «Энергии дома».')
        return
      }
      if (!window.confirm('Заменить текущие данные данными из файла? Текущие записи будут перезаписаны.')) return
      replaceAll(incoming as AppData)
      if (parsed.settings && typeof parsed.settings.name === 'string') setSettings({ name: parsed.settings.name })
      setStatus('Данные восстановлены из файла.')
    } catch {
      setStatus('Не удалось прочитать файл. Проверьте, что это файл JSON.')
    }
  }

  return (
    <div className="page">
      <PageHeader title="Настройки и данные" subtitle="Всё хранится только на вашем устройстве" />

      <section className="card">
        <h2 className="card-title">Приветствие</h2>
        <label className="field">
          <span>Как к вам обращаться (необязательно)</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя" />
        </label>
        <button className="btn secondary" onClick={() => { setSettings({ name: name.trim() }); setStatus('Имя сохранено.') }}>Сохранить</button>
      </section>

      <section className="card">
        <h2 className="card-title">Резервная копия</h2>
        <p className="muted">Сохраните данные в файл JSON, чтобы перенести их на другое устройство или восстановить позже.</p>
        <div className="btn-row">
          <button className="btn primary" onClick={exportJson}><Icon name="download" /><span>Скачать копию</span></button>
          <button className="btn secondary" onClick={() => fileRef.current?.click()}><Icon name="upload" /><span>Загрузить из файла</span></button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void importJson(f)
            e.target.value = ''
          }}
        />
        {status && <p className="status">{status}</p>}
      </section>

      <section className="card">
        <h2 className="card-title">Установка на главный экран</h2>
        <p className="muted">Приложение можно добавить на главный экран телефона через меню браузера: «На экран “Домой”» в Safari или «Установить приложение» в Chrome. После первой загрузки основные разделы работают без интернета.</p>
      </section>

      <section className="card">
        <h2 className="card-title">Важно о хранении данных</h2>
        <p className="muted">Ваши задачи, списки и записи сохраняются в браузере этого устройства и не отправляются на сервер. Если очистить данные браузера, сохранённая информация может пропасть. На другом устройстве данные сами не появятся — перенесите их через резервную копию.</p>
      </section>

      <section className="card">
        <h2 className="card-title">Сброс приложения</h2>
        <p className="muted">Удаляет все ваши записи и возвращает исходные списки.</p>
        <button
          className="btn danger-btn"
          onClick={async () => {
            if (!window.confirm('Точно сбросить приложение? Все ваши данные будут удалены.')) return
            if (!window.confirm('Подтвердите ещё раз: удалить все данные без возможности восстановления?')) return
            await resetAll()
            setStatus('Приложение сброшено.')
          }}
        >
          Сбросить все данные
        </button>
      </section>
    </div>
  )
}
