const NB = '\u00a0'
export const num = (v: number) => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NB)
export const eur = (v: number) => `${num(v)}${NB}€`
export const pl = (v: number, one: string, many: string) => `${num(v)}${NB}${v === 1 ? one : many}`

const M = ['януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември']
const D = ['неделя', 'понеделник', 'вторник', 'сряда', 'четвъртък', 'петък', 'събота']
const DS = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']
export const MONTHS = M

/** „2026-12-25“ без изместване от часовата зона */
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const fromYmd = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}
export const addDays = (d: Date, k: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k, d.getHours(), d.getMinutes())
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
export const daysBetween = (a: Date, b: Date) => Math.round((midnight(b) - midnight(a)) / 86400000)

export function day(d: Date, now = new Date()) {
  const base = `${d.getDate()} ${M[d.getMonth()]}`
  const k = daysBetween(now, d)
  return d.getFullYear() === now.getFullYear() || (k > 0 && k < 200) ? base : `${base} ${d.getFullYear()}`
}
/** Винаги с годината: „25 декември 2026 г.“ */
export const fullDay = (s: string) => { const d = fromYmd(s); return `${d.getDate()} ${M[d.getMonth()]} ${d.getFullYear()} г.` }
export function dayNamed(d: Date, now = new Date()) {
  const k = daysBetween(now, d)
  if (k === 0) return 'днес'
  if (k === 1) return 'утре'
  if (k === -1) return 'вчера'
  return `${D[d.getDay()]}, ${d.getDate()} ${M[d.getMonth()]}`
}
export const dayShort = (d: Date) => `${DS[d.getDay()]} ${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}`
export const time = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

export function freeFrom(s: string, now = new Date()) {
  const d = fromYmd(s)
  return daysBetween(now, d) <= 0 ? 'Свободна сега' : `Свободна от ${day(d, now)}`
}

export function ago(iso: string, now = new Date()) {
  const min = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000))
  if (min < 1) return 'току-що'
  if (min < 60) return `преди ${pl(min, 'минута', 'минути')}`
  const h = Math.round(min / 60)
  if (h < 24 && daysBetween(new Date(iso), now) === 0) return `преди ${pl(h, 'час', 'часа')}`
  const k = daysBetween(new Date(iso), now)
  if (k <= 1) return 'вчера'
  if (k < 7) return `преди ${pl(k, 'ден', 'дни')}`
  return day(new Date(iso), now)
}

export function answerTime(min?: number | null) {
  if (min == null) return null
  if (min <= 60) return 'до час'
  if (min < 60 * 6) return `до ${Math.ceil(min / 60)} часа`
  if (min < 60 * 24) return 'до края на деня'
  return `за ${pl(Math.ceil(min / 1440), 'ден', 'дни')}`
}

export function floorText(f?: number | null, fs?: number | null) {
  if (f == null) return null
  const name = f === -1 ? 'Сутерен' : f === 0 ? 'Партер' : `Етаж ${f}`
  return fs ? `${name} от ${fs}` : name
}
/** От сертификата на сградата: „C, 142 kWh/м² на година“ */
export const energyText = (l: { energy_class?: string | null; energy_kwh?: number | null }) => [l.energy_class, l.energy_kwh && `${num(l.energy_kwh)} kWh/м² на година`].filter(Boolean).join(', ') || null
export const months = (m: number) => (m % 12 === 0 ? pl(m / 12, 'година', 'години') : pl(m, 'месец', 'месеца'))
export const peopleText = (k: number) => (k === 1 ? 'сам човек' : k === 2 ? 'двама' : k === 3 ? 'трима' : k === 4 ? 'четирима' : `${k} души`)
