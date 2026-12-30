import { useEffect, useMemo, useState } from 'react'
import { CollapsibleGroup, CollapsibleList, useCollapsibleGroups, groupItems } from './CollapsibleGroup'
import { Checkbox, Empty, IconButton, Modal } from './ui'
import { useMascot } from './Mascot'
import { imageUrl } from '../hooks/images'
import { useStore } from '../storage/store'
import type { Chore, FamilyMember, FamilyTask, HabitsData, Reward } from '../storage/types'
import { addDays, formatDayMonth, mondayOf, plural, todayISO, uid } from '../utils/dates'
import {
  BADGES, MEMBER_EMOJIS, balanceOf, clampCoins, earnedInWeek, refreshBadges, weekLeaders,
} from '../utils/familyGame'

type Celebrate = { kind: 'confetti' | 'mascot'; text: string; key: number } | null

function Avatar({ member, size = 52, crown = false }: { member: FamilyMember; size?: number; crown?: boolean }) {
  const { options } = useMascot()
  const mascot = member.avatar.startsWith('mascot:') ? options.find((m) => m.id === member.avatar.slice(7)) : undefined
  return (
    <span className="fg-avatar" style={{ width: size, height: size, fontSize: size * 0.52 }}>
      {mascot ? <img src={imageUrl(mascot.image)} alt="" /> : <span aria-hidden="true">{member.avatar.startsWith('mascot:') ? '🙂' : member.avatar}</span>}
      {crown && <span className="fg-crown" aria-label="Корона недели">👑</span>}
    </span>
  )
}

function Celebration({ c }: { c: Celebrate }) {
  const { selected } = useMascot()
  if (!c) return null
  const pieces = Array.from({ length: 28 }, (_, i) => i)
  const colors = ['#B8795E', '#87977C', '#D9C8AE', '#E7D9C9', '#e2b04a']
  return (
    <div className="fg-celebrate" key={c.key} aria-live="polite">
      {c.kind === 'confetti' && (
        <div className="fg-confetti" aria-hidden="true">
          {pieces.map((i) => (
            <i key={i} style={{ left: (i * 37) % 100 + '%', background: colors[i % colors.length], animationDelay: (i % 7) * 0.08 + 's', transform: 'rotate(' + (i * 47) % 360 + 'deg)' }} />
          ))}
        </div>
      )}
      <div className={'fg-toast' + (c.kind === 'mascot' ? ' with-mascot' : '')}>
        {c.kind === 'mascot' && <img className="fg-toast-mascot" src={imageUrl(selected.image)} alt="" />}
        <span>{c.text}</span>
      </div>
    </div>
  )
}

function CoinTag({ n }: { n: number }) {
  return <span className="fg-coins">🪙 {n}</span>
}

