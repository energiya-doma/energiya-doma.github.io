import type {
  AppData, CleanList, CleanTask, Dish, MealKey, MenuData, Recipe,
} from '../storage/types'
import { todayISO, uid } from '../utils/dates'
import { createDefaultGame, normalizeHabits } from '../utils/familyGame'

export const DATA_VERSION = 3

const t = (title: string): CleanTask => ({ id: uid(), title, done: false })

export const ROOM_TEMPLATES: { id: string; title: string; tasks: string[] }[] = [
  { id: 'kitchen', title: 'Кухня', tasks: ['Помыть посуду', 'Протереть столешницу и плиту', 'Протереть обеденный стол', 'Вынести мусор', 'Подмести и помыть пол'] },
  { id: 'bathroom', title: 'Ванная', tasks: ['Почистить раковину и смеситель', 'Протереть зеркало', 'Помыть ванну или душевую кабину', 'Поменять полотенца', 'Помыть пол'] },
  { id: 'bedroom', title: 'Спальня', tasks: ['Заправить кровать', 'Проветрить комнату', 'Протереть пыль с поверхностей', 'Разложить вещи по местам', 'Пропылесосить пол'] },
  { id: 'living', title: 'Гостиная', tasks: ['Протереть пыль', 'Разложить вещи по местам', 'Протереть стол и полки', 'Пропылесосить ковёр и пол', 'Полить растения'] },
  { id: 'hallway', title: 'Прихожая', tasks: ['Расставить обувь', 'Повесить верхнюю одежду', 'Протереть зеркало и полку', 'Подмести пол'] },
  { id: 'kids', title: 'Детская', tasks: ['Собрать игрушки', 'Разложить книги и канцелярию', 'Протереть пыль', 'Проветрить комнату', 'Пропылесосить пол'] },
]

export const DAILY_TEMPLATE = ['Заправить кровать', 'Помыть посуду', 'Протереть рабочие поверхности на кухне', 'Разложить вещи по местам', 'Вынести мусор', 'Проветрить комнаты']

export const WEEKLY_TEMPLATE: Record<string, string[]> = {
  '0': ['Протереть пыль во всех комнатах', 'Полить цветы'],
  '1': ['Постирать бельё', 'Помыть зеркала и стёкла'],
  '2': ['Убрать в ванной', 'Сменить полотенца'],
  '3': ['Разобрать холодильник', 'Протереть кухонные шкафы'],
  '4': ['Пропылесосить и помыть полы', 'Сменить постельное бельё'],
  '5': ['Генеральная уборка одной комнаты', 'Разобрать одну полку или ящик'],
  '6': ['Составить меню и список покупок на неделю', 'Спланировать дела на неделю'],
}

export const GENERAL_TEMPLATE = ['Помыть окна', 'Протереть двери и плинтусы', 'Помыть люстры и светильники', 'Разобрать шкафы и убрать лишнее', 'Почистить бытовую технику', 'Постирать шторы', 'Помыть полы во всех комнатах']

export const SEASONAL_TEMPLATE = ['Перебрать одежду по сезону', 'Помыть окна и балконы', 'Проверить и почистить вытяжку', 'Разобрать кладовку', 'Проверить аптечку и сроки годности', 'Постирать пледы и покрывала']

export function makeRooms(): CleanList[] {
  return ROOM_TEMPLATES.map((r) => ({ id: r.id, title: r.title, tasks: r.tasks.map(t) }))
}

export function makeDaily(): CleanTask[] {
  return DAILY_TEMPLATE.map(t)
}

export function makeWeekly(): Record<string, CleanTask[]> {
  const out: Record<string, CleanTask[]> = {}
  for (const k of Object.keys(WEEKLY_TEMPLATE)) out[k] = WEEKLY_TEMPLATE[k].map(t)
  return out
}

export function makeGeneral(): CleanTask[] {
  return GENERAL_TEMPLATE.map(t)
}

export function makeSeasonal(): CleanTask[] {
  return SEASONAL_TEMPLATE.map(t)
}

export const MEALS: { key: MealKey; title: string }[] = [
  { key: 'breakfast', title: 'Завтрак' },
  { key: 'lunch', title: 'Обед' },
  { key: 'dinner', title: 'Ужин' },
  { key: 'snack', title: 'Перекус' },
]

type SampleDish = [string, string[]]

