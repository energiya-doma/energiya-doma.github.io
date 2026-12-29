import { useState } from 'react'
import { CollapsibleGroup, CollapsibleList, useCollapsibleGroups, groupItems } from '../components/CollapsibleGroup'
import { PageHeader } from '../components/ui'
import { Icon } from '../components/Icons'
import { useStore } from '../storage/store'
import type { PrintCopy } from '../storage/types'
import { PRINT_TEMPLATES, cloneCopy, findTemplate } from '../templates/printTemplates'

const ACCENTS = ['#87977C', '#B8795E', '#51483F']

// Наглядная группировка шаблонов. Новые шаблоны без группы попадут в «Другие шаблоны».
const PRINT_GROUP_BY_ID: Record<string, string> = {
  'cleaning-checklist': 'Уборка и порядок',
  'daily-checklist': 'Уборка и порядок',
  'weekly-planner': 'Планирование',
  'shopping-list': 'Кухня и покупки',
  'weekly-menu': 'Кухня и покупки',
}
const PRINT_GROUPS = ['Уборка и порядок', 'Планирование', 'Кухня и покупки', 'Другие шаблоны']

export function Printables({ id }: { id?: string }) {
  const { data } = useStore()
  const groups = useCollapsibleGroups()
  if (id) {
    const tpl = findTemplate(id)
    if (tpl) return <PrintEditor id={id} />
  }
  return (
    <div className="page">
      <PageHeader title="Распечатай и повесь" subtitle="Шаблоны для печати" />
      <p className="muted">Откройте шаблон, заполните его и распечатайте или сохраните в PDF через окно печати браузера. Ваши правки сохраняются в личной копии, а исходный шаблон всегда можно вернуть.</p>
      <CollapsibleList>
        {groupItems(PRINT_TEMPLATES, (t) => PRINT_GROUP_BY_ID[t.id] ?? 'Другие шаблоны', PRINT_GROUPS).map((g) => (
          <CollapsibleGroup key={g.key} groups={groups} id={g.key} title={g.key} count={g.items.length} countLabel="Шаблонов">
            <div className="print-grid collapsible-inset">
              {g.items.map((t) => {
              const copy = data.print.copies[t.id]
              const doc = copy ?? t.original
              return (
              <a key={t.id} href={'#/print/' + t.id} className="print-card card">
              <div className="print-thumb" style={{ borderTopColor: doc.accent }}>
                <b>{doc.title}</b>
                <div className="print-thumb-lines">
                  {doc.rows.slice(0, 5).map((r, i) => <span key={i}>{r[0] || '—'}</span>)}
                </div>
              </div>
              <h3>{t.title}</h3>
              <p>{t.description}</p>
              {copy && <span className="badge">есть ваша копия</span>}
              <span className="btn secondary small-btn">Открыть</span>
            </a>
              )
              })}
            </div>
          </CollapsibleGroup>
        ))}
      </CollapsibleList>
      <p className="hint">Новые шаблоны (меню, бюджет, трекеры и другие) появятся на следующем этапе.</p>
    </div>
  )
}