export function FamilyPanel() {
  const { data, update } = useStore()
  const h = data.habits
  const game = h.game
  const { options: mascots } = useMascot()
  const today = todayISO()
  const monday = mondayOf(today)

  const [selected, setSelected] = useState<string | null>(null)
  const [editing, setEditing] = useState<FamilyMember | 'new' | null>(null)
  const [celebrate, setCelebrate] = useState<Celebrate>(null)
  const [assignFor, setAssignFor] = useState<{ title: string; coins: number; choreId?: string } | null>(null)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskCoins, setTaskCoins] = useState(1)
  const [taskMember, setTaskMember] = useState('')
  const groups = useCollapsibleGroups()

  useEffect(() => {
    if (!celebrate) return
    const t = window.setTimeout(() => setCelebrate(null), 2600)
    return () => window.clearTimeout(t)
  }, [celebrate])

  const show = (kind: 'confetti' | 'mascot', text: string) => setCelebrate({ kind, text, key: Date.now() })

  const memberById = (id?: string) => h.members.find((m) => m.id === id)
  const leaders = useMemo(() => weekLeaders(h, monday), [h, monday])
  const selectedMember = memberById(selected ?? undefined)

  /** Применяет изменение к habits и пересчитывает значки. */
  const change = (fn: (h: HabitsData) => HabitsData, opts: { silentBadges?: boolean } = {}) => {
    let freshTitles: string[] = []
    update((d) => {
      const next = fn(d.habits)
      const r = refreshBadges(next)
      freshTitles = r.fresh.map((f) => {
        const b = BADGES.find((x) => x.id === f.badge)
        const m = r.habits.members.find((x) => x.id === f.memberId)
        return (b ? b.icon + ' ' + b.title : f.badge) + (m ? ' — ' + m.name : '')
      })
      return { ...d, habits: r.habits }
    })
    if (freshTitles.length && !opts.silentBadges) {
      window.setTimeout(() => show('confetti', 'Новый значок: ' + freshTitles.join(', ')), 900)
    }
  }

  // ---------- tasks ----------
  const toggleTask = (t: FamilyTask) => {
    if (!t.done) {
      const member = memberById(t.memberId)
      const coins = clampCoins(t.coins ?? 1)
      change((hh) => {
        const family = hh.family.map((x) =>
          x.id === t.id ? { ...x, done: true, doneDate: today, awarded: member ? coins : 0, awardedTo: member?.id } : x,
        )
        const moves = member && coins > 0
          ? [...hh.game.moves, { id: uid(), memberId: member.id, amount: coins, earned: coins, date: today, kind: 'task' as const, taskId: t.id }]
          : hh.game.moves
        return { ...hh, family, game: { ...hh.game, moves } }
      })
      if (member && coins > 0) show('mascot', `${member.name}: +🪙 ${coins}. Отлично!`)
      else show('mascot', 'Отлично, задание выполнено!')
    } else {
      change((hh) => {
        const family = hh.family.map((x) => (x.id === t.id ? { ...x, done: false, doneDate: undefined, awarded: undefined, awardedTo: undefined } : x))
        let moves = hh.game.moves
        if (t.awarded && t.awardedTo) {
          moves = [...moves, { id: uid(), memberId: t.awardedTo, amount: -t.awarded, earned: -t.awarded, date: t.doneDate ?? today, kind: 'undo' as const, taskId: t.id }]
        }
        return { ...hh, family, game: { ...hh.game, moves } }
      })
    }
  }

  const deleteTask = (t: FamilyTask) => {
    change((hh) => {
      let moves = hh.game.moves
      if (t.done && t.awarded && t.awardedTo) {
        moves = [...moves, { id: uid(), memberId: t.awardedTo, amount: -t.awarded, earned: -t.awarded, date: t.doneDate ?? today, kind: 'undo' as const, taskId: t.id }]
      }
      return { ...hh, family: hh.family.filter((x) => x.id !== t.id), game: { ...hh.game, moves } }
    })
  }

  const addTask = (title: string, coins: number, memberId: string) => {
    const m = memberById(memberId)
    const task: FamilyTask = { id: uid(), title, assignee: m ? m.name : 'Все', memberId: m?.id, coins: clampCoins(coins), done: false }
    change((hh) => ({ ...hh, family: [...hh.family, task] }))
    groups.expand(task.assignee, true)
  }

  // ---------- members ----------
  const saveMember = (name: string, avatar: string) => {
    const n = name.trim()
    if (!n) return
    if (editing === 'new') {
      if (h.members.some((m) => m.name === n)) return
      change((hh) => ({ ...hh, members: [...hh.members, { id: uid(), name: n, avatar }] }))
    } else if (editing) {
      const id = editing.id
      const old = editing.name
      if (h.members.some((m) => m.name === n && m.id !== id)) return
      change((hh) => ({
        ...hh,
        members: hh.members.map((m) => (m.id === id ? { ...m, name: n, avatar } : m)),
        family: hh.family.map((t) => (t.memberId === id || (!t.memberId && t.assignee === old) ? { ...t, assignee: n, memberId: id } : t)),
      }))
      groups.rename(old, n)
    }
    setEditing(null)
  }

  const removeMember = (m: FamilyMember) => {
    if (!window.confirm(`Убрать ${m.name} из семьи? Его задания останутся в списке.`)) return
    change((hh) => ({ ...hh, members: hh.members.filter((x) => x.id !== m.id) }))
    if (selected === m.id) setSelected(null)
    setEditing(null)
  }

  // ---------- visible tasks ----------
  const visibleTasks = selectedMember ? h.family.filter((t) => t.memberId === selectedMember.id) : h.family
  const taskGroups = groupItems(visibleTasks, (t) => t.assignee, ['Все', ...h.members.map((m) => m.name)])

  const renderTask = (t: FamilyTask) => (
    <li key={t.id} className={'row' + (t.done ? ' done' : '')}>
      <Checkbox checked={t.done} onChange={() => toggleTask(t)} label={`Отметить выполнение: ${t.title}`} />
      <div className="row-text" onClick={() => toggleTask(t)}>
        <span className="row-title">{t.title}</span>
        <span className="row-sub">Исполнитель: {t.assignee}</span>
      </div>
      <CoinTag n={t.done && t.awarded !== undefined ? t.awarded : (t.coins ?? 1)} />
      <IconButton icon="trash" label="Удалить" danger onClick={() => { if (window.confirm(`Удалить задание «${t.title}»?`)) deleteTask(t) }} />
    </li>
  )

  return (
    <>
      <Celebration c={celebrate} />

      {/* Члены семьи */}
      <section className="card fg-members" aria-label="Члены семьи">
        <div className="fg-members-scroll">
          {h.members.map((m) => {
            const bal = balanceOf(game, m.id)
            const active = selected === m.id
            return (
              <div key={m.id} className={'fg-member' + (active ? ' active' : '')}>
                <button type="button" className="fg-member-btn" aria-pressed={active} onClick={() => setSelected(active ? null : m.id)} data-member={m.name}>
                  <Avatar member={m} crown={leaders.ids.includes(m.id)} />
                  <span className="fg-member-name">{m.name}</span>
                  <span className="fg-member-coins" data-balance={bal}>🪙 {bal}</span>
                </button>
                <button type="button" className="fg-member-edit" aria-label={`Изменить ${m.name}`} onClick={() => setEditing(m)}>•••</button>
              </div>
            )
          })}
          <button type="button" className="fg-member fg-member-add" onClick={() => setEditing('new')}>
            <span className="fg-avatar add" style={{ width: 52, height: 52 }}>+</span>
            <span className="fg-member-name">Добавить</span>
          </button>
        </div>
        {h.members.length === 0 && <p className="muted fg-hint">Добавьте членов семьи, чтобы они получали монетки за домашние дела.</p>}
      </section>

      {selectedMember && <MemberStats member={selectedMember} h={h} monday={monday} onClose={() => setSelected(null)} />}

      {/* Задания */}
      <section className="card">
        <h2 className="card-title">{selectedMember ? `Задания: ${selectedMember.name}` : 'Задания'}</h2>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const title = taskTitle.trim()
            if (!title) return
            addTask(title, taskCoins, taskMember || selectedMember?.id || '')
            setTaskTitle('')
          }}
        >
          <input className="input" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Задание, например: полить цветы" aria-label="Задание" />
          <div className="fg-form-row">
            <select className="input" value={taskMember || selectedMember?.id || ''} onChange={(e) => setTaskMember(e.target.value)} aria-label="Исполнитель">
              <option value="">Все</option>
              {h.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <label className="fg-price-input">
              <span aria-hidden="true">🪙</span>
              <input className="input" type="number" min={0} max={999} inputMode="numeric" value={taskCoins} onChange={(e) => setTaskCoins(clampCoins(e.target.value))} aria-label="Монетки за задание" />
            </label>
            <button className="btn primary" type="submit">Добавить</button>
          </div>
        </form>
        {visibleTasks.length === 0 && <Empty text={selectedMember ? 'У этого члена семьи пока нет заданий. Выберите дело из каталога ниже.' : 'Заданий пока нет.'} />}
        {!selectedMember && taskGroups.length > 1 ? (
          <CollapsibleList>
            {taskGroups.map((g) => (
              <CollapsibleGroup key={g.key} groups={groups} id={g.key} title={g.key} count={g.items.filter((t) => !t.done).length} countLabel="Осталось заданий">
                <ul className="list">{g.items.map(renderTask)}</ul>
              </CollapsibleGroup>
            ))}
          </CollapsibleList>
        ) : (
          <ul className="list">{visibleTasks.map(renderTask)}</ul>
        )}
      </section>

      {/* Каталог дел */}
      <CollapsibleList>
        <CollapsibleGroup groups={groups} id="fg-catalog" title="Каталог домашних дел" count={game.chores.length} countLabel="Дел в каталоге">
          <p className="muted fg-hint">Нажмите «Поручить», чтобы дать дело члену семьи. Цену можно поменять.</p>
          <ul className="list">
            {game.chores.map((c) => (
              <ChoreRow
                key={c.id}
                chore={c}
                onAssign={() => setAssignFor({ title: c.title, coins: c.coins, choreId: c.id })}
                onPrice={(coins) => change((hh) => ({ ...hh, game: { ...hh.game, chores: hh.game.chores.map((x) => (x.id === c.id ? { ...x, coins } : x)) } }))}
                onRename={(title) => change((hh) => ({ ...hh, game: { ...hh.game, chores: hh.game.chores.map((x) => (x.id === c.id ? { ...x, title } : x)) } }))}
                onDelete={() => { if (window.confirm(`Убрать «${c.title}» из каталога?`)) change((hh) => ({ ...hh, game: { ...hh.game, chores: hh.game.chores.filter((x) => x.id !== c.id) } })) }}
              />
            ))}
          </ul>
          <NewPricedItem placeholder="Своё дело, например: помыть зеркало" onAdd={(title, coins) => change((hh) => ({ ...hh, game: { ...hh.game, chores: [...hh.game.chores, { id: uid(), title, coins }] } }))} />
        </CollapsibleGroup>

        {/* Магазин наград */}
        <CollapsibleGroup groups={groups} id="fg-shop" title="🎁 Магазин наград" count={game.rewards.length} countLabel="Наград">
          <ShopRewards h={h} change={change} onBought={(text) => show('confetti', text)} memberHint={selectedMember?.id} />
        </CollapsibleGroup>

        {/* Общая копилка */}
        <CollapsibleGroup groups={groups} id="fg-goal" title="🏺 Общая копилка" count={game.goal ? Math.min(game.goal.saved, game.goal.target) : game.goalsDone.length} countLabel={game.goal ? 'Собрано монеток' : 'Собрано копилок'}>
          <GoalCard h={h} change={change} onReached={(text) => show('confetti', text)} defaultMember={selectedMember?.id} />
        </CollapsibleGroup>
      </CollapsibleList>

      {/* Итоги недели */}
      <WeekResults h={h} monday={monday} leaders={leaders} />

      {/* Значки */}
      <CollapsibleList>
        <CollapsibleGroup groups={groups} id="fg-badges" title="🏅 Значки" count={Object.values(game.badges).reduce((s, b) => s + b.length, 0)} countLabel="Получено значков">
          <ul className="fg-badge-list">
            {BADGES.map((b) => {
              const owners = h.members.filter((m) => (game.badges[m.id] ?? []).includes(b.id))
              return (
                <li key={b.id} className="fg-badge-item">
                  <span className="fg-badge-icon" aria-hidden="true">{b.icon}</span>
                  <span className="fg-badge-text"><b>{b.title}</b><small>{b.hint}</small></span>
                  <span className="fg-badge-owners">{owners.length ? owners.map((m) => m.name).join(', ') : '—'}</span>
                </li>
              )
            })}
          </ul>
        </CollapsibleGroup>
      </CollapsibleList>

      {editing && (
        <MemberEditor
          member={editing === 'new' ? null : editing}
          mascots={mascots}
          onSave={saveMember}
          onDelete={editing === 'new' ? undefined : () => removeMember(editing as FamilyMember)}
          onClose={() => setEditing(null)}
        />
      )}

      {assignFor && (
        <Modal title={`Поручить: ${assignFor.title}`} onClose={() => setAssignFor(null)}>
          <p className="muted">За выполнение — 🪙 {assignFor.coins}. Кому поручить?</p>
          <div className="fg-assign-list">
            {h.members.map((m) => (
              <button key={m.id} type="button" className="fg-assign-btn" onClick={() => { addTask(assignFor.title, assignFor.coins, m.id); setAssignFor(null) }}>
                <Avatar member={m} size={40} />
                <span>{m.name}</span>
              </button>
            ))}
            <button type="button" className="fg-assign-btn" onClick={() => { addTask(assignFor.title, assignFor.coins, ''); setAssignFor(null) }}>
              <span className="fg-avatar" style={{ width: 40, height: 40 }}>👨‍👩‍👧</span>
              <span>Все</span>
            </button>
          </div>
          {h.members.length === 0 && <p className="muted">Сначала добавьте членов семьи, чтобы они получали монетки.</p>}
        </Modal>
      )}
    </>
  )
}

