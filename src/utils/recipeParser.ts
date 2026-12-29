// Разбор рецепта, вставленного текстом. Всё происходит на устройстве, без сервера.

export interface ParsedRecipe {
  title: string
  ingredients: string[]
  steps: string[]
}

const ING_HEAD = /^(ингредиенты|ингредиент|состав|продукты|нам понадобится|вам понадобится|понадобится|что нужно|для теста|для начинки|для соуса|для крема)(?![а-яё])/i
const STEP_HEAD = /^(приготовление|способ приготовления|пошаговый рецепт|пошаговое приготовление|как приготовить|как готовить|инструкция|процесс приготовления|описание приготовления|этапы приготовления|шаги)(?![а-яё])/i
const META = /^(время|порци|калор|ккал|кухня|автор|сложность|рейтинг|категория|количество порций|активное время|общее время|подготовка|оценка|комментар|отзыв|поделиться|распечатать|сохранить|пищевая ценность|белки|жиры|углеводы)/i
const UNITS = '(?:кг|мг|гр|г|мл|л|ст\\.?\\s*л\\.?|стол\\.?\\s*лож\\w*|ч\\.?\\s*л\\.?|чайн\\w*\\s*лож\\w*|шт\\.?|штук\\w*|стакан\\w*|зубчик\\w*|зубч\\.?|пучок|пучка|щепот\\w*|дольк\\w*|банк\\w*|пачк\\w*|упаковк\\w*|ломтик\\w*|горст\\w*|веточ\\w*|листик\\w*|головк\\w*|кочан\\w*|порц\\w*|чашк\\w*|ложк\\w*)'
const QTY_UNIT = new RegExp('(^|[\\s(—–-])(\\d+(?:[.,/]\\d+)?|½|¼|¾|пол|половин\\w*)\\s*' + UNITS + '(?=$|[\\s.,;)])', 'i')
const LEAD_QTY = /^\s*(\d+(?:[.,/]\d+)?|½|¼|¾)\s+[а-яё]/i
const PO_VKUSU = /по вкусу/i
const BULLET = /^\s*(?:[-*•–—▪●○]|\d+\s*[.)])\s*/
const NUMBERED = /^\s*(?:шаг\s*\d+\s*[.):]?|\d+\s*[.)])\s+/i

const stripBullet = (s: string) => s.replace(BULLET, '').trim()
const isHeadingOnly = (s: string) => /[:：]\s*$/.test(s) && s.length < 60

function looksLikeIngredient(s: string): boolean {
  if (s.length > 90) return false
  return QTY_UNIT.test(s) || PO_VKUSU.test(s)
}

export function parseRecipeText(text: string): ParsedRecipe {
  const rawLines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/\u00a0/g, ' ').trim())

  // Иногда весь рецепт вставлен одним абзацем: делим по маркерам.
  let lines = rawLines
  if (rawLines.filter(Boolean).length <= 2) {
    lines = text
      .replace(/\s+(?=(Ингредиенты|Состав|Приготовление|Способ приготовления)\b)/gi, '\n')
      .split('\n')
      .map((l) => l.trim())
  }

  let title = ''
  const ingredients: string[] = []
  const steps: string[] = []
  let mode: 'start' | 'ing' | 'steps' = 'start'
  const pending: { text: string; before: boolean }[] = []
  let seenSection = false

  for (const line of lines) {
    if (!line) continue
    let plain = stripBullet(line)
    if (NUMBERED.test(line)) plain = line.replace(NUMBERED, '').trim()

    if (ING_HEAD.test(plain) && (plain.length < 70 || /:/.test(plain))) {
      mode = 'ing'
      seenSection = true
      // «Ингредиенты: мука 200 г, сахар 100 г» — в той же строке
      const after = plain.replace(ING_HEAD, '').replace(/^[^:：]*[:：]\s*/, '').trim()
      if (after && after !== plain && !/^на \d/i.test(after)) {
        after.split(/;|,(?![^(]*\))/).map((x) => x.trim()).filter(Boolean).forEach((x) => ingredients.push(x))
      }
      continue
    }
    if (STEP_HEAD.test(plain) && (plain.length < 70 || /:/.test(plain))) {
      mode = 'steps'
      seenSection = true
      const after = plain.replace(STEP_HEAD, '').replace(/^\s*[:：]\s*/, '').trim()
      if (after && after !== plain) steps.push(after)
      continue
    }

    if (!title && mode === 'start') {
      if (META.test(plain)) continue
      title = plain.replace(/^рецепт[:：]?\s*/i, '')
      continue
    }
    if (META.test(plain) && plain.length < 60) continue

    if (mode === 'ing') {
      if (isHeadingOnly(plain) && !looksLikeIngredient(plain)) {
        // подзаголовок внутри ингредиентов, например «Для соуса:»
        continue
      }
      ingredients.push(plain)
      continue
    }
    if (mode === 'steps') {
      steps.push(plain.replace(NUMBERED, '').trim() || plain)
      continue
    }

    // До заголовков: определяем по виду строки
    if (NUMBERED.test(line) && !looksLikeIngredient(plain)) {
      steps.push(plain)
      continue
    }
    if (looksLikeIngredient(plain) || LEAD_QTY.test(plain) || (BULLET.test(line) && plain.length < 70 && steps.length === 0)) {
      ingredients.push(plain)
      continue
    }
    if (steps.length > 0) {
      steps.push(plain)
      continue
    }
    pending.push({ text: plain, before: !seenSection })
  }

  // Строки без явных признаков: если шаги уже найдены, считаем их описанием; иначе — шагами, если они длинные.
  for (const item of pending) {
    const p = item.text
    if (item.before && (ingredients.length > 0 || steps.length > 0)) continue // вступление к рецепту
    if (ingredients.length > 0 || steps.length > 0) {
      steps.push(p)
      continue
    }
    if (p.length < 70) ingredients.push(p)
    else steps.push(p)
  }

  return {
    title: title || 'Новый рецепт',
    ingredients: dedupe(ingredients),
    steps: steps.filter(Boolean),
  }
}

function dedupe(list: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const x of list) {
    const k = x.toLowerCase()
    if (!x || seen.has(k)) continue
    seen.add(k)
    out.push(x)
  }
  return out
}

/** Название продукта без количества — для списка покупок. */
export function ingredientName(s: string): string {
  let x = s.replace(BULLET, '').trim()
  // «Мука — 200 г», «Мука - 200г», «Мука: 200 г»
  x = x.split(/\s+[—–-]\s+|:\s+/)[0]
  // «200 г муки», «2 ст. л. сахара»
  const lead = new RegExp('^(\\d+(?:[.,/]\\d+)?|½|¼|¾)\\s*' + UNITS + '?\\.?\\s+', 'i')
  x = x.replace(lead, '')
  // «Мука 200 г», «Яйца 2 шт.»
  const tail = new RegExp('\\s+(\\d+(?:[.,/]\\d+)?|½|¼|¾)\\s*' + UNITS + '?\\.?\\s*$', 'i')
  x = x.replace(tail, '')
  x = x.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/,\s*$/, '').trim()
  return x || s.trim()
}
