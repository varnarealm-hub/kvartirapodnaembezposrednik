import type { LogRow } from '../api/types'
import { FLAGS } from '../data/dict'

/** Дневникът пази кодове, а тук стават изречения */
export const WHAT: Record<string, string> = {
  refused: 'Не пусна обява', ring_refused: 'Спря звънене от брокер', paused: 'Скри обява', stopped: 'Спря обява', banned: 'Спря профил', second_chance: 'Даде втори шанс',
  doubt: 'Съмнение', sworn: 'Потвърди, че може да дава жилището', let: 'Пусна обява', held: 'Остави обява за преглед', status: 'Смени състоянието на обява', edited: 'Поправи обява', listing_deleted: 'Изтри обява',
  unbanned: 'Върна профил', person: 'Смени нещо в профил', person_deleted: 'Изтри профил', rules: 'Смени правилата', block: 'Забрани', unblock: 'Махна забрана',
}
const KEY: Record<string, string> = {
  checked: 'проверен собственик', admin: 'домоуправител', name: 'име', max_live: 'обяви наведнъж', max_year: 'жилища за година', top_live: 'обяви наведнъж, най-много', top_year: 'жилища за година, най-много',
  auto: 'сайтът решава сам', ask: 'първо пита при съмнение', alert: 'писмо при съмнение', open_publish: 'приема обяви', open_ring: 'може да се звъни', stop_reports: 'сигнали за спиране', stop_votes: 'гласове за спиране', cheap: 'ниска цена', mail: 'писма до мен', per_day: 'писма на ден',
}
const VALUE: Record<string, string> = { true: 'да', false: 'не', now: 'веднага', week: 'веднъж седмично', never: 'никога' }
const STATE: Record<string, string> = { active: 'светна', paused: 'приспана', rented: 'отдадена', draft: 'чернова' }
const FIELD: Record<string, string> = {
  kind: 'вид', city: 'град', district: 'квартал', title: 'заглавие', about: 'описание', area: 'площ', floor: 'етаж', floors: 'етажи', build: 'строителство', price: 'наем', deposit: 'депозит', fee: 'такса вход', bills_summer: 'летни сметки', bills_winter: 'зимни сметки',
  heating: 'отопление', furnished: 'обзавеждане', perks: 'екстри', pets: 'любимци', smoking: 'пушене', students: 'студенти', registration: 'адресна регистрация', max_people: 'брой хора', min_months: 'най-малко за', free_from: 'свободна от', energy_class: 'енергиен клас', energy_kwh: 'разход на енергия',
}

/** „broker_words: комисион, photo_twin“ става „В текста има думи на посредник: „комисион“. Снимка се повтаря…“ */
export const flagList = (note: string | null) => (note?.trim() ?? '').split(/, (?=[a-z_]+(?::|,|$))/).filter(Boolean).map((x) => { const [, k = '', w] = /^([a-z_]+)(?:: (.+))?$/s.exec(x) ?? []; return FLAGS[k] ? FLAGS[k] + (w && !/^\d+$/.test(w) ? `: „${w}“` : '') : x })
export function logWhy(g: Pick<LogRow, 'what' | 'note'>): string {
  const note = g.note?.trim()
  if (!note) return ''
  if (g.what === 'refused' || g.what === 'paused' || g.what === 'sworn' || g.what === 'doubt') return flagList(note).join('. ') + '.'
  if (g.what === 'person' || g.what === 'rules') return note.split(', ').map((x) => { const i = x.indexOf(': '); const k = x.slice(0, i); const v = x.slice(i + 2); return i < 0 ? x : `${KEY[k] ?? k}: ${k === 'cheap' ? `под ${Math.round(Number(v) * 100)}%` : VALUE[v] ?? v}` }).join(', ')
  if (g.what === 'edited') return note.split(', ').map((x) => FIELD[x] ?? x).join(', ')
  if (g.what === 'status') return STATE[note] ?? note
  if (g.what === 'ring_refused') return `„${note}“`
  return note
}

/** Собственикът вече е оправил обявата и тя свети: няма какво да се връща */
export const isLit = (h: NonNullable<LogRow['home']>) => h.status === 'active' && h.review === 'ok'

/** Кое може да се върне с едно копче и как се казва то. null: няма какво да се връща. */
export function undoLabel(g: Pick<LogRow, 'what' | 'undone_at' | 'home' | 'user_id'>): string | null {
  if (g.undone_at) return null
  if (g.what === 'banned') return g.user_id ? 'Върни профила' : null
  if (!g.home || isLit(g.home)) return null
  return g.what === 'refused' ? 'Пусни я' : g.what === 'stopped' || g.what === 'paused' ? 'Върни я' : null
}