function MemberEditor({ member, mascots, onSave, onDelete, onClose }: {
  member: FamilyMember | null
  mascots: { id: string; name: string; image: string }[]
  onSave: (name: string, avatar: string) => void
  onDelete?: () => void
  onClose: () => void
}) {
  const [name, setName] = useState(member?.name ?? '')
  const [avatar, setAvatar] = useState(member?.avatar ?? MEMBER_EMOJIS[0])
  return (
    <Modal title={member ? 'Изменить члена семьи' : 'Новый член семьи'} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); onSave(name, avatar) }}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя" aria-label="Имя" autoFocus />
        <span className="fg-label">Аватарка</span>
        <div className="fg-avatar-grid">
          {MEMBER_EMOJIS.map((e) => (
            <button type="button" key={e} className={'fg-avatar-opt' + (avatar === e ? ' selected' : '')} aria-pressed={avatar === e} aria-label={'Эмодзи ' + e} onClick={() => setAvatar(e)}>{e}</button>
          ))}
        </div>
        <span className="fg-label">Или талисман</span>
        <div className="fg-avatar-grid">
          {mascots.map((m) => {
            const v = 'mascot:' + m.id
            return (
              <button type="button" key={m.id} className={'fg-avatar-opt mascot' + (avatar === v ? ' selected' : '')} aria-pressed={avatar === v} aria-label={'Талисман ' + m.name} onClick={() => setAvatar(v)}>
                <img src={imageUrl(m.image)} alt="" />
              </button>
            )
          })}
        </div>
        <div className="btn-row end">
          {onDelete && <button type="button" className="btn danger-btn" onClick={onDelete}>Убрать</button>}
          <button type="submit" className="btn primary" disabled={!name.trim()}>Сохранить</button>
        </div>
      </form>
    </Modal>
  )
}

