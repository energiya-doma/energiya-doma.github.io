import { useState } from 'react'
import { Empty, PageHeader } from '../components/ui'
import { Icon } from '../components/Icons'
import { useStore } from '../storage/store'
import { ARTICLES, ARTICLE_CATEGORIES } from '../data/content'
import { imageUrl, useImages } from '../hooks/images'

export function Encyclopedia() {
  const { data, update } = useStore()
  const images = useImages()
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('Все')
  const [open, setOpen] = useState<string | null>(null)
  const [onlyFav, setOnlyFav] = useState(false)
  const favs = data.encyclopedia.favorites

  const q = query.trim().toLowerCase()
  const list = ARTICLES.filter((a) => (cat === 'Все' || a.category === cat) && (!q || (a.title + ' ' + a.summary + ' ' + a.steps.join(' ')).toLowerCase().includes(q)) && (!onlyFav || favs.includes(a.id)))

  const toggleFav = (id: string) =>
    update((d) => {
      const f = d.encyclopedia.favorites
      return { ...d, encyclopedia: { favorites: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] } }
    })

  const article = ARTICLES.find((a) => a.id === open)
  if (article) {
    return (
      <div className="page">
        <div className="page-head">
          <button className="icon-btn" aria-label="К списку статей" onClick={() => setOpen(null)}><Icon name="back" /></button>
          <div className="page-head-text">
            <h1>{article.title}</h1>
            <p>{article.category}</p>
          </div>
          <button className={'icon-btn' + (favs.includes(article.id) ? ' fav' : '')} aria-label="Избранное" onClick={() => toggleFav(article.id)}>
            <Icon name={favs.includes(article.id) ? 'heartFill' : 'heart'} />
          </button>
        </div>
        <img className="article-img" src={imageUrl(images.interior)} alt="" />
        <section className="card">
          <p>{article.summary}</p>
          <ol className="steps">
            {article.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
          {article.tip && <p className="tip">Совет: {article.tip}</p>}
        </section>
      </div>
    )
  }

  return (
    <div className="page">
      <PageHeader title="Домашняя энциклопедия" subtitle="Полезные советы по быту" />
      <div className="search">
        <Icon name="search" />
        <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск по советам" aria-label="Поиск по советам" />
      </div>
      <div className="chips scroll">
        {ARTICLE_CATEGORIES.map((c) => (
          <button key={c} className={'chip' + (cat === c ? ' active' : '')} onClick={() => setCat(c)}>{c}</button>
        ))}
        <button className={'chip' + (onlyFav ? ' active' : '')} onClick={() => setOnlyFav((v) => !v)}>♥ Избранное</button>
      </div>
      {list.length === 0 && <Empty text="Ничего не найдено. Попробуйте другой запрос." />}
      <div className="stack">
        {list.map((a) => (
          <button key={a.id} className="article-card card" onClick={() => setOpen(a.id)}>
            <span className="badge">{a.category}</span>
            <h3>{a.title}</h3>
            <p>{a.summary}</p>
            {favs.includes(a.id) && <span className="fav-mark">♥</span>}
          </button>
        ))}
      </div>
      <p className="hint">Новые статьи появятся на следующем этапе.</p>
    </div>
  )
}