function PrintEditor({ id }: { id: string }) {
  const { data, update } = useStore()
  const tpl = findTemplate(id)!
  const copy = data.print.copies[id]
  const doc: PrintCopy = copy ?? tpl.original
  const [editing, setEditing] = useState(false)
  const [bw, setBw] = useState(false)

  const saveCopy = (next: PrintCopy) => update((d) => ({ ...d, print: { copies: { ...d.print.copies, [id]: next } } }))
  const startEdit = () => {
    if (!copy) saveCopy(cloneCopy(tpl.original))
    setEditing(true)
  }
  const restore = () => {
    if (window.confirm('Вернуть исходный шаблон? Ваша копия с изменениями будет удалена.')) {
      update((d) => {
        const copies = { ...d.print.copies }
        delete copies[id]
        return { ...d, print: { copies } }
      })
      setEditing(false)
    }
  }

  const setCell = (r: number, c: number, v: string) => {
    const rows = doc.rows.map((row) => row.slice())
    rows[r][c] = v
    saveCopy({ ...cloneCopy(doc), rows })
  }
  const setColumn = (c: number, v: string) => {
    const columns = doc.columns.slice()
    columns[c] = v
    saveCopy({ ...cloneCopy(doc), columns })
  }
  const addRow = () => saveCopy({ ...cloneCopy(doc), rows: [...doc.rows.map((r) => r.slice()), doc.columns.map(() => '')] })
  const removeRow = (r: number) => saveCopy({ ...cloneCopy(doc), rows: doc.rows.filter((_, i) => i !== r).map((row) => row.slice()) })

  const isCheckCol = (c: number) => /готово|куплено/i.test(doc.columns[c])
  const accent = bw ? '#333' : doc.accent

  return (
    <div className="page print-page">
      <div className="no-print">
        <div className="page-head">
          <a className="icon-btn" href="#/print" aria-label="К списку шаблонов"><Icon name="back" /></a>
          <div className="page-head-text">
            <h1>{tpl.title}</h1>
            <p>{copy ? 'Открыта ваша личная копия' : 'Исходный шаблон'}</p>
          </div>
        </div>
        <div className="btn-row">
          {!editing ? (
            <button className="btn secondary" onClick={startEdit}><Icon name="edit" /><span>Заполнить</span></button>
          ) : (
            <button className="btn secondary" onClick={() => setEditing(false)}><Icon name="check" /><span>Готово</span></button>
          )}
          <button className="btn primary" onClick={() => window.print()}><Icon name="printer" /><span>Распечатать</span></button>
          <button className="btn primary" onClick={() => window.print()}><Icon name="download" /><span>Скачать PDF</span></button>
          {copy && <button className="btn ghost" onClick={restore}><Icon name="reset" /><span>Вернуть исходный шаблон</span></button>}
        </div>
        <label className="check-line">
          <input type="checkbox" checked={bw} onChange={(e) => setBw(e.target.checked)} />
          <span>Чёрно-белый вариант для печати</span>
        </label>
        <p className="hint">Чтобы сохранить PDF, в окне печати выберите «Сохранить как PDF». Формат бумаги — А4.</p>

        {editing && (
          <section className="card edit-panel">
            <label className="field">
              <span>Заголовок</span>
              <input className="input" value={doc.title} onChange={(e) => saveCopy({ ...cloneCopy(doc), title: e.target.value })} />
            </label>
            <label className="field">
              <span>Подзаголовок</span>
              <input className="input" value={doc.subtitle} onChange={(e) => saveCopy({ ...cloneCopy(doc), subtitle: e.target.value })} />
            </label>
            <div className="field">
              <span>Цвет оформления</span>
              <div className="chips">
                {ACCENTS.map((a) => (
                  <button key={a} className={'swatch' + (doc.accent === a ? ' active' : '')} style={{ background: a }} aria-label={'Цвет ' + a} onClick={() => saveCopy({ ...cloneCopy(doc), accent: a })} />
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      <div className={'sheet' + (bw ? ' bw' : '')} style={{ ['--accent' as string]: accent }}>
        <div className="sheet-head">
          <h2>{doc.title}</h2>
          {doc.subtitle && <p>{doc.subtitle}</p>}
        </div>
        <table className="sheet-table">
          <thead>
            <tr>
              {doc.columns.map((c, i) => (
                <th key={i}>
                  {editing ? <input value={c} onChange={(e) => setColumn(i, e.target.value)} aria-label={'Колонка ' + (i + 1)} /> : c}
                </th>
              ))}
              {editing && <th className="no-print narrow" />}
            </tr>
          </thead>
          <tbody>
            {doc.rows.map((row, r) => (
              <tr key={r}>
                {doc.columns.map((_, c) => (
                  <td key={c} className={isCheckCol(c) ? 'check-cell' : ''}>
                    {editing ? (
                      <input value={row[c] ?? ''} onChange={(e) => setCell(r, c, e.target.value)} aria-label={`Строка ${r + 1}, ${doc.columns[c]}`} />
                    ) : isCheckCol(c) && !row[c] ? (
                      <span className="box" />
                    ) : (
                      row[c]
                    )}
                  </td>
                ))}
                {editing && (
                  <td className="no-print narrow">
                    <button className="icon-btn small danger" aria-label="Удалить строку" onClick={() => removeRow(r)}><Icon name="trash" /></button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {editing && <button className="btn ghost no-print" onClick={addRow}>+ Добавить строку</button>}
        <div className="sheet-foot">Энергия дома · Твой дом. Твои планы. Твой уют.</div>
      </div>
    </div>
  )
}