function MemberStats({ member, h, monday, onClose }: { member: FamilyMember; h: HabitsData; monday: string; onClose: () => void }) {
  const mine = h.family.filter((t) => t.memberId === member.id)
  const done = mine.filter((t) => t.done).length
  const badges = (h.game.badges[member.id] ?? []).map((id) => BADGES.find((b) => b.id === id)).filter((b) => !!b)
  const bought = h.game.purchases.filter((p) => p.memberId === member.id).length
  return (
    <section className="card fg-stats" data-stats={member.name}>
      <div className="fg-stats-head">
        <Avatar member={member} size={56} crown={weekLeaders(h, monday).ids.includes(member.id)} />
        <div>
          <h2 className="card-title">{member.name}</h2>
          <span className="muted">Баланс: 🪙 {balanceOf(h.game, member.id)}</span>
        </div>
        <button type="button" className="btn ghost small-btn" onClick={onClose}>Показать всех</button>
      </div>
      <div className="fg-stats-grid">
        <div><b>{earnedInWeek(h.game, member.id, monday)}</b><small>заработано за неделю</small></div>
        <div><b>{done} из {mine.length}</b><small>заданий выполнено</small></div>
        <div><b>{bought}</b><small>{plural(bought, 'награда', 'награды', 'наград')} получено</small></div>
      </div>
      <div className="fg-stats-badges">
        {badges.length === 0 && <span className="muted">Значки появятся за выполненные задания.</span>}
        {badges.map((b) => <span key={b!.id} className="fg-badge-chip">{b!.icon} {b!.title}</span>)}
      </div>
    </section>
  )
}

