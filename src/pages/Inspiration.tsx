import { useState } from 'react'
import { CollapsibleGroup, CollapsibleList, groupItems, useCollapsibleGroups } from '../components/CollapsibleGroup'
import { AddForm, Empty, IconButton, PageHeader, Tabs } from '../components/ui'
import { Icon } from '../components/Icons'
import { useStore } from '../storage/store'
import { PHRASES, PHRASE_THEMES } from '../data/content'
import { imageUrl, useImages } from '../hooks/images'
import { dayOfYear, uid } from '../utils/dates'

type Tab = 'cards' | 'favorites' | 'mine'

export function Inspiration() {
  const { data, update } = useStore()
  const images = useImages()
  const [tab, setTab] = useState<Tab>('cards')
  const [theme, setTheme] = useState('Все')
  const [index, setIndex] = useState(() => dayOfYear(new Date()) % PHRASES.length)

  const phraseGroups = useCollapsibleGroups()

  const list = theme === 'Все' ? PHRASES : PHRASES.filter((p) => p.theme === theme)
  const current = list[index % Math.max(list.length, 1)] ?? PHRASES[0]
  const favs = data.inspiration.favorites
  const isFav = favs.includes(current.id)

  const toggleFav = (id: string) =>
    update((d) => {
      const f = d.inspiration.favorites
      return { ...d, inspiration: { ...d.inspiration, favorites: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] } }
    })

  const favPhrases = [
    ...PHRASES.filter((p) => favs.includes(p.id)).map((p) => ({ id: p.id, text: p.text, theme: p.theme })),
    ...data.inspiration.custom.filter((c) => favs.includes(c.id)).map((c) => ({ ...c, theme: 'Мои фразы' })),
  ]

  const share = async (text: string) => {
    try {
      if (navigator.share) await navigator.share({ text: `«${text}» — Энергия дома` })
      else {
        await navigator.clipboard.writeText(text)
        window.alert('Фраза скопирована.')
      }
    } catch {
      /* пользователь закрыл окно */
    }
  }

  return (
    <div className="page">
      <PageHeader title="Вдохновение и мотивация" subtitle="Фразы и идеи для хорошего дня" />
      <Tabs
        tabs={[{ id: 'cards', label: 'Карточки' }, { id: 'favorites', label: 'Избранное' }, { id: 'mine', label: 'Мои фразы' }]}
        value={tab}
        onChange={(next) => { if (next !== tab) { phraseGroups.reset(); setTab(next) } }}
      />

      {tab === 'cards' && (
        <>
          <div className="chips scroll">
            {PHRASE_THEMES.map((t) => (
              <button key={t} className={'chip' + (theme === t ? ' active' : '')} onClick={() => { setTheme(t); setIndex(0); phraseGroups.reset() }}>{t}</button>
            ))}
          </div>
          <section className="quote-card" id="quote-print">
            <img src={imageUrl(images.inspiration)} alt="" />
            <div className="quote-in">
              <span className="tag">{current.theme}</span>
              <q>{current.text}</q>
            </div>
          </section>
          <div className="btn-row">
            <button className="btn primary" onClick={() => setIndex((i) => (i + 1) % list.length)}>Следующая мысль</button>
            <button className={'btn secondary' + (isFav ? ' fav' : '')} onClick={() => toggleFav(current.id)}>
              <Icon name={isFav ? 'heartFill' : 'heart'} /><span>{isFav ? 'В избранном' : 'В избранное'}</span>
            </button>
          </div>
          <div className="btn-row">
            <button className="btn ghost" onClick={() => share(current.text)}>Поделиться</button>
            <button className="btn ghost" onClick={() => { document.body.classList.add('print-quote'); window.print(); setTimeout(() => document.body.classList.remove('print-quote'), 500) }}>
              Распечатать карточку
            </button>
          </div>
          <h2 className="collapsible-section-title">Все фразы по темам</h2>
          <CollapsibleList>
            {groupItems(list, (p) => p.theme, PHRASE_THEMES.filter((t) => t !== 'Все')).map((g) => (
              <CollapsibleGroup key={g.key} groups={phraseGroups} id={g.key} title={g.key} count={g.items.length} countLabel="Фраз">
                <ul className="list">
                  {g.items.map((p) => (
                    <li key={p.id} className="row">
                      <div className="row-text" onClick={() => {
                        const i = list.findIndex((x) => x.id === p.id)
                        if (i >= 0) setIndex(i)
                        document.getElementById('quote-print')?.scrollIntoView({ block: 'center' })
                      }}>
                        <span className="row-title">«{p.text}»</span>
                      </div>
                      <IconButton icon={favs.includes(p.id) ? 'heartFill' : 'heart'} label={favs.includes(p.id) ? 'Убрать из избранного' : 'В избранное'} onClick={() => toggleFav(p.id)} />
                    </li>
                  ))}
                </ul>
              </CollapsibleGroup>
            ))}
          </CollapsibleList>
        </>
      )}

      {tab === 'favorites' && (
        <section className="card">
          <h2 className="card-title">Избранные фразы</h2>
          {favPhrases.length === 0 && <Empty text="В избранном пока пусто. Нажмите «В избранное» на понравившейся карточке." />}
          {groupItems(favPhrases, (p) => p.theme).length <= 1 && (
          <ul className="list">
            {favPhrases.map((p) => (
              <li key={p.id} className="row">
                <div className="row-text"><span className="row-title">«{p.text}»</span></div>
                <IconButton icon="heartFill" label="Убрать из избранного" onClick={() => toggleFav(p.id)} />
              </li>
            ))}
          </ul>
          )}
        </section>
      )}
      {tab === 'favorites' && groupItems(favPhrases, (p) => p.theme).length > 1 && (
        <CollapsibleList>
          {groupItems(favPhrases, (p) => p.theme, [...PHRASE_THEMES.filter((t) => t !== 'Все'), 'Мои фразы']).map((g) => (
            <CollapsibleGroup key={g.key} groups={phraseGroups} id={g.key} title={g.key} count={g.items.length} countLabel="Фраз">
          <ul className="list">
            {g.items.map((p) => (
              <li key={p.id} className="row">
                <div className="row-text"><span className="row-title">«{p.text}»</span></div>
                <IconButton icon="heartFill" label="Убрать из избранного" onClick={() => toggleFav(p.id)} />
              </li>
            ))}
          </ul>
            </CollapsibleGroup>
          ))}
        </CollapsibleList>
      )}

      {tab === 'mine' && (
        <section className="card">
          <h2 className="card-title">Мои фразы</h2>
          <AddForm placeholder="Напишите свою фразу" onAdd={(text) => update((d) => ({ ...d, inspiration: { ...d.inspiration, custom: [...d.inspiration.custom, { id: uid(), text }] } }))} />
          {data.inspiration.custom.length === 0 && <Empty text="Здесь будут ваши собственные фразы." />}
          <ul className="list">
            {data.inspiration.custom.map((c) => (
              <li key={c.id} className="row">
                <div className="row-text"><span className="row-title">«{c.text}»</span></div>
                <div className="row-actions">
                  <IconButton icon={favs.includes(c.id) ? 'heartFill' : 'heart'} label="Избранное" onClick={() => toggleFav(c.id)} />
                  <IconButton
                    icon="trash"
                    label="Удалить"
                    danger
                    onClick={() => update((d) => ({ ...d, inspiration: { favorites: d.inspiration.favorites.filter((x) => x !== c.id), custom: d.inspiration.custom.filter((x) => x.id !== c.id) } }))}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