const SAMPLE_MENU: SampleDish[][] = [
  [['Овсяная каша с яблоком', ['Овсяные хлопья', 'Молоко', 'Яблоко']], ['Куриный суп с лапшой', ['Куриное филе', 'Лапша', 'Картофель', 'Морковь', 'Лук']], ['Запечённая рыба с рисом', ['Рыбное филе', 'Рис', 'Лимон']], ['Йогурт и орехи', ['Йогурт', 'Грецкие орехи']]],
  [['Сырники со сметаной', ['Творог', 'Яйца', 'Мука', 'Сметана']], ['Борщ', ['Свёкла', 'Капуста', 'Картофель', 'Морковь', 'Говядина']], ['Овощное рагу', ['Кабачок', 'Баклажан', 'Помидоры', 'Перец болгарский']], ['Фрукты', ['Бананы', 'Мандарины']]],
  [['Омлет с овощами', ['Яйца', 'Молоко', 'Помидоры', 'Зелень']], ['Гречка с котлетами', ['Гречка', 'Фарш', 'Лук']], ['Паста с томатным соусом', ['Макароны', 'Томатная паста', 'Сыр']], ['Бутерброд с сыром', ['Хлеб', 'Сыр']]],
  [['Творожная запеканка', ['Творог', 'Яйца', 'Манная крупа', 'Сметана']], ['Гороховый суп', ['Горох', 'Картофель', 'Морковь', 'Лук']], ['Курица с картофелем', ['Куриные бёдра', 'Картофель', 'Чеснок']], ['Кефир и печенье', ['Кефир', 'Печенье']]],
  [['Блины с вареньем', ['Мука', 'Молоко', 'Яйца', 'Варенье']], ['Плов', ['Рис', 'Свинина', 'Морковь', 'Лук']], ['Салат с тунцом', ['Тунец консервированный', 'Яйца', 'Огурцы', 'Листья салата']], ['Яблоко', ['Яблоки']]],
  [['Гренки с сыром', ['Хлеб', 'Яйца', 'Молоко', 'Сыр']], ['Щи из свежей капусты', ['Капуста', 'Картофель', 'Морковь', 'Курица']], ['Пицца домашняя', ['Мука', 'Дрожжи', 'Сыр', 'Колбаса', 'Помидоры']], ['Морс', ['Замороженные ягоды']]],
  [['Каша рисовая на молоке', ['Рис', 'Молоко', 'Сливочное масло']], ['Запеканка картофельная с мясом', ['Картофель', 'Фарш', 'Сыр', 'Сметана']], ['Овощи на пару и рыба', ['Брокколи', 'Морковь', 'Рыбное филе']], ['Творог с ягодами', ['Творог', 'Замороженные ягоды']]],
]

const dish = ([name, ingredients]: SampleDish): Dish => ({ id: uid(), name, ingredients: ingredients.slice(), portions: 2 })

export function makeSampleMenu(): MenuData['week'] {
  const week: MenuData['week'] = {}
  SAMPLE_MENU.forEach((day, i) => {
    week[String(i)] = {
      breakfast: [dish(day[0])],
      lunch: [dish(day[1])],
      dinner: [dish(day[2])],
      snack: [dish(day[3])],
    }
  })
  return week
}

export function makeSampleRecipes(): Recipe[] {
  return [
    { id: uid(), name: 'Сырники', ingredients: ['Творог 500 г', 'Яйцо 1 шт.', 'Мука 3 ст. л.', 'Сахар 2 ст. л.'], note: 'Обжарить на среднем огне до золотистой корочки. Подавать со сметаной.', favorite: true },
    { id: uid(), name: 'Овощное рагу', ingredients: ['Кабачок 1 шт.', 'Баклажан 1 шт.', 'Помидоры 2 шт.', 'Перец болгарский 1 шт.', 'Лук 1 шт.'], note: 'Тушить под крышкой 25–30 минут.', favorite: false },
  ]
}

export const SHOP_CATEGORIES = ['Овощи и фрукты', 'Молочные продукты', 'Мясо и рыба', 'Бакалея', 'Хлеб и выпечка', 'Сладости', 'Напитки', 'Бытовая химия', 'Для дома', 'Другое']

export const PLANNER_CATEGORIES = ['Дом', 'Семья', 'Работа', 'Покупки', 'Личное', 'Другое']

export const EXPENSE_CATEGORIES = ['Продукты', 'Коммунальные платежи', 'Транспорт', 'Семья', 'Здоровье', 'Дом', 'Другое']
export const INCOME_CATEGORIES = ['Зарплата', 'Подработка', 'Пособия', 'Другое']