function ChoreRow({ chore, onAssign, onPrice, onRename, onDelete }: { chore: Chore; onAssign: () => void; onPrice: (n: number) => void; onRename: (t: string) => void; onDelete: () => void }) {
  const [edit, setEdit] = useState(false)
  const [title, setTitle] = useState(chore.title)
  return (
    <li className="row fg-chore" data-chore={chore.title}>
      <div className="row-text fg-chore-title">
        {edit ? (
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => { const t = title.trim(); if (t) onRename(t); setEdit(false) }} aria-label="Название дела" autoFocus />
        ) : (
          <span className="row-title" onClick={() => { setTitle(chore.title); setEdit(true) }}>{chore.title}</span>
        )}
      </div>
      <div className="fg-chore-actions">
      <label className="fg-price-input small">
        <span aria-hidden="true">🪙</span>
        <input className="input" type="number" min={0} max={999} inputMode="numeric" value={chore.coins} onChange={(e) => onPrice(clampCoins(e.target.value, chore.coins))} aria-label={`Монетки за «${chore.title}»`} />
      </label>
      <button type="button" className="btn secondary small-btn" onClick={onAssign}>Поручить</button>
      <IconButton icon="trash" label="Удалить из каталога" danger onClick={onDelete} />
      </div>
    </li>
  )
}

function NewPricedItem({ placeholder, onAdd }: { placeholder: string; onAdd: (title: string, coins: number) => void }) {
  const [title, setTitle] = useState('')
  const [coins, setCoins] = useState(1)
  return (
    <form className="fg-form-row" onSubmit={(e) => { e.preventDefault(); const t = title.trim(); if (!t) return; onAdd(t, clampCoins(coins)); setTitle('') }}>
      <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      <label className="fg-price-input small">
        <span aria-hidden="true">🪙</span>
        <input className="input" type="number" min={0} max={999} inputMode="numeric" value={coins} onChange={(e) => setCoins(clampCoins(e.target.value))} aria-label="Цена в монетках" />
      </label>
      <button className="btn primary small-btn" type="submit">Добавить</button>
    </form>
  )
}

