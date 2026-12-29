import { useState } from 'react'
import { CollapsibleGroup, CollapsibleList, useCollapsibleGroups } from '../components/CollapsibleGroup'
import { Icon } from '../components/Icons'
import { Checkbox, Empty, IconButton, Modal, PageHeader, Tabs } from '../components/ui'
import { SHOP_CATEGORIES } from '../data/defaults'
import { useStore } from '../storage/store'
import type { ShopItem, StockItem, StockPlace } from '../storage/types'
import { formatMoney, formatShort, uid } from '../utils/dates'

type Tab = 'list' | 'stock'

const TABS: { id: Tab; label: string }[] = [
  { id: 'list', label: 'Список покупок' },
  { id: 'stock', label: 'Запасы дома' },
]

const CUSTOM_OPTION = '__custom__'
const OTHER = 'Другое'

/** Стандартные категории можно переименовать и переставить, но не удалить: на них опирается перенос из меню. */
const isDefaultCategory = (c: string) => SHOP_CATEGORIES.includes(c)

function pluralItems(n: number): string {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return n + ' товар'
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return n + ' товара'
  return n + ' товаров'
}

const PLACES: { id: StockPlace; title: string }[] = [
  { id: 'fridge', title: 'Холодильник' },
  { id: 'freezer', title: 'Морозильник' },
  { id: 'chem', title: 'Бытовая химия' },
  { id: 'other', title: 'Другие принадлежности' },
]

