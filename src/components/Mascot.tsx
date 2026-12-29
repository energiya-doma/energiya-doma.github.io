import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { imageUrl, useImages } from '../hooks/images'
import type { MascotOption } from '../hooks/images'
import { Icon } from './Icons'
import { Modal } from './ui'
import { applyMascotIcons, MASCOT_ICON_NOTE } from '../utils/mascotIcons'

const KEY = 'energiya-doma:mascot'
let memoryChoice = ''
const listeners = new Set<() => void>()

function getChoice(): string {
  try {
    return localStorage.getItem(KEY) ?? memoryChoice
  } catch {
    return memoryChoice
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      memoryChoice = ''
      listener()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function saveChoice(id: string) {
  memoryChoice = id
  applyMascotIcons(id)
  try {
    localStorage.setItem(KEY, id)
  } catch {
    /* выбор сохранится до закрытия страницы */
  }
  listeners.forEach((l) => l())
}

export function useMascot() {
  const images = useImages()
  const choice = useSyncExternalStore(subscribe, getChoice)
  const options: MascotOption[] =
    Array.isArray(images.mascots) && images.mascots.length > 0
      ? images.mascots
      : [{ id: 'house', name: 'Домик', image: images.mascot }]
  const fallback = options.find((m) => m.image === images.mascot) ?? options[0]
  const selected = options.find((m) => m.id === choice) ?? fallback
  return { options, selected }
}

/** Талисман на главной и окно выбора. */
export function MascotPicker() {
  const { options, selected } = useMascot()
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const close = useCallback(() => {
    setOpen(false)
    window.setTimeout(() => buttonRef.current?.focus({ preventScroll: true }), 0)
  }, [])

  useEffect(() => {
    if (!open) return
    const dialog = document.querySelector<HTMLElement>('.mascot-picker-root [role=dialog]')
    const chosen = dialog?.querySelector<HTMLElement>('.mascot-option.selected')
    chosen?.focus({ preventScroll: true })
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !dialog) return
      const focusable = [...dialog.querySelectorAll<HTMLElement>('button')]
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', trap)
    return () => window.removeEventListener('keydown', trap)
  }, [open])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="mascot"
        aria-label={'Сменить талисмана. Сейчас выбран: ' + selected.name}
        title="Сменить талисмана"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <img src={imageUrl(selected.image)} alt={selected.name + ' — хранитель уюта'} />
        <span className="mascot-edit" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15.5 5.5l3 3M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20z" />
          </svg>
        </span>
      </button>
      {open &&
        createPortal(
          <div className="mascot-picker-root">
            <Modal title="Выберите талисмана" onClose={close}>
              <p className="mascot-intro">Кто будет хранить уют вашего дома?</p>
              <p className="hint mascot-icon-note">{MASCOT_ICON_NOTE}</p>
              <div className="mascot-grid">
                {options.map((m) => {
                  const active = m.id === selected.id
                  return (
                    <button
                      type="button"
                      key={m.id}
                      className={'mascot-option' + (active ? ' selected' : '')}
                      data-mascot={m.id}
                      aria-pressed={active}
                      onClick={() => {
                        saveChoice(m.id)
                        close()
                      }}
                    >
                      <span className="mascot-option-img">
                        <img src={imageUrl(m.image)} alt="" />
                      </span>
                      <span className="mascot-option-name">{m.name}</span>
                      {active && (
                        <span className="mascot-check" aria-hidden="true"><Icon name="check" /></span>
                      )}
                    </button>
                  )
                })}
              </div>
            </Modal>
          </div>,
          document.body,
        )}
    </>
  )
}