type Change = (fn: (h: HabitsData) => HabitsData) => void

function ShopRewards({ h, change, onBought, memberHint }: { h: HabitsData; change: Change; onBought: (t: string) => void; memberHint?: string }) {
  const [buying, setBuying] = useState<Reward | null>(null)
  const [buyer, setBuyer] = useState(memberHint ?? '')
  const [editingId, setEditingId] = useState<string | null>(null)
  const game = h.game
  const buy = (r: Reward, memberId: string) => {
    const m = h.members.find((x) => x.id === memberId)
    if (!m) return
    if (balanceOf(game, m.id) < r.coins) return
    if (!window.confirm(`${m.name} получает награду «${r.title}» за 🪙 ${r.coins}?`)) return
    change((hh) => ({
      ...hh,
      game: {
        ...hh.game,
        moves: [...hh.game.moves, { id: uid(), memberId: m.id, amount: -r.coins, earned: 0, date: todayISO(), kind: 'reward' as const }],
        purchases: [{ id: uid(), memberId: m.id, memberName: m.name, title: r.title, coins: r.coins, date: todayISO() }, ...hh.game.purchases],
      },
    }))
    setBuying(null)
    onBought(`🎉 ${m.name}, награда «${r.title}» твоя!`)
  }
  return (
    <>
      <p className="muted fg-hint">Придумайте награды вместе и меняйте цены. Монетки можно обменять на награду.</p>
      <ul className="list">
        {game.rewards.map((r) => (
          <li key={r.id} className="row fg-chore" data-reward={r.title}>
            <div className="row-text fg-chore-title">
              {editingId === r.id ? (
                <input className="input" defaultValue={r.title} autoFocus aria-label="Название награды" onBlur={(e) => { const t = e.target.value.trim(); if (t) change((hh) => ({ ...hh, game: { ...hh.game, rewards: hh.game.rewards.map((x) => (x.id === r.id ? { ...x, title: t } : x)) } })); setEditingId(null) }} />
              ) : (
                <span className="row-title" onClick={() => setEditingId(r.id)}>{r.title}</span>
              )}
            </div>
            <div className="fg-chore-actions">
            <label className="fg-price-input small">
              <span aria-hidden="true">🪙</span>
              <input className="input" type="number" min={0} max={999} inputMode="numeric" value={r.coins} onChange={(e) => { const v = clampCoins(e.target.value, r.coins); change((hh) => ({ ...hh, game: { ...hh.game, rewards: hh.game.rewards.map((x) => (x.id === r.id ? { ...x, coins: v } : x)) } })) }} aria-label={`Цена «${r.title}»`} />
            </label>
            <button type="button" className="btn secondary small-btn" onClick={() => { setBuying(r); setBuyer(memberHint ?? h.members[0]?.id ?? '') }}>Получить</button>
            <IconButton icon="trash" label="Удалить награду" danger onClick={() => { if (window.confirm(`Удалить награду «${r.title}»?`)) change((hh) => ({ ...hh, game: { ...hh.game, rewards: hh.game.rewards.filter((x) => x.id !== r.id) } })) }} />
            </div>
          </li>
        ))}
      </ul>
      <NewPricedItem placeholder="Своя награда, например: поход за мороженым" onAdd={(title, coins) => change((hh) => ({ ...hh, game: { ...hh.game, rewards: [...hh.game.rewards, { id: uid(), title, coins }] } }))} />
      {game.purchases.length > 0 && (
        <details className="fg-history">
          <summary>История наград ({game.purchases.length})</summary>
          <ul className="list compact">
            {game.purchases.slice(0, 30).map((p) => (
              <li key={p.id} className="row">
                <div className="row-text"><span className="row-title">{p.title}</span><span className="row-sub">{p.memberName} · {formatDayMonth(p.date)}</span></div>
                <CoinTag n={p.coins} />
              </li>
            ))}
          </ul>
        </details>
      )}
      {buying && (
        <Modal title={`Награда: ${buying.title}`} onClose={() => setBuying(null)}>
          <p className="muted">Цена: 🪙 {buying.coins}. Кто получает награду?</p>
          {h.members.length === 0 && <p className="muted">Сначала добавьте членов семьи.</p>}
          <div className="fg-assign-list">
            {h.members.map((m) => {
              const bal = balanceOf(game, m.id)
              const enough = bal >= buying.coins
              return (
                <button key={m.id} type="button" className={'fg-assign-btn' + (buyer === m.id ? ' selected' : '')} disabled={!enough} onClick={() => { setBuyer(m.id); buy(buying, m.id) }}>
                  <Avatar member={m} size={40} />
                  <span>{m.name}</span>
                  <small>{enough ? `🪙 ${bal}` : `🪙 ${bal} · не хватает ${buying.coins - bal}`}</small>
                </button>
              )
            })}
          </div>
        </Modal>
      )}
    </>
  )
}

