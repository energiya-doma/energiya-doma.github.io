// Семейная игра с монетками: каталог дел, награды, копилка, корона недели и значки.
import type {
  AppData, Chore, CoinMove, FamilyGame, FamilyMember, FamilyTask, HabitsData, Reward,
} from '../storage/types'
import { addDays, mondayOf, todayISO, uid } from './dates'

export const MEMBER_EMOJIS = ['👩', '👨', '👧', '👦', '👵', '👴', '🧒', '👶', '🧑', '👱‍♀️', '🧔', '👩‍🦰']

export const DEFAULT_CHORES: [string, number][] = [
  ['Заправить постель', 1],
  ['Полить цветы', 1],
  ['Убрать игрушки/вещи', 1],
  ['Вынести мусор', 2],
  ['Накрыть на стол', 2],
  ['Помыть посуду', 3],
  ['Убрать за питомцем', 3],
  ['Помочь с готовкой', 3],
  ['Сходить за покупками', 4],
  ['Пропылесосить', 4],
  ['Убраться в комнате', 5],
]

export const DEFAULT_REWARDS: [string, number][] = [
  ['Выбрать фильм на вечер', 10],
  ['Десерт на выбор', 15],
  ['День без мытья посуды', 20],
  ['Лечь спать на 30 минут позже', 20],
  ['Пицца-вечер', 30],
  ['Поход в кино/парк', 50],
]

export interface BadgeDef {
  id: string
  icon: string
  title: string
  hint: string
}

export const BADGES: BadgeDef[] = [
  { id: 'first', icon: '🌱', title: 'Первое задание', hint: 'Выполнить первое задание' },
  { id: 'clean', icon: '✨', title: 'Чистюля недели', hint: '10 заданий за неделю' },
  { id: 'streak', icon: '🔥', title: '7 дней подряд', hint: 'Задания 7 дней подряд' },
  { id: 'generous', icon: '💛', title: 'Щедрое сердце', hint: 'Положить монетки в общую копилку' },
  { id: 'goal', icon: '🏆', title: 'Копилка собрана', hint: 'Помочь собрать общую копилку' },
]

export function makeDefaultChores(): Chore[] {
  return DEFAULT_CHORES.map(([title, coins]) => ({ id: uid(), title, coins }))
}

export function makeDefaultRewards(): Reward[] {
  return DEFAULT_REWARDS.map(([title, coins]) => ({ id: uid(), title, coins }))
}

export function createDefaultGame(): FamilyGame {
  return { chores: makeDefaultChores(), rewards: makeDefaultRewards(), purchases: [], goal: null, goalsDone: [], moves: [], badges: {} }
}

export function clampCoins(n: unknown, fallback = 1): number {
  const v = Math.round(Number(n))
  if (!Number.isFinite(v)) return fallback
  return Math.max(0, Math.min(999, v))
}

type Loose = Record<string, unknown>

function pointsOf(o: Loose): number | undefined {
  for (const k of ['points', 'score', 'balls']) {
    const v = o[k]
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) return Math.round(v)
  }
  return undefined
}

/**
 * Переход на версию 3: члены семьи из списка имён становятся карточками с аватаркой,
 * старые баллы (если они были) превращаются в монетки, добавляется семейная игра.
 * Все существующие задания и записи сохраняются.
 */