export function createDefaultData(): AppData {
  const today = todayISO()
  return {
    version: DATA_VERSION,
    cleaning: {
      rooms: makeRooms(),
      daily: makeDaily(),
      weekly: makeWeekly(),
      general: makeGeneral(),
      seasonal: makeSeasonal(),
      dailyResetOn: today,
      weeklyResetOn: today,
    },
    planner: { items: [], categories: PLANNER_CATEGORIES.slice() },
    menu: { week: makeSampleMenu(), recipes: makeSampleRecipes() },
    shopping: {
      categories: SHOP_CATEGORIES.slice(),
      items: [
        { id: uid(), name: 'Молоко', category: 'Молочные продукты', qty: '2 л', bought: false },
        { id: uid(), name: 'Хлеб', category: 'Хлеб и выпечка', qty: '1 шт.', bought: false },
        { id: uid(), name: 'Яблоки', category: 'Овощи и фрукты', qty: '1 кг', bought: false },
        { id: uid(), name: 'Средство для посуды', category: 'Бытовая химия', qty: '1 шт.', bought: false },
      ],
      stock: [
        { id: uid(), name: 'Яйца', place: 'fridge', qty: '10 шт.', low: false },
        { id: uid(), name: 'Сливочное масло', place: 'fridge', qty: '1 пачка', low: true },
        { id: uid(), name: 'Пельмени', place: 'freezer', qty: '1 пачка', low: false },
        { id: uid(), name: 'Стиральный порошок', place: 'chem', qty: '1 упаковка', low: false },
      ],
    },
    habits: {
      habits: [
        { id: uid(), title: 'Выпить стакан воды утром', doneDates: [] },
        { id: uid(), title: 'Прогулка на свежем воздухе', doneDates: [] },
        { id: uid(), title: '10 минут на порядок дома', doneDates: [] },
      ],
      family: [],
      members: [],
      game: createDefaultGame(),
    },
    finance: { entries: [], expenseCategories: EXPENSE_CATEGORIES.slice(), incomeCategories: INCOME_CATEGORIES.slice() },
    inspiration: { favorites: [], custom: [] },
    encyclopedia: { favorites: [] },
    print: { copies: {} },
  }
}


/**
 * Категории покупок: у сохранённых ранее списков один раз добавляем «Сладости»
 * (после «Хлеб и выпечка»), не трогая товары и порядок остальных категорий.
 */
function normalizeShopping(base: AppData['shopping'], saved: Partial<AppData['shopping']> | undefined, savedVersion: unknown): AppData['shopping'] {
  const merged = { ...base, ...(saved ?? {}) }
  let categories = Array.isArray(merged.categories) ? merged.categories.filter((c) => typeof c === 'string') : base.categories.slice()
  const items = Array.isArray(merged.items) ? merged.items : []
  const alreadyMigrated = typeof savedVersion === 'number' && savedVersion >= 2
  if (saved && !alreadyMigrated && !categories.includes('Сладости')) {
    categories = categories.slice()
    const after = categories.indexOf('Хлеб и выпечка')
    const before = categories.indexOf('Напитки')
    const other = categories.indexOf('Другое')
    const at = after >= 0 ? after + 1 : before >= 0 ? before : other >= 0 ? other : categories.length
    categories.splice(at, 0, 'Сладости')
  }
  // Категории товаров, которых нет в списке (например, после переименования), показываем отдельно.
  for (const it of items) {
    if (it && typeof it.category === 'string' && it.category && !categories.includes(it.category) && it.category !== 'Другое') {
      categories = categories.slice()
      const other = categories.indexOf('Другое')
      categories.splice(other >= 0 ? other : categories.length, 0, it.category)
    }
  }
  return { ...merged, categories, items, stock: Array.isArray(merged.stock) ? merged.stock : base.stock }
}

/** Дополняет сохранённые данные недостающими полями (на случай обновления версии). */
export function normalizeData(saved: Partial<AppData> | undefined): AppData {
  const base = createDefaultData()
  if (!saved || typeof saved !== 'object') return base
  return {
    ...base,
    ...saved,
    version: DATA_VERSION,
    cleaning: { ...base.cleaning, ...(saved.cleaning ?? {}) },
    planner: { ...base.planner, ...(saved.planner ?? {}) },
    menu: { ...base.menu, ...(saved.menu ?? {}) },
    shopping: normalizeShopping(base.shopping, saved.shopping, saved.version),
    habits: normalizeHabits(base.habits, saved.habits),
    finance: { ...base.finance, ...(saved.finance ?? {}) },
    inspiration: { ...base.inspiration, ...(saved.inspiration ?? {}) },
    encyclopedia: { ...base.encyclopedia, ...(saved.encyclopedia ?? {}) },
    print: { ...base.print, ...(saved.print ?? {}) },
  }
}