function GoalCard({ h, change, onReached, defaultMember }: { h: HabitsData; change: Change; onReached: (t: string) => void; defaultMember?: string }) {
  const goal = h.game.goal
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState(200)
  const [who, setWho] = useState(defaultMember ?? '')
  const [amount, setAmount] = useState(5)
  const [editing, setEditing] = useState(false)

  if (!goal || editing) {
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          const t = title.trim() || goal?.title || ''
          if (!t) return
          const tg = Math.max(1, clampCoins(target, 200) || 1)
          change((hh) => ({ ...hh, game: { ...hh.game, goal: goal ? { ...goal, title: t, target: Math.max(tg, 1) } : { id: uid(), title: t, target: tg, saved: 0, contributions: [], done: false } } }))
          setEditing(false)
          setTitle('')
        }}
      >
        <p className="muted fg-hint">Придумайте общую цель, например «Поход в аквапарк», и складывайте монетки вместе.</p>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={goal ? goal.title : 'Название цели'} aria-label="Название цели" />
        <div className="fg-form-row">
          <label className="fg-price-input">
            <span aria-hidden="true">🪙</span>
            <input className="input" type="number" min={1} max={999} inputMode="numeric" value={target} onChange={(e) => setTarget(Math.max(1, clampCoins(e.target.value, 200)))} aria-label="Сколько монеток нужно" />
          </label>
          <button className="btn primary" type="submit">{goal ? 'Сохранить' : 'Создать копилку'}</button>
          {goal && <button className="btn ghost" type="button" onClick={() => setEditing(false)}>Отмена</button>}
        </div>
      </form>
    )
  }

  const pct = Math.min(100, Math.round((goal.saved / goal.target) * 100))
  const contributor = h.members.find((m) => m.id === (who || defaultMember)) ?? h.members[0]
  const bal = contributor ? balanceOf(h.game, contributor.id) : 0

  const contribute = () => {
    if (!contributor) return
    const n = Math.min(clampCoins(amount), bal, Math.max(0, goal.target - goal.saved))
    if (n <= 0) return
    const reached = goal.saved + n >= goal.target
    change((hh) => {
      const g = hh.game.goal
      if (!g) return hh
      const contributions = [...g.contributions, { id: uid(), memberId: contributor.id, memberName: contributor.name, coins: n, date: todayISO() }]
      const badges = { ...hh.game.badges }
      if (reached) {
        for (const c of contributions) badges[c.memberId] = [...new Set([...(badges[c.memberId] ?? []), 'goal'])]
      }
      return {
        ...hh,
        game: {
          ...hh.game,
          badges,
          moves: [...hh.game.moves, { id: uid(), memberId: contributor.id, amount: -n, earned: 0, date: todayISO(), kind: 'goal' as const }],
          goal: { ...g, saved: g.saved + n, contributions, done: reached, doneDate: reached ? todayISO() : undefined },
          goalsDone: reached ? [{ id: g.id, title: g.title, target: g.target, date: todayISO() }, ...hh.game.goalsDone] : hh.game.goalsDone,
        },
      }
    })
    if (reached) onReached(`🎉 Копилка «${goal.title}» собрана! Ура всей семье!`)
  }

  return (
    <div className="stack fg-goal" data-goal={goal.title}>
      <div className="fg-goal-head">
        <b className="fg-goal-title">{goal.done ? '🎉 ' : ''}{goal.title}</b>
        <span className="fg-coins" data-goal-saved={goal.saved}>🪙 {goal.saved} из {goal.target}</span>
      </div>
      <div className="fg-goal-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Прогресс копилки"><i style={{ width: pct + '%' }} /></div>
      {goal.done ? (
        <p className="fg-goal-done">Цель достигнута! Можно загадать новую общую цель.</p>
      ) : h.members.length === 0 ? (
        <p className="muted">Добавьте членов семьи, чтобы складывать монетки.</p>
      ) : (
        <div className="fg-form-row">
          <select className="input" value={contributor?.id ?? ''} onChange={(e) => setWho(e.target.value)} aria-label="Кто кладёт монетки">
            {h.members.map((m) => <option key={m.id} value={m.id}>{m.name} · 🪙 {balanceOf(h.game, m.id)}</option>)}
          </select>
          <label className="fg-price-input small">
            <span aria-hidden="true">🪙</span>
            <input className="input" type="number" min={1} max={999} inputMode="numeric" value={amount} onChange={(e) => setAmount(Math.max(1, clampCoins(e.target.value)))} aria-label="Сколько положить" />
          </label>
          <button type="button" className="btn primary small-btn" onClick={contribute} disabled={!contributor || bal <= 0}>Положить</button>
        </div>
      )}
      {contributor && !goal.done && bal <= 0 && <p className="muted fg-hint">У {contributor.name} пока нет монеток: они появятся за выполненные дела.</p>}
      {goal.contributions.length > 0 && (
        <div className="chips">
          {h.members.map((m) => {
            const sum = goal.contributions.filter((c) => c.memberId === m.id).reduce((s, c) => s + c.coins, 0)
            return sum > 0 ? <span key={m.id} className="chip static tiny">{m.name}: 🪙 {sum}</span> : null
          })}
        </div>
      )}
      <div className="btn-row">
        <button type="button" className="btn ghost small-btn" onClick={() => { setTitle(goal.title); setTarget(goal.target); setEditing(true) }}>Изменить цель</button>
        <button type="button" className="btn ghost small-btn" onClick={() => {
          if (!window.confirm(goal.saved > 0 && !goal.done ? 'Закрыть копилку? Вложенные монетки вернутся участникам.' : 'Закрыть копилку?')) return
          change((hh) => {
            const g = hh.game.goal
            let moves = hh.game.moves
            if (g && !g.done) {
              // Возвращаем вложенные монетки, ничего не теряется.
              const back = new Map<string, number>()
              for (const c of g.contributions) back.set(c.memberId, (back.get(c.memberId) ?? 0) + c.coins)
              moves = [...moves, ...[...back].map(([memberId, coins]) => ({ id: uid(), memberId, amount: coins, earned: 0, date: todayISO(), kind: 'goal' as const }))]
            }
            return { ...hh, game: { ...hh.game, goal: null, moves } }
          })
        }}>{goal.done ? 'Новая цель' : 'Закрыть копилку'}</button>
      </div>
      {h.game.goalsDone.length > 0 && <p className="muted fg-hint">Собрано копилок: {h.game.goalsDone.length} · {h.game.goalsDone.map((g) => g.title).join(', ')}</p>}
    </div>
  )
}

