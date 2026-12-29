import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icons'
import type { IconName } from './Icons'

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="page-head">
      <a className="icon-btn" href="#/" aria-label="На главную"><Icon name="back" /></a>
      <div className="page-head-text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} className={'tab' + (value === t.id ? ' active' : '')} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Progress({ done, total, label }: { done: number; total: number; label?: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="progress-card">
      <div className="progress-row">
        <span>{label ?? `Выполнено ${done} из ${total}`}</span>
        <b>{pct}%</b>
      </div>
      <div className="progress-bar"><i style={{ width: pct + '%' }} /></div>
    </div>
  )
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" className={'check' + (checked ? ' on' : '')} role="checkbox" aria-checked={checked} aria-label={label} onClick={onChange}>
      {checked && <Icon name="check" />}
    </button>
  )
}

export function IconButton({ icon, label, onClick, danger }: { icon: IconName; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" className={'icon-btn small' + (danger ? ' danger' : '')} aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} />
    </button>
  )
}

export function Empty({ text }: { text: string }) {
  return <p className="empty">{text}</p>
}

/** Поле ввода с кнопкой добавления. */
export function AddForm({ placeholder, onAdd, buttonLabel = 'Добавить' }: { placeholder: string; onAdd: (value: string) => void; buttonLabel?: string }) {
  const [value, setValue] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = value.trim()
    if (!v) return
    onAdd(v)
    setValue('')
  }
  return (
    <form className="add-form" onSubmit={submit}>
      <input className="input" value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      <button className="btn primary" type="submit"><Icon name="plus" /><span>{buttonLabel}</span></button>
    </form>
  )
}

/** Простое модальное окно. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <IconButton icon="close" label="Закрыть" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  )
}