export function Shopping() {
  const { data, update } = useStore()
  const s = data.shopping
  const [tab, setTab] = useState<Tab>('list')
  const shopGroups = useCollapsibleGroups()
  const stockGroups = useCollapsibleGroups()

  const changeTab = (next: Tab) => {
    if (next === tab) return
    shopGroups.reset()
    stockGroups.reset()
    setTab(next)
  }
  const [edit, setEdit] = useState<ShopItem | null>(null)
  const [stockEdit, setStockEdit] = useState<StockItem | null>(null)
  const [hideBought, setHideBought] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customError, setCustomError] = useState('')
  const [catsOpen, setCatsOpen] = useState(false)
  const [manageNew, setManageNew] = useState('')
  const [manageError, setManageError] = useState('')
  const [renaming, setRenaming] = useState<{ from: string; value: string } | null>(null)
  const [renameError, setRenameError] = useState('')

  const setItems = (items: ShopItem[]) => update((d) => ({ ...d, shopping: { ...d.shopping, items } }))
  const setStock = (stock: StockItem[]) => update((d) => ({ ...d, shopping: { ...d.shopping, stock } }))

  const bought = s.items.filter((i) => i.bought)
  const total = s.items.reduce((sum, i) => sum + (i.price ?? 0), 0)
  const remaining = s.items.filter((i) => !i.bought).reduce((sum, i) => sum + (i.price ?? 0), 0)

  const groups = s.categories
    .map((cat) => ({ cat, items: s.items.filter((i) => i.category === cat && !(hideBought && i.bought)) }))
    .filter((g) => g.items.length > 0)
  const known = new Set(s.categories)
  const other = s.items.filter((i) => !known.has(i.category) && !(hideBought && i.bought))
  if (other.length) groups.push({ cat: 'Другое', items: other })

  const closeEdit = () => {
    setEdit(null)
    setCustomOpen(false)
    setCustomName('')
    setCustomError('')
  }

  const findCategory = (name: string) => s.categories.find((c) => c.toLowerCase() === name.toLowerCase())

  /** Добавляет свою категорию перед «Другое» и возвращает её название (или уже существующее). */
  const addCategory = (raw: string): string | null => {
    const c = raw.trim().replace(/\s+/g, ' ')
    if (!c) return null
    const existing = findCategory(c)
    if (existing) return existing
    update((d) => {
      const cats = d.shopping.categories.slice()
      if (cats.some((x) => x.toLowerCase() === c.toLowerCase())) return d
      const other = cats.indexOf(OTHER)
      cats.splice(other >= 0 ? other : cats.length, 0, c)
      return { ...d, shopping: { ...d.shopping, categories: cats } }
    })
    return c
  }

  const addCustomFromSheet = () => {
    const c = customName.trim()
    if (!c) {
      setCustomError('Введите название категории')
      return
    }
    const name = addCategory(c)
    if (edit && name) setEdit({ ...edit, category: name })
    setCustomOpen(false)
    setCustomName('')
    setCustomError('')
  }

  const saveItem = () => {
    if (!edit) return
    const name = edit.name.trim()
    if (!name) return
    // Если своя категория вписана, но кнопка «Добавить» не нажата, добавляем её сами.
    const category = customOpen && customName.trim() ? addCategory(customName) ?? edit.category : edit.category
    const previous = s.items.find((i) => i.id === edit.id)
    const item = { ...edit, name, category }
    setItems(previous ? s.items.map((i) => (i.id === edit.id ? item : i)) : [...s.items, item])
    if (!previous || previous.category !== category) {
      const known = s.categories.includes(category) || (customOpen && customName.trim())
      shopGroups.expand(known ? category : OTHER, true)
    }
    closeEdit()
  }

  const saveStock = () => {
    if (!stockEdit) return
    const name = stockEdit.name.trim()
    if (!name) return
    const exists = s.stock.some((i) => i.id === stockEdit.id)
    setStock(exists ? s.stock.map((i) => (i.id === stockEdit.id ? { ...stockEdit, name } : i)) : [...s.stock, { ...stockEdit, name }])
    const previous = s.stock.find((i) => i.id === stockEdit.id)
    if (!previous || previous.place !== stockEdit.place) stockGroups.expand(stockEdit.place, true)
    setStockEdit(null)
  }

  const moveCategory = (index: number, dir: -1 | 1) => {
    update((d) => {
      const cats = d.shopping.categories.slice()
      const j = index + dir
      if (index < 0 || j < 0 || j >= cats.length) return d
      ;[cats[index], cats[j]] = [cats[j], cats[index]]
      return { ...d, shopping: { ...d.shopping, categories: cats } }
    })
  }

  const startRename = (c: string) => {
    setRenaming({ from: c, value: c })
    setRenameError('')
  }

  const applyRename = () => {
    if (!renaming) return
    const from = renaming.from
    const to = renaming.value.trim().replace(/\s+/g, ' ')
    if (!to) {
      setRenameError('Введите название категории')
      return
    }
    if (to !== from) {
      const clash = findCategory(to)
      if (clash && clash !== from) {
        setRenameError('Категория «' + clash + '» уже есть')
        return
      }
      update((d) => ({
        ...d,
        shopping: {
          ...d.shopping,
          categories: d.shopping.categories.map((c) => (c === from ? to : c)),
          items: d.shopping.items.map((i) => (i.category === from ? { ...i, category: to } : i)),
        },
      }))
      shopGroups.rename(from, to)
      if (edit && edit.category === from) setEdit({ ...edit, category: to })
    }
    setRenaming(null)
    setRenameError('')
  }

  const deleteCategory = (c: string) => {
    if (isDefaultCategory(c)) return
    const count = s.items.filter((i) => i.category === c).length
    const one = count % 10 === 1 && count % 100 !== 11
    const question = count
      ? 'Удалить категорию «' + c + '»? ' + pluralItems(count) + ' из неё ' + (one ? 'перейдёт' : 'перейдут') + ' в «Другое».'
      : 'Удалить категорию «' + c + '»?'
    if (!window.confirm(question)) return
    update((d) => {
      const cats = d.shopping.categories.filter((x) => x !== c)
      if (!cats.includes(OTHER)) cats.push(OTHER)
      return {
        ...d,
        shopping: {
          ...d.shopping,
          categories: cats,
          items: d.shopping.items.map((i) => (i.category === c ? { ...i, category: OTHER } : i)),
        },
      }
    })
    shopGroups.remove(c)
    if (c !== OTHER && shopGroups.isOpen(c)) shopGroups.expand(OTHER)
    if (edit && edit.category === c) setEdit({ ...edit, category: OTHER })
    if (renaming?.from === c) setRenaming(null)
  }

  const addFromManage = () => {
    const c = manageNew.trim()
    if (!c) {
      setManageError('Введите название категории')
      return
    }
    addCategory(c)
    setManageNew('')
    setManageError('')
  }

  const openEdit = (item: ShopItem) => {
    setCustomOpen(false)
    setCustomName('')
    setCustomError('')
    setEdit(item)
  }

  return (
    <div className="page">
      <PageHeader title="Покупки и запасы" subtitle="Списки покупок и запасы дома" />
      <Tabs tabs={TABS} value={tab} onChange={changeTab} />

      {tab === 'list' && (
        <>
          <button className="btn primary block" onClick={() => openEdit({ id: uid(), name: '', category: s.categories[0] ?? 'Другое', qty: '', bought: false })}>
            + Добавить товар
          </button>
          <button className="link center cats-link" onClick={() => { setCatsOpen(true); setManageError(''); setRenaming(null) }}>
            Категории
          </button>
          {s.items.length > 0 && (
            <div className="summary">
              <div><span>Куплено</span><b>{bought.length} из {s.items.length}</b></div>
              <div><span>Осталось купить на</span><b>{formatMoney(remaining)}</b></div>
              <div><span>Всего примерно</span><b>{formatMoney(total)}</b></div>
            </div>
          )}
          {bought.length > 0 && (
            <div className="btn-row">
              <button className="btn ghost small-btn" onClick={() => setHideBought((v) => !v)}>{hideBought ? 'Показать купленное' : 'Скрыть купленное'}</button>
              <button
                className="btn ghost small-btn"
                onClick={() => {
                  if (window.confirm('Убрать из списка все купленные товары?')) setItems(s.items.filter((i) => !i.bought))
                }}
              >
                Удалить купленное
              </button>
            </div>
          )}
          {s.items.length === 0 && <Empty text="Список покупок пуст. Добавьте первый товар." />}
          <CollapsibleList>
          {groups.map((g) => (
            <CollapsibleGroup key={g.cat} groups={shopGroups} id={g.cat} title={g.cat} count={g.items.filter((i) => !i.bought).length} countLabel="Осталось купить">
              <ul className="list">
                {g.items.map((i) => (
                  <li key={i.id} className={'row' + (i.bought ? ' done' : '')}>
                    <Checkbox checked={i.bought} onChange={() => setItems(s.items.map((x) => (x.id === i.id ? { ...x, bought: !x.bought } : x)))} label="Отметить купленным" />
                    <div className="row-text" onClick={() => openEdit({ ...i })}>
                      <span className="row-title">{i.name}</span>
                      {(i.qty || i.price || i.fromMenu) && (
                        <span className="row-sub">{[i.qty ?? '', i.price ? formatMoney(i.price) : '', i.fromMenu ? 'из меню' : ''].filter(Boolean).join(' · ')}</span>
                      )}
                    </div>
                    <div className="row-actions">
                      <IconButton icon="edit" label="Изменить" onClick={() => openEdit({ ...i })} />
                      <IconButton icon="trash" label="Удалить" danger onClick={() => setItems(s.items.filter((x) => x.id !== i.id))} />
                    </div>
                  </li>
                ))}
              </ul>
            </CollapsibleGroup>
          ))}
          </CollapsibleList>
        </>
      )}

      {tab === 'stock' && (
        <>
          <button className="btn primary block" onClick={() => setStockEdit({ id: uid(), name: '', place: 'fridge', qty: '', low: false })}>
            + Добавить запас
          </button>
          <CollapsibleList>
          {PLACES.map((p) => {
            const items = s.stock.filter((x) => x.place === p.id)
            return (
              <CollapsibleGroup key={p.id} groups={stockGroups} id={p.id} title={p.title} count={items.length} countLabel="Товаров в запасах">
                {items.length === 0 ? (
                  <p className="muted small">Пока пусто</p>
                ) : (
                  <ul className="list">
                    {items.map((x) => (
                      <li key={x.id} className="row">
                        <div className="row-text" onClick={() => setStockEdit({ ...x })}>
                          <span className="row-title">{x.name}{x.low && <span className="badge">заканчивается</span>}</span>
                          <span className="row-sub">{[x.qty ?? '', x.expires ? 'годен до ' + formatShort(x.expires) : ''].filter(Boolean).join(' · ')}</span>
                        </div>
                        <div className="row-actions">
                          <button className={'chip tiny' + (x.low ? ' active' : '')} onClick={() => setStock(s.stock.map((y) => (y.id === x.id ? { ...y, low: !y.low } : y)))}>
                            {x.low ? 'Заканчивается' : 'Есть'}
                          </button>
                          {x.low && (
                            <button
                              className="link"
                              onClick={() => {
                                if (s.items.some((i) => !i.bought && i.name.toLowerCase() === x.name.toLowerCase())) return
                                setItems([...s.items, { id: uid(), name: x.name, category: p.id === 'chem' ? 'Бытовая химия' : 'Другое', qty: '', bought: false }])
                              }}
                            >
                              В покупки
                            </button>
                          )}
                          <IconButton icon="trash" label="Удалить" danger onClick={() => setStock(s.stock.filter((y) => y.id !== x.id))} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CollapsibleGroup>
            )
          })}
          </CollapsibleList>
        </>
      )}

      {edit && (
        <Modal title={s.items.some((i) => i.id === edit.id) ? 'Изменить товар' : 'Новый товар'} onClose={closeEdit}>
          <label className="field">
            <span>Название</span>
            <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus />
          </label>
          <div className="field">
            <span>Категория</span>
            <select
              className="input"
              aria-label="Категория"
              value={customOpen ? CUSTOM_OPTION : edit.category}
              onChange={(e) => {
                if (e.target.value === CUSTOM_OPTION) {
                  setCustomOpen(true)
                  setCustomError('')
                  return
                }
                setCustomOpen(false)
                setCustomName('')
                setCustomError('')
                setEdit({ ...edit, category: e.target.value })
              }}
            >
              {s.categories.map((c) => <option key={c} value={c}>{c}</option>)}
              {!s.categories.includes(edit.category) && <option value={edit.category}>{edit.category}</option>}
              <option value={CUSTOM_OPTION}>+ Своя категория…</option>
            </select>
            {customOpen && (
              <div className="custom-cat">
                <div className="add-form">
                  <input
                    className="input"
                    value={customName}
                    onChange={(e) => { setCustomName(e.target.value); setCustomError('') }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addCustomFromSheet()
                      }
                    }}
                    placeholder="Название новой категории"
                    aria-label="Название новой категории"
                    maxLength={40}
                    autoFocus
                  />
                  <button className="btn secondary" type="button" onClick={addCustomFromSheet}>Добавить</button>
                </div>
                {customError && <p className="field-error">{customError}</p>}
              </div>
            )}
          </div>
          <div className="field-row">
            <label className="field">
              <span>Количество</span>
              <input className="input" value={edit.qty ?? ''} onChange={(e) => setEdit({ ...edit, qty: e.target.value })} placeholder="Например, 2 шт." />
            </label>
            <label className="field">
              <span>Цена, ₽</span>
              <input
                className="input"
                type="number"
                min={0}
                inputMode="decimal"
                value={edit.price ?? ''}
                onChange={(e) => setEdit({ ...edit, price: e.target.value === '' ? undefined : Number(e.target.value) })}
              />
            </label>
          </div>
          <div className="btn-row end">
            <button className="btn ghost" onClick={closeEdit}>Отмена</button>
            <button className="btn primary" onClick={saveItem}>Сохранить</button>
          </div>
        </Modal>
      )}

      {catsOpen && (
        <Modal title="Категории" onClose={() => { setCatsOpen(false); setRenaming(null) }}>
          <p className="muted small">Здесь можно добавить свою категорию, переименовать любую, поменять порядок стрелками и удалить свои категории.</p>
          <ul className="list cat-manage">
            {s.categories.map((c, index) => {
              const count = s.items.filter((i) => i.category === c).length
              const own = !isDefaultCategory(c)
              const isRenaming = renaming?.from === c
              return (
                <li key={c} className="cat-manage-row">
                  {isRenaming && renaming ? (
                    <div className="cat-rename">
                      <div className="add-form">
                        <input
                          className="input"
                          value={renaming.value}
                          onChange={(e) => { setRenaming({ from: c, value: e.target.value }); setRenameError('') }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              applyRename()
                            }
                          }}
                          aria-label={'Новое название категории ' + c}
                          maxLength={40}
                          autoFocus
                        />
                        <IconButton icon="check" label="Сохранить название" onClick={applyRename} />
                        <IconButton icon="close" label="Отменить переименование" onClick={() => { setRenaming(null); setRenameError('') }} />
                      </div>
                      {renameError && <p className="field-error">{renameError}</p>}
                    </div>
                  ) : (
                    <>
                      <div className="row-text">
                        <span className="row-title">{c}</span>
                        <span className="row-sub">{count ? pluralItems(count) : 'Пока пусто'}{own ? ' · своя' : ''}</span>
                      </div>
                      <div className="row-actions">
                        <button type="button" className="icon-btn small" aria-label={'Выше: ' + c} title="Выше" disabled={index === 0} onClick={() => moveCategory(index, -1)}>
                          <Icon name="up" />
                        </button>
                        <button type="button" className="icon-btn small" aria-label={'Ниже: ' + c} title="Ниже" disabled={index === s.categories.length - 1} onClick={() => moveCategory(index, 1)}>
                          <Icon name="down" />
                        </button>
                        <IconButton icon="edit" label={'Переименовать: ' + c} onClick={() => startRename(c)} />
                        {own && <IconButton icon="trash" label={'Удалить: ' + c} danger onClick={() => deleteCategory(c)} />}
                      </div>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
          <div className="field">
            <span>Новая категория</span>
            <div className="add-form">
              <input
                className="input"
                value={manageNew}
                onChange={(e) => { setManageNew(e.target.value); setManageError('') }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addFromManage()
                  }
                }}
                placeholder="Например, Сладости к чаю"
                aria-label="Новая категория"
                maxLength={40}
              />
              <button className="btn secondary" type="button" onClick={addFromManage}>Добавить</button>
            </div>
            {manageError && <p className="field-error">{manageError}</p>}
          </div>
          <div className="btn-row end">
            <button className="btn primary" onClick={() => { setCatsOpen(false); setRenaming(null) }}>Готово</button>
          </div>
        </Modal>
      )}

      {stockEdit && (
        <Modal title={s.stock.some((i) => i.id === stockEdit.id) ? 'Изменить запас' : 'Новый запас'} onClose={() => setStockEdit(null)}>
          <label className="field">
            <span>Название</span>
            <input className="input" value={stockEdit.name} onChange={(e) => setStockEdit({ ...stockEdit, name: e.target.value })} autoFocus />
          </label>
          <label className="field">
            <span>Где хранится</span>
            <select className="input" value={stockEdit.place} onChange={(e) => setStockEdit({ ...stockEdit, place: e.target.value as StockPlace })}>
              {PLACES.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </label>
          <div className="field-row">
            <label className="field">
              <span>Количество</span>
              <input className="input" value={stockEdit.qty ?? ''} onChange={(e) => setStockEdit({ ...stockEdit, qty: e.target.value })} />
            </label>
            <label className="field">
              <span>Срок годности</span>
              <input className="input" type="date" value={stockEdit.expires ?? ''} onChange={(e) => setStockEdit({ ...stockEdit, expires: e.target.value || undefined })} />
            </label>
          </div>
          <label className="check-line">
            <input type="checkbox" checked={stockEdit.low} onChange={(e) => setStockEdit({ ...stockEdit, low: e.target.checked })} />
            <span>Заканчивается</span>
          </label>
          <div className="btn-row end">
            <button className="btn ghost" onClick={() => setStockEdit(null)}>Отмена</button>
            <button className="btn primary" onClick={saveStock}>Сохранить</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