function WeekResults({ h, monday, leaders }: { h: HabitsData; monday: string; leaders: { ids: string[]; earned: number } }) {
  const rows = h.members.map((m) => ({ m, earned: earnedInWeek(h.game, m.id, monday) })).sort((a, b) => b.earned - a.earned)
  const max = Math.max(1, ...rows.map((r) => r.earned))
  const names = leaders.ids.map((id) => h.members.find((m) => m.id === id)?.name).filter(Boolean)
  return (
    <section className="card fg-week" data-week-leaders={names.join(', ')}>
      <h2 className="card-title">👑 Итоги недели</h2>
      <p className="muted fg-hint">{formatDayMonth(monday)} — {formatDayMonth(addDays(monday, 6))}. Считаются заработанные монетки, в понедельник неделя начинается заново.</p>
      {rows.length === 0 && <p className="muted">Добавьте членов семьи, и здесь появятся итоги.</p>}
      {names.length > 0 && <p className="fg-week-leader">👑 {names.length > 1 ? 'Лидеры недели' : 'Лидер недели'}: <b>{names.join(', ')}</b></p>}
      <ul className="fg-week-list">
        {rows.map(({ m, earned }) => (
          <li key={m.id}>
            <Avatar member={m} size={34} crown={leaders.ids.includes(m.id)} />
            <span className="fg-week-name">{m.name}</span>
            <span className="fg-week-bar"><i style={{ width: (earned / max) * 100 + '%' }} /></span>
            <span className="fg-week-val">🪙 {earned}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}


