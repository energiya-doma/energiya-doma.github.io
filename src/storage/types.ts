// Модель данных приложения. Всё хранится на устройстве пользователя.

export interface CleanTask {
  id: string
  title: string
  done: boolean
  note?: string
  /** Дата выполнения в формате ГГГГ-ММ-ДД (необязательно). */
  date?: string
}

export interface CleanList {
  id: string
  title: string
  tasks: CleanTask[]
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6 // 0 — понедельник

export interface CleaningData {
  rooms: CleanList[]
  daily: CleanTask[]
  weekly: Record<string, CleanTask[]>
  general: CleanTask[]
  seasonal: CleanTask[]
  /** День, когда последний раз сбрасывались отметки ежедневных дел. */
  dailyResetOn: string
  /** Понедельник недели, когда последний раз сбрасывались отметки недельного плана. */
  weeklyResetOn: string
}

export type PlannerKind = 'task' | 'event'

export interface PlannerItem {
  id: string
  title: string
  date: string
  time?: string
  kind: PlannerKind
  category: string
  note?: string
  done: boolean
}

export interface PlannerData {
  items: PlannerItem[]
  categories: string[]
}

export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export interface Dish {
  id: string
  name: string
  ingredients: string[]
  note?: string
  portions?: number
}

export interface Recipe {
  id: string
  name: string
  ingredients: string[]
  note?: string
  favorite: boolean
}

export interface MenuData {
  /** Ключ — индекс дня недели (0 — понедельник). */
  week: Record<string, Record<MealKey, Dish[]>>
  recipes: Recipe[]
}

export interface ShopItem {
  id: string
  name: string
  category: string
  qty?: string
  price?: number
  bought: boolean
  fromMenu?: boolean
}

export type StockPlace = 'fridge' | 'freezer' | 'chem' | 'other'

export interface StockItem {
  id: string
  name: string
  place: StockPlace
  qty?: string
  expires?: string
  low: boolean
}

export interface ShoppingData {
  items: ShopItem[]
  categories: string[]
  stock: StockItem[]
}

export interface Habit {
  id: string
  title: string
  /** Даты выполнения ГГГГ-ММ-ДД. */
  doneDates: string[]
}

export interface FamilyTask {
  id: string
  title: string
  assignee: string
  done: boolean
}

export interface HabitsData {
  habits: Habit[]
  family: FamilyTask[]
  members: string[]
}

export interface MoneyEntry {
  id: string
  type: 'income' | 'expense'
  amount: number
  category: string
  date: string
  note?: string
}

export interface FinanceData {
  entries: MoneyEntry[]
  expenseCategories: string[]
  incomeCategories: string[]
}

export interface InspirationData {
  favorites: string[]
  custom: { id: string; text: string }[]
}

export interface EncyclopediaData {
  favorites: string[]
}

/** Пользовательская копия печатного шаблона. */
export interface PrintCopy {
  title: string
  subtitle: string
  /** Строки таблицы: массив ячеек. */
  rows: string[][]
  /** Подписи колонок. */
  columns: string[]
  accent: string
}

export interface PrintData {
  copies: Record<string, PrintCopy>
}

export interface AppData {
  version: number
  cleaning: CleaningData
  planner: PlannerData
  menu: MenuData
  shopping: ShoppingData
  habits: HabitsData
  finance: FinanceData
  inspiration: InspirationData
  encyclopedia: EncyclopediaData
  print: PrintData
}

export interface Settings {
  /** Имя для приветствия (необязательно). */
  name: string
}
