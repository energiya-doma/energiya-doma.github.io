import { useState } from 'react'
import { CollapsibleGroup, CollapsibleList, useCollapsibleGroups } from '../components/CollapsibleGroup'
import { Empty, IconButton, Modal, PageHeader, Tabs } from '../components/ui'
import { Icon } from '../components/Icons'
import { useStore } from '../storage/store'
import type { Dish, MealKey, Recipe } from '../storage/types'
import { MEALS, makeSampleMenu } from '../data/defaults'
import { WEEKDAYS, WEEKDAYS_SHORT, todayISO, uid, weekdayIndex } from '../utils/dates'
import { ingredientName, parseRecipeText } from '../utils/recipeParser'

type Tab = 'week' | 'recipes'

const TABS: { id: Tab; label: string }[] = [
  { id: 'week', label: 'Меню на неделю' },
  { id: 'recipes', label: 'Мои рецепты' },
]

interface ImportState {
  text: string
  parsed: boolean
  title: string
  ingredients: string
  steps: string
  day: string
  meal: MealKey
  addToMenu: boolean
  addToShopping: boolean
}

interface PlanTarget {
  recipe: Recipe
  day: string
  meal: MealKey
}

interface DishDraft {
  day: string
  meal: MealKey
  id?: string
  name: string
  ingredients: string
  portions: string
  note: string
}

const splitIngredients = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)

