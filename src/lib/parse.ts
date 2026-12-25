import { CITIES, PLACES, cityByName, type Place } from '../data/cities'
import { KINDS, PERKS, type Furnished, type Kind, type Perk } from '../data/dict'
import { MONTHS, eur, ymd } from './format'

/** Какво търси човекът. Празно поле значи „все едно“. */
export type Query = {
  city?: string
  districts?: string[]
  kinds?: Kind[]
  min?: number
  max?: number
  area?: number
  pets?: boolean
  students?: boolean
  registration?: boolean
  furnished?: Furnished
  perks?: Perk[]
  people?: number
  freeBy?: string
  near?: string
  sort?: 'new' | 'cheap' | 'big' | 'near'
}
export type Parsed = { query: Query; left: string[] }

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'č', ш: 'š', щ: 'št', ъ: 'a', ь: '', ю: 'iu', я: 'ia', ы: 'i', э: 'e',
}

/** Кирилица и шльокавица до един и същ „скелет“: 4aika, chaika и Чайка стават čaika. */
export function skeleton(word: string): string {
  let w = word.toLowerCase()
  if (!/[а-я]/.test(w) && /[a-z]/.test(w)) {
    w = w
      .replace(/sht/g, 'št').replace(/sh/g, 'š').replace(/6(?=[a-z])|(?<=[a-z])6/g, 'š')
      .replace(/ch/g, 'č').replace(/4(?=[a-z])|(?<=[a-z])4/g, 'č')
      .replace(/zh/g, 'j').replace(/t[sz]/g, 'c')
      .replace(/(ya|ja|q)/g, 'ia').replace(/(yu|ju)/g, 'iu')
      .replace(/w/g, 'v').replace(/x/g, 'h').replace(/y/g, 'i')
  } else w = [...w].map((c) => CYR[c] ?? c).join('')
  return w.replace(/(.)\1+/g, '$1')
}

export function editDistance(a: string, b: string, limit = 3): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]!
}

function near(token: string, target: string, strict = false) {
  if (token === target) return true
  if (strict || target.length < 5 || /\d/.test(token + target)) return false
  return editDistance(token, target, 2) <= (target.length >= 9 ? 2 : 1)
}

type Entry = { words: string[]; apply: (q: Draft) => void; strict?: boolean }
type Draft = Query & { cityHits: string[]; districtHits: { name: string; cities: string[] }[]; places: Place[] }

