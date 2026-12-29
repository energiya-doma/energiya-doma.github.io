import { useState } from 'react'
import { CollapsibleGroup, CollapsibleList, useCollapsibleGroups, groupItems } from '../components/CollapsibleGroup'
import { Empty, IconButton, PageHeader } from '../components/ui'
import { useStore } from '../storage/store'
import type { MoneyEntry } from '../storage/types'
import { MONTHS, formatMoney, formatShort, todayISO, uid } from '../utils/dates'

// Доходы и расходы с одинаковым названием категории не смешиваются.
const financeKey = (e: Pick<MoneyEntry, 'type' | 'category'>) => JSON.stringify([e.type, e.category])

const BAR_COLORS = ['#87977C', '#B8795E', '#D9C8AE', '#a08a5e', '#7a6247', '#8d7b9c', '#8a7f74', '#c9a27e']

export function Finance() {
  const { data, update } = useStore()
  const f = data.finance
  const now = new Date()
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [type, setType] = useState<'income' | 'expense'>('expense')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState(f.expenseCategories[0] ?? 'Другое')
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const historyGroups = useCollapsibleGroups()

  const cats = type === 'expense' ? f.expenseCategories : f.incomeCategories
  const entries = f.entries.filter((e) => e.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date))
  const income = entries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0)
  const expense = entries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0)

  const byCat: Record<string, number> = {}
  for (const e of entries) if (e.type === 'expense') byCat[e.category] = (byCat[e.category] ?? 0) + e.amount
  const catList = Object.entries(byCat).sort((a, b) => b[1] - a[1])
  const maxCat = catList[0]?.[1] ?? 0

  const add = (ev: React.FormEvent) => {
    ev.preventDefault()
    const value = Number(amount.replace(',', '.'))
    if (!value || value <= 0) return
    const entry: MoneyEntry = { id: uid(), type, amount: Math.round(value * 100) / 100, category: cats.includes(category) ? category : cats[0] ?? 'Другое', date, note: note.trim() || undefined }
    update((d) => ({ ...d, finance: { ...d.finance, entries: [...d.finance.entries, entry] } }))
    if (entry.date.startsWith(month)) historyGroups.expand(financeKey(entry), true)
    setAmount('')
    setNote('')
  }

  const [y, m] = month.split('-').map(Number)

  return (
    <div className="page">
      <PageHeader title="Семейные финансы" subtitle="Доходы и расходы. Данные хранятся только на вашем устройстве" />
      <div className="card slim"><div className="cal-head">
        <IconButton icon="chevronLeft" label="Предыдущий месяц" onClick={() => { historyGroups.reset(); const d = new Date(y, m - 2, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }} />
        <b>{MONTHS[(m || 1) - 1]} {y}</b>
        <IconButton icon="chevronRight" label="Следующий месяц" onClick={() => { historyGroups.reset(); const d = new Date(y, m, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }} />
      </div></div>

      <div className="summary three">
        <div><span>Доходы</span><b className="pos">{formatMoney(income)}</b></div>
        <div><span>Расходы</span><b className="neg">{formatMoney(expense)}</b></div>
        <div><span>Остаток</span><b>{formatMoney(income - expense)}</b></div>
      </div>

      <form className="card" onSubmit={add}>
        <h2 className="card-title">Новая запись</h2>
        <div className="seg">
          <button type="button" className={type === 'expense' ? 'active' : ''} onClick={() => { setType('expense'); setCategory(f.expenseCategories[0] ?? 'Другое') }}>Расход</button>
          <button type="button" className={type === 'income' ? 'active' : ''} onClick={() => { setType('income'); setCategory(f.incomeCategories[0] ?? 'Другое') }}>Доход</button>
        </div>
        <div className="field-row">
          <label className="field">
            <span>Сумма, ₽</span>
            <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          </label>
          <label className="field">
            <span>Дата</span>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Категория</span>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Заметка</span>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Необязательно" />
        </label>
        <button className="btn primary block" type="submit">Добавить</button>
      </form>

      {catList.length > 0 && (
        <section className="card">
          <h2 className="card-title">Расходы по категориям</h2>
          <div className="bars">
            {catList.map(([c, v], i) => (
              <div key={c} className="bar-row">
                <div className="bar-label"><span>{c}</span><b>{formatMoney(v)}</b></div>
                <div className="bar"><i style={{ width: (maxCat ? (v / maxCat) * 100 : 0) + '%', background: BAR_COLORS[i % BAR_COLORS.length] }} /></div>
              </div>
            ))}
          </div>
        </section>
      )}

      {entries.length === 0 ? (
      <section className="card">
        <h2 className="card-title">История за месяц</h2>
        <Empty text="За этот месяц записей нет." />
      </section>
      ) : (
        <>
          <h2 className="collapsible-section-title">История за месяц</h2>
          <CollapsibleList>
            {groupItems(entries, financeKey).map((g) => {
              const first = g.items[0]
              return (
                <CollapsibleGroup key={g.key} groups={historyGroups} id={g.key} title={first.type === 'income' ? first.category + ' · Доход' : first.category} count={g.items.length} countLabel="Записей">
            <ul className="list">
              {g.items.map((e) => (
                <li key={e.id} className="row">
                  <div className="row-text">
                    <span className="row-title">{e.category}{e.note ? ' · ' + e.note : ''}</span>
                    <span className="row-sub">{formatShort(e.date)} · {e.type === 'income' ? 'Доход' : 'Расход'}</span>
                  </div>
                  <b className={e.type === 'income' ? 'pos' : 'neg'}>{e.type === 'income' ? '+' : '−'}{formatMoney(e.amount)}</b>
                  <IconButton icon="trash" label="Удалить" danger onClick={() => update((d) => ({ ...d, finance: { ...d.finance, entries: d.finance.entries.filter((x) => x.id !== e.id) } }))} />
                </li>
              ))}
            </ul>
                </CollapsibleGroup>
              )
            })}
          </CollapsibleList>
        </>
      )}
      <p className="hint">Это не банковский сервис: вводить банковские данные не нужно. Регулярные платежи появятся на следующем этапе.</p>
    </div>
  )
}