export function Menu() {
  const { data, update } = useStore()
  const m = data.menu
  const todayIdx = weekdayIndex(todayISO())
  const [tab, setTab] = useState<Tab>('week')
  const [day, setDay] = useState(todayIdx)
  const [draft, setDraft] = useState<DishDraft | null>(null)
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const [message, setMessage] = useState('')
  const [imp, setImp] = useState<ImportState | null>(null)
  const [plan, setPlan] = useState<PlanTarget | null>(null)
  const recipeGroups = useCollapsibleGroups()

  const dayMenu = m.week[String(day)] ?? { breakfast: [], lunch: [], dinner: [], snack: [] }

  const setDayMenu = (d: string, next: Record<MealKey, Dish[]>) =>
    update((s) => ({ ...s, menu: { ...s.menu, week: { ...s.menu.week, [d]: next } } }))

  const saveDish = () => {
    if (!draft) return
    const name = draft.name.trim()
    if (!name) return
    const current = m.week[draft.day] ?? { breakfast: [], lunch: [], dinner: [], snack: [] }
    const list = current[draft.meal] ?? []
    const dish: Dish = {
      id: draft.id ?? uid(),
      name,
      ingredients: splitIngredients(draft.ingredients),
      portions: draft.portions ? Number(draft.portions) : undefined,
      note: draft.note.trim() || undefined,
    }
    const nextList = draft.id ? list.map((x) => (x.id === draft.id ? dish : x)) : [...list, dish]
    setDayMenu(draft.day, { ...current, [draft.meal]: nextList })
    setDraft(null)
  }

  const removeDish = (meal: MealKey, id: string) => {
    setDayMenu(String(day), { ...dayMenu, [meal]: (dayMenu[meal] ?? []).filter((x) => x.id !== id) })
  }

  const addToShopping = (dishes: Dish[], label: string) => {
    const names = dishes.flatMap((d) => d.ingredients)
    if (names.length === 0) {
      setMessage('У выбранных блюд не указаны ингредиенты.')
      return
    }
    let added = 0
    update((s) => {
      const existing = new Set(s.shopping.items.filter((i) => !i.bought).map((i) => i.name.toLowerCase()))
      const fresh = []
      for (const n of names) {
        const key = n.toLowerCase()
        if (existing.has(key)) continue
        existing.add(key)
        fresh.push({ id: uid(), name: n, category: guessCategory(n), bought: false, fromMenu: true })
        added++
      }
      return { ...s, shopping: { ...s.shopping, items: [...s.shopping.items, ...fresh] } }
    })
    setTimeout(() => setMessage(added ? `${label}: добавлено в список покупок — ${added}.` : 'Все ингредиенты уже есть в списке покупок.'), 0)
  }

  const parseImport = () => {
    if (!imp) return
    const p = parseRecipeText(imp.text)
    setImp({ ...imp, parsed: true, title: p.title, ingredients: p.ingredients.join('\n'), steps: p.steps.map((x, i) => (i + 1) + '. ' + x).join('\n') })
  }

  const saveImport = () => {
    if (!imp) return
    const name = imp.title.trim()
    if (!name) return
    const ingredients = imp.ingredients.split('\n').map((x) => x.trim()).filter(Boolean)
    const steps = imp.steps.split('\n').map((x) => x.trim()).filter(Boolean)
    const note = steps.join('\n')
    const rec: Recipe = { id: uid(), name, ingredients, note: note || undefined, favorite: false }
    const dayKey = imp.day
    const mealKey = imp.meal
    let added = 0
    update((s) => {
      const recipes = [...s.menu.recipes, rec]
      let week = s.menu.week
      if (imp.addToMenu) {
        const dm = week[dayKey] ?? { breakfast: [], lunch: [], dinner: [], snack: [] }
        const dish: Dish = { id: uid(), name, ingredients, note: note || undefined }
        week = { ...week, [dayKey]: { ...dm, [mealKey]: [...(dm[mealKey] ?? []), dish] } }
      }
      let items = s.shopping.items
      if (imp.addToShopping) {
        const existing = new Set(items.filter((i) => !i.bought).map((i) => i.name.toLowerCase()))
        const fresh = []
        for (const ing of ingredients) {
          const n = ingredientName(ing)
          const key = n.toLowerCase()
          if (existing.has(key)) continue
          existing.add(key)
          fresh.push({ id: uid(), name: n, category: guessCategory(n), bought: false, fromMenu: true })
        }
        added = fresh.length
        items = [...items, ...fresh]
      }
      return { ...s, menu: { ...s.menu, recipes, week }, shopping: { ...s.shopping, items } }
    })
    if (tab !== 'recipes') recipeGroups.reset()
    recipeGroups.expand('other', true)
    const parts = ['Рецепт «' + name + '» сохранён в «Мои рецепты».']
    if (imp.addToMenu) parts.push('Добавлен в меню: ' + WEEKDAYS[Number(dayKey)] + ', ' + (MEALS.find((x) => x.key === mealKey)?.title.toLowerCase() ?? '') + '.')
    if (imp.addToShopping) parts.push(added ? 'В список покупок добавлено: ' + added + '.' : 'Все ингредиенты уже есть в списке покупок.')
    setMessage(parts.join(' '))
    setImp(null)
    setTab('recipes')
  }

  const addPlanToMenu = () => {
    if (!plan) return
    const r = plan.recipe
    update((s) => {
      const dm = s.menu.week[plan.day] ?? { breakfast: [], lunch: [], dinner: [], snack: [] }
      const dish: Dish = { id: uid(), name: r.name, ingredients: r.ingredients, note: r.note }
      return { ...s, menu: { ...s.menu, week: { ...s.menu.week, [plan.day]: { ...dm, [plan.meal]: [...(dm[plan.meal] ?? []), dish] } } } }
    })
    setMessage('«' + r.name + '» добавлен в меню: ' + WEEKDAYS[Number(plan.day)] + ', ' + (MEALS.find((x) => x.key === plan.meal)?.title.toLowerCase() ?? '') + '.')
    setPlan(null)
  }

  const saveRecipe = () => {
    if (!recipe) return
    const name = recipe.name.trim()
    if (!name) return
    update((s) => {
      const exists = s.menu.recipes.some((r) => r.id === recipe.id)
      const recipes = exists ? s.menu.recipes.map((r) => (r.id === recipe.id ? { ...recipe, name } : r)) : [...s.menu.recipes, { ...recipe, name }]
      return { ...s, menu: { ...s.menu, recipes } }
    })
    const previous = m.recipes.find((r) => r.id === recipe.id)
    if (!previous || previous.favorite !== recipe.favorite) recipeGroups.expand(recipe.favorite ? 'favorite' : 'other', true)
    setRecipe(null)
  }

  return (
    <div className="page">
      <PageHeader title="Меню и кухня" subtitle="Меню на неделю и рецепты" />
      <Tabs tabs={TABS} value={tab} onChange={(next) => { if (next !== tab) { recipeGroups.reset(); setTab(next) } }} />
      {message && (
        <div className="notice">
          <span>{message}</span>
          <a className="btn ghost small-btn" href="#/shopping">К покупкам</a>
        </div>
      )}

      {tab === 'week' && (
        <>
          <div className="chips">
            {WEEKDAYS.map((d, i) => (
              <button key={d} className={'chip' + (day === i ? ' active' : '') + (i === todayIdx ? ' today' : '')} onClick={() => setDay(i)}>{WEEKDAYS_SHORT[i]}</button>
            ))}
          </div>
          <section className="card">
            <div className="sub-title-row">
              <h2 className="card-title">{WEEKDAYS[day]}{day === todayIdx ? ' · сегодня' : ''}</h2>
              <button className="link" onClick={() => addToShopping(MEALS.flatMap((x) => dayMenu[x.key] ?? []), WEEKDAYS[day])}>
                Ингредиенты дня в покупки
              </button>
            </div>
            {MEALS.map((meal) => {
              const list = dayMenu[meal.key] ?? []
              return (
                <div key={meal.key} className="meal">
                  <div className="meal-head">
                    <h3>{meal.title}</h3>
                    <button className="link" onClick={() => setDraft({ day: String(day), meal: meal.key, name: '', ingredients: '', portions: '2', note: '' })}>+ Блюдо</button>
                  </div>
                  {list.length === 0 ? (
                    <p className="muted small">Не запланировано</p>
                  ) : (
                    <ul className="list compact">
                      {list.map((d) => (
                        <li key={d.id} className="row">
                          <div className="row-text" onClick={() => setDraft({ day: String(day), meal: meal.key, id: d.id, name: d.name, ingredients: d.ingredients.join(', '), portions: d.portions ? String(d.portions) : '', note: d.note ?? '' })}>
                            <span className="row-title">{d.name}</span>
                            <span className="row-sub">{[d.portions ? `${d.portions} порц.` : '', d.ingredients.join(', ')].filter(Boolean).join(' · ') || 'Ингредиенты не указаны'}</span>
                          </div>
                          <div className="row-actions">
                            <IconButton icon="cart" label="Добавить ингредиенты в покупки" onClick={() => addToShopping([d], d.name)} />
                            <IconButton icon="edit" label="Изменить" onClick={() => setDraft({ day: String(day), meal: meal.key, id: d.id, name: d.name, ingredients: d.ingredients.join(', '), portions: d.portions ? String(d.portions) : '', note: d.note ?? '' })} />
                            <IconButton icon="trash" label="Удалить" danger onClick={() => removeDish(meal.key, d.id)} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </section>
          <div className="btn-row">
            <button
              className="btn secondary"
              onClick={() => addToShopping(Object.values(m.week).flatMap((dm) => MEALS.flatMap((x) => dm[x.key] ?? [])), 'Меню на неделю')}
            >
              <Icon name="cart" /><span>Всё меню в список покупок</span>
            </button>
            <button
              className="btn ghost"
              onClick={() => {
                if (window.confirm('Вернуть примерное меню на неделю? Ваши изменения в меню будут заменены.')) {
                  update((s) => ({ ...s, menu: { ...s.menu, week: makeSampleMenu() } }))
                }
              }}
            >
              Вернуть примерное меню
            </button>
          </div>
        </>
      )}

      {tab === 'recipes' && (
        <section className="card">
          <div className="sub-title-row">
            <h2 className="card-title">Мои рецепты и любимые блюда</h2>
            <button className="link" onClick={() => setRecipe({ id: uid(), name: '', ingredients: [], note: '', favorite: false })}>+ Рецепт</button>
          </div>
          <button
            className="btn secondary block"
            onClick={() => setImp({ text: '', parsed: false, title: '', ingredients: '', steps: '', day: String(todayIdx), meal: 'dinner', addToMenu: false, addToShopping: false })}
          >
            Добавить рецепт из текста
          </button>
          <p className="hint">Скопируйте рецепт с любого сайта и вставьте текст. Приложение само разделит его на название, ингредиенты и шаги. Всё обрабатывается на вашем устройстве.</p>
          {m.recipes.length === 0 && <Empty text="Рецептов пока нет. Добавьте первый." />}
          {m.recipes.some((r) => r.favorite) && m.recipes.some((r) => !r.favorite) ? (
            <CollapsibleList>
              {[
                { id: 'favorite', title: 'Любимые рецепты', items: m.recipes.filter((r) => r.favorite) },
                { id: 'other', title: 'Остальные рецепты', items: m.recipes.filter((r) => !r.favorite) },
              ].map((g) => (
                <CollapsibleGroup key={g.id} groups={recipeGroups} id={g.id} title={g.title} count={g.items.length} countLabel="Рецептов">
          <ul className="list">
            {g.items.map((r) => (
              <li key={r.id} className="row">
                <button
                  className={'icon-btn small' + (r.favorite ? ' fav' : '')}
                  aria-label={r.favorite ? 'Убрать из любимых' : 'В любимые'}
                  onClick={() => {
                  update((s) => ({ ...s, menu: { ...s.menu, recipes: s.menu.recipes.map((x) => (x.id === r.id ? { ...x, favorite: !x.favorite } : x)) } }))
                  recipeGroups.expand(r.favorite ? 'other' : 'favorite')
                }}
                >
                  <Icon name={r.favorite ? 'heartFill' : 'heart'} />
                </button>
                <div className="row-text" onClick={() => setRecipe({ ...r })}>
                  <span className="row-title">{r.name}</span>
                  <span className="row-sub">{r.ingredients.join(', ')}</span>
                  {r.note && <span className="row-sub">{r.note}</span>}
                </div>
                <div className="row-actions">
                  <button className="link" onClick={() => setPlan({ recipe: r, day: String(todayIdx), meal: 'dinner' })}>В меню</button>
                  <IconButton icon="cart" label="Ингредиенты в покупки" onClick={() => addToShopping([{ id: r.id, name: r.name, ingredients: r.ingredients.map(ingredientName) }], r.name)} />
                  <IconButton icon="edit" label="Изменить" onClick={() => setRecipe({ ...r })} />
                  <IconButton
                    icon="trash"
                    label="Удалить"
                    danger
                    onClick={() => {
                      if (window.confirm(`Удалить рецепт «${r.name}»?`)) update((s) => ({ ...s, menu: { ...s.menu, recipes: s.menu.recipes.filter((x) => x.id !== r.id) } }))
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
                </CollapsibleGroup>
              ))}
            </CollapsibleList>
          ) : (
          <ul className="list">
            {m.recipes.slice().sort((a, b) => Number(b.favorite) - Number(a.favorite)).map((r) => (
              <li key={r.id} className="row">
                <button
                  className={'icon-btn small' + (r.favorite ? ' fav' : '')}
                  aria-label={r.favorite ? 'Убрать из любимых' : 'В любимые'}
                  onClick={() => {
                  update((s) => ({ ...s, menu: { ...s.menu, recipes: s.menu.recipes.map((x) => (x.id === r.id ? { ...x, favorite: !x.favorite } : x)) } }))
                  recipeGroups.expand(r.favorite ? 'other' : 'favorite')
                }}
                >
                  <Icon name={r.favorite ? 'heartFill' : 'heart'} />
                </button>
                <div className="row-text" onClick={() => setRecipe({ ...r })}>
                  <span className="row-title">{r.name}</span>
                  <span className="row-sub">{r.ingredients.join(', ')}</span>
                  {r.note && <span className="row-sub">{r.note}</span>}
                </div>
                <div className="row-actions">
                  <button className="link" onClick={() => setPlan({ recipe: r, day: String(todayIdx), meal: 'dinner' })}>В меню</button>
                  <IconButton icon="cart" label="Ингредиенты в покупки" onClick={() => addToShopping([{ id: r.id, name: r.name, ingredients: r.ingredients.map(ingredientName) }], r.name)} />
                  <IconButton icon="edit" label="Изменить" onClick={() => setRecipe({ ...r })} />
                  <IconButton
                    icon="trash"
                    label="Удалить"
                    danger
                    onClick={() => {
                      if (window.confirm(`Удалить рецепт «${r.name}»?`)) update((s) => ({ ...s, menu: { ...s.menu, recipes: s.menu.recipes.filter((x) => x.id !== r.id) } }))
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
          )}
        </section>
      )}

      {imp && (
        <Modal title="Добавить рецепт из текста" onClose={() => setImp(null)}>
          {!imp.parsed ? (
            <>
              <label className="field">
                <span>Вставьте текст рецепта</span>
                <textarea
                  className="input"
                  rows={10}
                  value={imp.text}
                  onChange={(e) => setImp({ ...imp, text: e.target.value })}
                  placeholder={'Название блюда\n\nИнгредиенты:\nТворог — 500 г\n…\n\nПриготовление:\n1. …'}
                  autoFocus
                />
              </label>
              <div className="btn-row end">
                <button className="btn ghost" onClick={() => setImp(null)}>Отмена</button>
                <button className="btn primary" disabled={!imp.text.trim()} onClick={parseImport}>Разобрать рецепт</button>
              </div>
            </>
          ) : (
            <>
              <p className="muted">Проверьте результат и поправьте, если нужно. Каждый ингредиент и каждый шаг — с новой строки.</p>
              <label className="field">
                <span>Название</span>
                <input className="input" value={imp.title} onChange={(e) => setImp({ ...imp, title: e.target.value })} />
              </label>
              <label className="field">
                <span>Ингредиенты</span>
                <textarea className="input" rows={6} value={imp.ingredients} onChange={(e) => setImp({ ...imp, ingredients: e.target.value })} />
              </label>
              <label className="field">
                <span>Приготовление</span>
                <textarea className="input" rows={6} value={imp.steps} onChange={(e) => setImp({ ...imp, steps: e.target.value })} />
              </label>
              <label className="check-line">
                <input type="checkbox" checked={imp.addToMenu} onChange={(e) => setImp({ ...imp, addToMenu: e.target.checked })} />
                <span>Добавить в меню на неделю</span>
              </label>
              {imp.addToMenu && (
                <div className="field-row">
                  <label className="field">
                    <span>День</span>
                    <select className="input" value={imp.day} onChange={(e) => setImp({ ...imp, day: e.target.value })}>
                      {WEEKDAYS.map((d, i) => <option key={d} value={String(i)}>{d}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Приём пищи</span>
                    <select className="input" value={imp.meal} onChange={(e) => setImp({ ...imp, meal: e.target.value as MealKey })}>
                      {MEALS.map((x) => <option key={x.key} value={x.key}>{x.title}</option>)}
                    </select>
                  </label>
                </div>
              )}
              <label className="check-line">
                <input type="checkbox" checked={imp.addToShopping} onChange={(e) => setImp({ ...imp, addToShopping: e.target.checked })} />
                <span>Добавить ингредиенты в список покупок</span>
              </label>
              <div className="btn-row end">
                <button className="btn ghost" onClick={() => setImp({ ...imp, parsed: false })}>Назад</button>
                <button className="btn primary" onClick={saveImport}>Сохранить рецепт</button>
              </div>
            </>
          )}
        </Modal>
      )}

      {plan && (
        <Modal title="Добавить в меню" onClose={() => setPlan(null)}>
          <p className="muted">«{plan.recipe.name}»</p>
          <div className="field-row">
            <label className="field">
              <span>День</span>
              <select className="input" value={plan.day} onChange={(e) => setPlan({ ...plan, day: e.target.value })}>
                {WEEKDAYS.map((d, i) => <option key={d} value={String(i)}>{d}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Приём пищи</span>
              <select className="input" value={plan.meal} onChange={(e) => setPlan({ ...plan, meal: e.target.value as MealKey })}>
                {MEALS.map((x) => <option key={x.key} value={x.key}>{x.title}</option>)}
              </select>
            </label>
          </div>
          <div className="btn-row end">
            <button className="btn ghost" onClick={() => setPlan(null)}>Отмена</button>
            <button className="btn primary" onClick={addPlanToMenu}>Добавить</button>
          </div>
        </Modal>
      )}

      {draft && (
        <Modal title={draft.id ? 'Изменить блюдо' : 'Новое блюдо'} onClose={() => setDraft(null)}>
          <label className="field">
            <span>Название блюда</span>
            <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />
          </label>
          {m.recipes.length > 0 && !draft.id && (
            <label className="field">
              <span>Или выбрать из моих рецептов</span>
              <select
                className="input"
                defaultValue=""
                onChange={(e) => {
                  const r = m.recipes.find((x) => x.id === e.target.value)
                  if (r) setDraft({ ...draft, name: r.name, ingredients: r.ingredients.join(', '), note: r.note ?? '' })
                }}
              >
                <option value="">—</option>
                {m.recipes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            <span>Ингредиенты (через запятую)</span>
            <textarea className="input" rows={3} value={draft.ingredients} onChange={(e) => setDraft({ ...draft, ingredients: e.target.value })} placeholder="Картофель, морковь, лук" />
          </label>
          <label className="field">
            <span>Количество порций</span>
            <input className="input" type="number" min={1} inputMode="numeric" value={draft.portions} onChange={(e) => setDraft({ ...draft, portions: e.target.value })} />
          </label>
          <label className="field">
            <span>Заметка к рецепту</span>
            <textarea className="input" rows={2} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>
          <div className="btn-row end">
            <button className="btn ghost" onClick={() => setDraft(null)}>Отмена</button>
            <button className="btn primary" onClick={saveDish}>Сохранить</button>
          </div>
        </Modal>
      )}

      {recipe && (
        <Modal title={m.recipes.some((r) => r.id === recipe.id) ? 'Изменить рецепт' : 'Новый рецепт'} onClose={() => setRecipe(null)}>
          <RecipeForm recipe={recipe} onChange={setRecipe} />
          <div className="btn-row end">
            <button className="btn ghost" onClick={() => setRecipe(null)}>Отмена</button>
            <button className="btn primary" onClick={saveRecipe}>Сохранить</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function RecipeForm({ recipe, onChange }: { recipe: Recipe; onChange: (r: Recipe) => void }) {
  const [ings, setIngs] = useState(recipe.ingredients.join(', '))
  return (
    <>
      <label className="field">
        <span>Название</span>
        <input className="input" value={recipe.name} onChange={(e) => onChange({ ...recipe, name: e.target.value })} autoFocus />
      </label>
      <label className="field">
        <span>Ингредиенты (через запятую)</span>
        <textarea
          className="input"
          rows={3}
          value={ings}
          onChange={(e) => {
            setIngs(e.target.value)
            onChange({ ...recipe, ingredients: splitIngredients(e.target.value) })
          }}
        />
      </label>
      <label className="field">
        <span>Как готовить, заметки</span>
        <textarea className="input" rows={3} value={recipe.note ?? ''} onChange={(e) => onChange({ ...recipe, note: e.target.value })} />
      </label>
      <label className="check-line">
        <input type="checkbox" checked={recipe.favorite} onChange={(e) => onChange({ ...recipe, favorite: e.target.checked })} />
        <span>Любимое блюдо</span>
      </label>
    </>
  )
}

function guessCategory(name: string): string {
  const n = name.toLowerCase()
  const rules: [string, string[]][] = [
    ['Молочные продукты', ['молок', 'творог', 'сметан', 'сыр', 'йогурт', 'кефир', 'масло сливочное', 'сливочное масло']],
    ['Мясо и рыба', ['куриц', 'куриное', 'куриные', 'говядин', 'свинин', 'фарш', 'рыб', 'тунец', 'колбас', 'пельмен']],
    ['Овощи и фрукты', ['картоф', 'морков', 'лук', 'капуст', 'свёкл', 'свекл', 'помидор', 'огурц', 'кабач', 'баклажан', 'перец', 'яблок', 'банан', 'мандарин', 'лимон', 'зелень', 'чеснок', 'брокколи', 'салат', 'ягод']],
    ['Хлеб и выпечка', ['хлеб', 'печенье', 'лаваш']],
    ['Напитки', ['сок', 'чай', 'кофе', 'морс']],
    ['Бакалея', ['рис', 'гречк', 'макарон', 'лапша', 'мука', 'хлопья', 'горох', 'манн', 'сахар', 'дрожж', 'паста томатная', 'томатная паста', 'орех', 'варенье', 'яйц']],
  ]
  for (const [cat, keys] of rules) if (keys.some((k) => n.includes(k))) return cat
  return 'Другое'
}