const entry = (phrase: string, apply: (q: Draft) => void, strict = false): Entry => ({ words: phrase.toLowerCase().replace(/[.„“"]/g, '').split(/[\s-]+/).filter(Boolean).map(skeleton), apply, strict })
const addTo = <T,>(list: T[] | undefined, v: T) => (list?.includes(v) ? list : [...(list ?? []), v])
const perk = (p: Perk) => (q: Draft) => { q.perks = addTo(q.perks, p) }
const kind = (k: Kind) => (q: Draft) => { q.kinds = addTo(q.kinds, k) }

const ENTRIES: Entry[] = (() => {
  const e: Entry[] = []
  for (const c of CITIES) {
    // „Гоце Делчев“ без „град“ е кварталът в София
    const names = c.name === 'Гоце Делчев' ? ['град гоце делчев', 'гр гоце делчев'] : [c.name, c.slug.replace('-', ' '), ...(c.alias ?? [])]
    for (const nm of names) e.push(entry(nm, (q) => { q.cityHits = addTo(q.cityHits, c.name) }, nm.length < 5 || c.small))
  }
  const byName = new Map<string, { name: string; cities: string[] }>()
  for (const c of CITIES) for (const dd of c.districts) for (const nm of [dd.name, ...(dd.alias ?? [])]) {
    const key = nm.toLowerCase()
    const hit = byName.get(key + '|' + dd.name) ?? { name: dd.name, cities: [] }
    hit.cities.push(c.name)
    byName.set(key + '|' + dd.name, hit)
  }
  for (const [key, hit] of byName) {
    const phrase = key.split('|')[0]!
    e.push(entry(phrase, (q) => { q.districtHits.push(hit) }, phrase.length < 5))
  }
  for (const p of PLACES) for (const a of p.alias) e.push(entry(a, (q) => { q.places.push(p) }, a.length < 6))
  const K: [Kind, string][] = [
    ['room', 'стая|стаичка|самостоятелна стая|room'],
    ['studio', 'едностаен|едностайна|едностайка|гарсониера|гарсониерка|боксониера|студио|1 стаен|1стаен|1 ст|1ст|studio'],
    ['two', 'двустаен|двустайна|двустайка|2 стаен|2стаен|2 ст|2ст'],
    ['three', 'тристаен|тристайна|тристайка|3 стаен|3стаен|3 ст|3ст'],
    ['four', 'четиристаен|многостаен|4 стаен|4стаен|4 ст|4ст|петстаен'],
    ['maison', 'мезонет'],
    ['house', 'къща|етаж от къща|вила|house'],
  ]
  for (const [k, words] of K) for (const w of words.split('|')) e.push(entry(w, kind(k), w.length < 5))
  const P: [Perk, string][] = [
    ['terrace', 'тераса|балкон'], ['elevator', 'асансьор'], ['parking', 'паркомясто|паркинг|парко място'], ['garage', 'гараж'], ['ac', 'климатик|климатици'],
    ['washer', 'пералня'], ['dishwasher', 'съдомиялна'], ['oven', 'фурна'], ['internet', 'интернет|wifi'], ['tv', 'телевизор'], ['storage', 'мазе'], ['desk', 'бюро|работно място'],
    ['renovated', 'ремонтиран|след ремонт|реновиран'], ['south', 'южен|южно|южно изложение'], ['quiet', 'тихо|тиха улица|тих'], ['sea', 'гледка море|гледка към морето|морска гледка|изглед море'], ['mountain', 'гледка към планината|гледка витоша'], ['metro', 'метро|до метро|метростанция'], ['stroller', 'количка'],
  ]
  for (const [p, words] of P) for (const w of words.split('|')) e.push(entry(w, perk(p), w.length < 6))
  for (const w of ['куче', 'кученце', 'котка', 'котe', 'коте', 'котарак', 'домашен любимец', 'домашни любимци', 'животно', 'животни', 'любимец', 'kuche', 'pet', 'dog', 'cat']) e.push(entry(w, (q) => { q.pets = true }, w.length < 5))
  for (const w of ['студент', 'студенти', 'студентка', 'студентки', 'за студенти']) e.push(entry(w, (q) => { q.students = true }))
  for (const w of ['адресна регистрация', 'адресна', 'регистрация']) e.push(entry(w, (q) => { q.registration = true }))
  for (const w of ['обзаведен', 'обзаведена', 'обзаведено', 'мебелиран', 'с мебели']) e.push(entry(w, (q) => { q.furnished = 'full' }))
  for (const w of ['необзаведен', 'необзаведена', 'необзаведено', 'без мебели', 'празен']) e.push(entry(w, (q) => { q.furnished = 'none' }, true))
  const N: [number, string][] = [[1, 'за сам|сам човек|сама|за един'], [2, 'двама|за двама|двойка|двойка млади'], [3, 'трима|за трима'], [4, 'четирима|за четирима']]
  for (const [k, words] of N) for (const w of words.split('|')) e.push(entry(w, (q) => { q.people = k }, true))
  for (const w of ['евтин', 'евтина', 'евтино', 'най евтин', 'най евтина', 'най евтини']) e.push(entry(w, (q) => { q.sort = 'cheap' }))
  return e.sort((a, b) => b.words.length - a.words.length || (b.words[0]?.length ?? 0) - (a.words[0]?.length ?? 0))
})()

const STOP = new Set('в във до на и или с със за от под наем квартира квартири апартамент апартаменти търся искам някъде нещо района район квартал кв жк ул град гр близо около евро лв лева месец месечно на един една едно без посредник брокер комисион v vav do na i ili s sas za ot pod naem kvartira apartament tarsia iskam evro eur bez posrednik по към максимум макс max свободна свободен свободно веднага ми се трябва позволено позволени може бюджет'.split(' ').map(skeleton))

const BGN = 1.95583

function prices(text: string, q: Draft) {
  let t = ` ${text} `
  const cur = String.raw`(?:\s*(€|евро|евра|evro|euro|eur|е|лв\.?|лева|lv|leva))?`
  const val = (x: string, c?: string) => Math.round(Number(x.replace(/\s/g, '')) / (c && /^(лв|лева|lv|leva)/.test(c) ? BGN : 1))
  const eat = (re: RegExp, fn: (m: RegExpMatchArray) => boolean | void) => {
    t = t.replace(re, (...a) => {
      const m = a.slice(0, -2) as unknown as RegExpMatchArray
      return fn(m) === false ? (m[0] as string) : ' '
    })
  }
  const isArea = String.raw`(?!\s*(?:кв|м2|м²|kv|m2|квадрат))`
  eat(new RegExp(String.raw`(?:над|поне|от|min|nad|pone)?\s*(\d{2,3})\s*(?:\+\s*)?(?:кв\.?\s*м?\.?|м2|м²|квадрата?|kv\.?\s*m?|m2)(?![а-яa-z])`, 'g'), (m) => { q.area = Number(m[1]) })
  eat(new RegExp(String.raw`(?:от|ot|между|mejdu)?\s*(\d{2,5})\s*(?:-|–|до|do|и|i)\s*(\d{2,5})${isArea}${cur}(?=\s)`, 'g'), (m) => {
    const a = val(m[1]!, m[3]); const b = val(m[2]!, m[3])
    if (b < a || b < 80) return false
    q.min = a; q.max = b
  })
  eat(new RegExp(String.raw`(?:около|okolo|към|~)\s*(\d{2,5})${isArea}${cur}(?=\s)`, 'g'), (m) => { const v = val(m[1]!, m[2]); if (v < 80) return false; q.min = Math.round(v * 0.85); q.max = Math.round(v * 1.15) })
  eat(new RegExp(String.raw`(?:до|под|макс\.?|максимум|do|pod|max|най-много|<)\s*(\d{2,5})${isArea}${cur}(?=\s)`, 'g'), (m) => { const v = val(m[1]!, m[2]); if (v < 60) return false; q.max = v })
  eat(new RegExp(String.raw`(?:над|от|min|nad|ot|>)\s*(\d{3,5})${isArea}${cur}(?=\s)`, 'g'), (m) => { q.min = val(m[1]!, m[2]) })
  eat(new RegExp(String.raw`(?<=\s)(\d{3,5})${isArea}${cur}(?=\s)`, 'g'), (m) => { const v = val(m[1]!, m[2]); if (v < 100 || v > 20000 || q.max) return false; q.max = v })
  return t
}

function dates(text: string, q: Draft, now: Date) {
  const mm = MONTHS.join('|')
  return text
    .replace(new RegExp(`(?:(?<![а-я])(?:от|за|до))?\\s*(\\d{1,2})?\\s*(?<![а-я])(${mm})(?![а-я])`, 'g'), (_, dd: string | undefined, m: string) => {
      const mi = MONTHS.indexOf(m)
      const y = now.getFullYear() + (mi < now.getMonth() - 1 ? 1 : 0)
      q.freeBy = ymd(new Date(y, mi, dd ? Math.min(Number(dd), 28 + (Number(dd) > 28 ? Number(dd) - 28 : 0)) : 1))
      return ' '
    })
    .replace(/(^|\s)(веднага|сега|незабавно|спешно|vednaga)(?=\s|$)/g, () => { q.freeBy = ymd(now); return ' ' })
}

/** Кодът от афиша: шест знака без О/0 и I/1, кирилицата се чете като латиница */
const LOOK: Record<string, string> = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X' }
export const asCode = (s: string) => { const c = s.trim().toUpperCase().replace(/[А-Я]/g, (x) => LOOK[x] ?? x); return /^[2-9A-HJ-NP-Z]{6}$/.test(c) ? c : null }

export function parse(input: string, now = new Date(), prefer?: string): Parsed {
  const q: Draft = { cityHits: [], districtHits: [], places: [] }
  let text = ` ${input.toLowerCase().replace(/[„“”"!?;:()]/g, ' ').replace(/,(?!\d)/g, ' ')} `
  // „без домашни любимци“ е условие на друг, не желание
  text = text.replace(/без (животни|домашни любимци|куче|котка)/g, ' ')
  text = text.replace(/(\d)\s*-?\s*(стаен|стайна|ст)(?=[\s.,])/g, '$1$2').replace(/(\d)-(ма|ма души)/g, (_, k: string) => { q.people = Number(k); return ' ' })
  text = dates(text, q, now)
  text = prices(text, q)
  const tokens = text.replace(/[.,/]/g, ' ').split(/[\s-]+/).filter(Boolean)
  const sk = tokens.map(skeleton)
  const left: string[] = []
  for (let i = 0; i < tokens.length; ) {
    let best: Entry | undefined
    for (const pass of [0, 1]) {
      best = ENTRIES.find((en) => en.words.length <= sk.length - i && en.words.every((w, k) => (pass === 0 ? sk[i + k] === w : near(sk[i + k]!, w, en.strict))))
      if (best) break
      if (pass === 0 && STOP.has(sk[i]!)) break
    }
    if (best) { best.apply(q); i += best.words.length } else {
      if (!STOP.has(sk[i]!) && !/^\d+$/.test(tokens[i]!)) left.push(tokens[i]!)
      i++
    }
  }
  const { cityHits, districtHits, places, ...query } = q
  // градът: казан, или единственият възможен според кварталите и местата
  // „двустаен на Раковски, София“: улицата носи име на град, затова големият град печели
  let city = cityHits.find((x) => !cityByName(x)?.small) ?? cityHits[0]
  if (!city) {
    const sets = [...districtHits.map((h) => h.cities), ...places.map((p) => [p.city])]
    const common = sets.length ? sets.reduce((a, b) => a.filter((x) => b.includes(x))) : []
    if (common.length === 1) city = common[0]
    else if (prefer && common.includes(prefer)) city = prefer
  }
  if (city) query.city = city
  const ds = districtHits.filter((h) => !city || h.cities.includes(city)).map((h) => h.name)
  if (ds.length) query.districts = [...new Set(ds)]
  const place = places.find((p) => !city || p.city === city)
  if (place) { query.city ??= place.city; query.near = place.name; query.sort ??= 'near' }
  return { query, left }
}

export type Chip = { key: string; label: string; drop: (q: Query) => Query }
const without = (q: Query, ...keys: (keyof Query)[]): Query => { const c = { ...q }; for (const k of keys) delete c[k]; return c }

/** Разбраното, на парчета, които се махат едно по едно */
export function chips(q: Query): Chip[] {
  const c: Chip[] = []
  if (q.city) c.push({ key: 'city', label: q.city, drop: (x) => without(x, 'city', 'districts', 'near') })
  for (const dd of q.districts ?? []) c.push({ key: 'd' + dd, label: dd, drop: (x) => { const r = (x.districts ?? []).filter((y) => y !== dd); return r.length ? { ...x, districts: r } : without(x, 'districts') } })
  for (const k of q.kinds ?? []) c.push({ key: 'k' + k, label: KINDS[k].one, drop: (x) => { const r = (x.kinds ?? []).filter((y) => y !== k); return r.length ? { ...x, kinds: r } : without(x, 'kinds') } })
  if (q.min && q.max) c.push({ key: 'price', label: `${eur(q.min)} до ${eur(q.max)}`, drop: (x) => without(x, 'min', 'max') })
  else if (q.max) c.push({ key: 'price', label: `до ${eur(q.max)}`, drop: (x) => without(x, 'max') })
  else if (q.min) c.push({ key: 'price', label: `над ${eur(q.min)}`, drop: (x) => without(x, 'min') })
  if (q.area) c.push({ key: 'area', label: `поне ${q.area} м²`, drop: (x) => without(x, 'area') })
  if (q.pets) c.push({ key: 'pets', label: 'с домашен любимец', drop: (x) => without(x, 'pets') })
  if (q.students) c.push({ key: 'students', label: 'за студенти', drop: (x) => without(x, 'students') })
  if (q.registration) c.push({ key: 'reg', label: 'с адресна регистрация', drop: (x) => without(x, 'registration') })
  if (q.furnished) c.push({ key: 'furn', label: q.furnished === 'none' ? 'необзаведено' : 'обзаведено', drop: (x) => without(x, 'furnished') })
  if (q.people) c.push({ key: 'people', label: q.people === 1 ? 'за един' : `за ${q.people}`, drop: (x) => without(x, 'people') })
  if (q.freeBy) c.push({ key: 'free', label: `свободна до ${Number(q.freeBy.slice(8))} ${MONTHS[Number(q.freeBy.slice(5, 7)) - 1]}`, drop: (x) => without(x, 'freeBy') })
  for (const p of q.perks ?? []) c.push({ key: 'p' + p, label: PERKS[p].toLowerCase(), drop: (x) => { const r = (x.perks ?? []).filter((y) => y !== p); return r.length ? { ...x, perks: r } : without(x, 'perks') } })
  if (q.near) c.push({ key: 'near', label: `близо до ${q.near}`, drop: (x) => without(x, 'near', ...(x.sort === 'near' ? (['sort'] as const) : [])) })
  return c
}

export const queryLabel = (q: Query) => chips(q).map((c) => c.label).join(', ') || 'Всички квартири'

/** Търсенето живее в адреса на страницата, за да може да се праща на приятел */
export function toParams(q: Query): URLSearchParams {
  const p = new URLSearchParams()
  const set = (k: string, v: unknown) => { if (v !== undefined && v !== false && v !== '') p.set(k, v === true ? '1' : String(v)) }
  set('grad', q.city); set('kv', q.districts?.join(',')); set('vid', q.kinds?.join(',')); set('ot', q.min); set('do', q.max); set('kvm', q.area)
  set('lubimec', q.pets); set('studenti', q.students); set('reg', q.registration); set('mebeli', q.furnished); set('ekstri', q.perks?.join(',')); set('hora', q.people)
  set('ot-data', q.freeBy); set('blizo', q.near); set('red', q.sort)
  return p
}
export function fromParams(p: URLSearchParams): Query {
  const q: Query = {}
  const s = (k: string) => p.get(k) || undefined
  const list = (k: string) => s(k)?.split(',').filter(Boolean)
  const int = (k: string) => { const v = Number(s(k)); return Number.isFinite(v) && v > 0 ? v : undefined }
  const city = s('grad'); if (city && CITIES.some((c) => c.name === city)) q.city = city
  const ds = list('kv'); if (ds?.length) q.districts = ds
  const ks = list('vid')?.filter((k): k is Kind => k in KINDS); if (ks?.length) q.kinds = ks
  const ps = list('ekstri')?.filter((k): k is Perk => k in PERKS); if (ps?.length) q.perks = ps
  const min = int('ot'); if (min) q.min = min
  const max = int('do'); if (max) q.max = max
  const area = int('kvm'); if (area) q.area = area
  const people = int('hora'); if (people) q.people = people
  if (s('lubimec')) q.pets = true
  if (s('studenti')) q.students = true
  if (s('reg')) q.registration = true
  const f = s('mebeli'); if (f === 'full' || f === 'part' || f === 'none') q.furnished = f
  const fb = s('ot-data'); if (fb && /^\d{4}-\d{2}-\d{2}$/.test(fb)) q.freeBy = fb
  const n = s('blizo'); if (n) q.near = n
  const r = s('red'); if (r === 'new' || r === 'cheap' || r === 'big' || r === 'near') q.sort = r
  return q
}
