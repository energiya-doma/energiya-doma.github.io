import { useState } from 'react'
import { Checkbox, Empty, IconButton, Modal, PageHeader, Tabs } from '../components/ui'
import { useStore } from '../storage/store'
import type { ShopItem, StockItem, StockPlace } from '../storage/types'
import { formatMoney, formatShort, uid } from '../utils/dates'

type Tab = 'list' | 'stock'

const TABS: { id: Tab; label: string }[] = [
  { id: 'list', label: 'Список покупок' },
  { id: 'stock', label: 'Запасы дома' },
]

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
  const [edit, setEdit] = useState<ShopItem | null>(null)
  const [stockEdit, setStockEdit] = useState<StockItem | null>(null)
  const [hideBought, setHideBought] = useState(false)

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

  const saveItem = () => {
    if (!edit) return
    const name = edit.name.trim()
    if (!name) return
    const exists = s.items.some((i) => i.id === edit.id)
    setItems(exists ? s.items.map((i) => (i.id === edit.id ? { ...edit, name } : i)) : [...s.items, { ...edit, name }])
    setEdit(null)
  }

  const saveStock = () => {
    if (!stockEdit) return
    const name = stockEdit.name.trim()
    if (!name) return
    const exists = s.stock.some((i) => i.id === stockEdit.id)
    setStock(exists ? s.stock.map((i) => (i.id === stockEdit.id ? { ...stockEdit, name } : i)) : [...s.stock, { ...stockEdit, name }])
    setStockEdit(null)
  }

  return (
    <div className="page">
      <PageHeader title="Покупки и запасы" subtitle="Списки покупок и запасы дома" />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {tab === 'list' && (
        <>
          <button className="btn primary block" onClick={() => setEdit({ id: uid(), name: '', category: s.categories[0] ?? 'Другое', qty: '', bought: false })}>
            + Добавить товар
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
          {groups.map((g) => (
            <section key={g.cat} className="card">
              <h2 className="card-title small-title">{g.cat}</h2>
              <ul className="list">
                {g.items.map((i) => (
                  <li key={i.id} className={'row' + (i.bought ? ' done' : '')}>
                    <Checkbox checked={i.bought} onChange={() => setItems(s.items.map((x) => (x.id === i.id ? { ...x, bought: !x.bought } : x)))} label="Отметить купленным" />
                    <div className="row-text" onClick={() => setEdit({ ...i })}>
                      <span className="row-title">{i.name}</span>
                      {(i.qty || i.price || i.fromMenu) && (
                        <span className="row-sub">{[i.qty ?? '', i.price ? formatMoney(i.price) : '', i.fromMenu ? 'из меню' : ''].filter(Boolean).join(' · ')}</span>
                      )}
                    </div>
                    <div className="row-actions">
                      <IconButton icon="edit" label="Изменить" onClick={() => setEdit({ ...i })} />
                      <IconButton icon="trash" label="Удалить" danger onClick={() => setItems(s.items.filter((x) => x.id !== i.id))} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      {tab === 'stock' && (
        <>
          <button className="btn primary block" onClick={() => setStockEdit({ id: uid(), name: '', place: 'fridge', qty: '', low: false })}>
            + Добавить запас
          </button>
          {PLACES.map((p) => {
            const items = s.stock.filter((x) => x.place === p.id)
            return (
              <section key={p.id} className="card">
                <h2 className="card-title small-title">{p.title}</h2>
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
              </section>
            )
          })}
        </>
      )}

      {edit && (
        <Modal title={s.items.some((i) => i.id === edit.id) ? 'Изменить товар' : 'Новый товар'} onClose={() => setEdit(null)}>
          <label className="field">
            <span>Название</span>
            <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus />
          </label>
          <label className="field">
            <span>Категория</span>
            <select className="input" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
              {s.categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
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
            <button className="btn ghost" onClick={() => setEdit(null)}>Отмена</button>
            <button className="btn primary" onClick={saveItem}>Сохранить</button>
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