export function normalizeHabits(base: HabitsData, saved: unknown): HabitsData {
  if (!saved || typeof saved !== 'object') return base
  const s = saved as Loose
  const habits = Array.isArray(s.habits) ? (s.habits as HabitsData['habits']) : base.habits
  const rawMembers = Array.isArray(s.members) ? (s.members as unknown[]) : []
  const members: FamilyMember[] = []
  const legacyPoints = new Map<string, number>()
  rawMembers.forEach((m, i) => {
    if (typeof m === 'string') {
      const name = m.trim()
      if (name && !members.some((x) => x.name === name)) members.push({ id: uid(), name, avatar: MEMBER_EMOJIS[i % MEMBER_EMOJIS.length] })
    } else if (m && typeof m === 'object') {
      const o = m as Loose
      const name = typeof o.name === 'string' ? o.name : ''
      if (!name) return
      const id = typeof o.id === 'string' && o.id ? o.id : uid()
      members.push({ id, name, avatar: typeof o.avatar === 'string' && o.avatar ? o.avatar : MEMBER_EMOJIS[i % MEMBER_EMOJIS.length] })
      const p = pointsOf(o)
      if (p) legacyPoints.set(id, p)
    }
  })
  const byName = (name: string) => members.find((m) => m.name === name)
  const ensureMember = (name: string) => {
    let m = byName(name)
    if (!m) {
      m = { id: uid(), name, avatar: MEMBER_EMOJIS[members.length % MEMBER_EMOJIS.length] }
      members.push(m)
    }
    return m
  }

  const moves: CoinMove[] = []
  const rawFamily = Array.isArray(s.family) ? (s.family as unknown[]) : []
  const family: FamilyTask[] = rawFamily
    .filter((t) => t && typeof t === 'object')
    .map((t) => {
      const o = { ...(t as Loose) } as Loose & FamilyTask
      const task: FamilyTask = { ...o, id: typeof o.id === 'string' ? o.id : uid(), title: String(o.title ?? ''), assignee: typeof o.assignee === 'string' ? o.assignee : 'Все', done: !!o.done }
      if (!task.memberId && task.assignee && task.assignee !== 'Все') {
        const m = byName(task.assignee)
        if (m) task.memberId = m.id
      }
      if (task.memberId && !members.some((m) => m.id === task.memberId)) {
        if (task.assignee && task.assignee !== 'Все') task.memberId = ensureMember(task.assignee).id
        else delete task.memberId
      }
      const legacy = pointsOf(o)
      if (typeof task.coins !== 'number') task.coins = legacy ?? 1
      // Уже выполненное задание со старыми баллами: баллы становятся монетками.
      if (task.done && legacy && task.memberId && task.awarded === undefined) {
        task.awarded = legacy
        task.awardedTo = task.memberId
        moves.push({ id: uid(), memberId: task.memberId, amount: legacy, earned: legacy, date: task.doneDate ?? todayISO(), kind: 'migrate', taskId: task.id })
      }
      delete (task as unknown as Loose).points
      delete (task as unknown as Loose).score
      delete (task as unknown as Loose).balls
      return task
    })

  // Задания, назначенные человеку, которого не было в списке членов семьи.
  for (const t of family) {
    if (!t.memberId && t.assignee && t.assignee !== 'Все') t.memberId = ensureMember(t.assignee).id
  }

  const g = s.game && typeof s.game === 'object' ? (s.game as Partial<FamilyGame>) : undefined
  const game: FamilyGame = g
    ? {
        chores: Array.isArray(g.chores) ? g.chores : makeDefaultChores(),
        rewards: Array.isArray(g.rewards) ? g.rewards : makeDefaultRewards(),
        purchases: Array.isArray(g.purchases) ? g.purchases : [],
        goal: g.goal && typeof g.goal === 'object' ? g.goal : null,
        goalsDone: Array.isArray(g.goalsDone) ? g.goalsDone : [],
        moves: Array.isArray(g.moves) ? g.moves : [],
        badges: g.badges && typeof g.badges === 'object' ? g.badges : {},
      }
    : createDefaultGame()

  // Старые баллы у членов семьи.
  for (const [memberId, p] of legacyPoints) {
    const already = game.moves.some((m) => m.memberId === memberId && m.kind === 'migrate' && !m.taskId)
    if (!already) game.moves = [...game.moves, { id: uid(), memberId, amount: p, earned: p, date: todayISO(), kind: 'migrate' }]
  }
  if (moves.length) game.moves = [...game.moves, ...moves]

  return { ...base, ...(s as Partial<HabitsData>), habits, family, members, game }
}

export function balanceOf(game: FamilyGame, memberId: string): number {
  return game.moves.reduce((sum, m) => (m.memberId === memberId ? sum + m.amount : sum), 0)
}

export function earnedInWeek(game: FamilyGame, memberId: string, monday: string): number {
  const sunday = addDays(monday, 6)
  return game.moves.reduce((sum, m) => (m.memberId === memberId && m.date >= monday && m.date <= sunday ? sum + m.earned : sum), 0)
}

/** Лидеры недели по заработанным монеткам (может быть несколько при равенстве). */
export function weekLeaders(data: HabitsData, monday = mondayOf(todayISO())): { ids: string[]; earned: number } {
  let best = 0
  let ids: string[] = []
  for (const m of data.members) {
    const e = earnedInWeek(data.game, m.id, monday)
    if (e > best) {
      best = e
      ids = [m.id]
    } else if (e === best && e > 0) ids.push(m.id)
  }
  return { ids, earned: best }
}

function tasksDoneBy(h: HabitsData, memberId: string): FamilyTask[] {
  return h.family.filter((t) => t.done && (t.awardedTo ?? t.memberId) === memberId)
}

export function hasStreak(dates: string[], len = 7): boolean {
  const set = new Set(dates)
  for (const d of set) {
    let ok = true
    for (let i = 1; i < len; i++) {
      if (!set.has(addDays(d, i))) {
        ok = false
        break
      }
    }
    if (ok) return true
  }
  return false
}

/** Добавляет новые значки. Возвращает список только что полученных. */
export function refreshBadges(h: HabitsData): { habits: HabitsData; fresh: { memberId: string; badge: string }[] } {
  const badges: Record<string, string[]> = { ...h.game.badges }
  const fresh: { memberId: string; badge: string }[] = []
  const monday = mondayOf(todayISO())
  const sunday = addDays(monday, 6)
  for (const m of h.members) {
    const have = new Set(badges[m.id] ?? [])
    const done = tasksDoneBy(h, m.id)
    const give = (id: string, cond: boolean) => {
      if (cond && !have.has(id)) {
        have.add(id)
        fresh.push({ memberId: m.id, badge: id })
      }
    }
    give('first', done.length > 0)
    give('clean', done.filter((t) => t.doneDate && t.doneDate >= monday && t.doneDate <= sunday).length >= 10)
    give('streak', hasStreak(done.map((t) => t.doneDate).filter((d): d is string => !!d)))
    give('generous', h.game.moves.some((x) => x.memberId === m.id && x.kind === 'goal'))
    badges[m.id] = [...have]
  }
  return { habits: { ...h, game: { ...h.game, badges } }, fresh }
}

export function withHabits(d: AppData, h: HabitsData): AppData {
  return { ...d, habits: h }
}

export function coinWord(n: number): string {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return 'монеток'
  if (b === 1) return 'монетка'
  if (b > 1 && b < 5) return 'монетки'
  return 'монеток'
}
