import type { IconName } from '../components/Icons'

export interface SectionInfo {
  id: string
  path: string
  title: string
  description: string
  icon: IconName
  bg: string
  color: string
  wide?: boolean
}

export const SECTIONS: SectionInfo[] = [
  { id: 'cleaning', path: '/cleaning', title: 'Уборка и порядок', description: 'Планы и чек-листы по дому', icon: 'sparkles', bg: '#e3e8dc', color: '#5f6f55' },
  { id: 'planner', path: '/planner', title: 'Планер и календарь', description: 'Дела, события и напоминания', icon: 'calendar', bg: '#f1ddd2', color: '#9a5f47' },
  { id: 'menu', path: '/menu', title: 'Меню и кухня', description: 'Меню на неделю и рецепты', icon: 'bowl', bg: '#efe4d2', color: '#7a6247' },
  { id: 'shopping', path: '/shopping', title: 'Покупки и запасы', description: 'Списки покупок и запасы дома', icon: 'cart', bg: '#e3e8dc', color: '#5f6f55' },
  { id: 'print', path: '/print', title: 'Печатные материалы', description: 'Шаблоны для печати на А4', icon: 'printer', bg: '#f1ddd2', color: '#9a5f47' },
  { id: 'inspiration', path: '/inspiration', title: 'Вдохновение и мотивация', description: 'Фразы и идеи для хорошего дня', icon: 'sun', bg: '#efe4d2', color: '#7a6247' },
  { id: 'encyclopedia', path: '/encyclopedia', title: 'Домашняя энциклопедия', description: 'Полезные советы по быту', icon: 'book', bg: '#f1ddd2', color: '#9a5f47' },
  { id: 'finance', path: '/finance', title: 'Семейные финансы', description: 'Бюджет, доходы и расходы', icon: 'wallet', bg: '#efe4d2', color: '#7a6247' },
  { id: 'habits', path: '/habits', title: 'Привычки и семейные задания', description: 'Привычки и задания для всех', icon: 'checkCircle', bg: '#B8795E', color: '#9a5f47', wide: true },
]
