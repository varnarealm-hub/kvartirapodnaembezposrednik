import type { ListingFields } from '../api/types'
import { CITIES, type City } from '../data/cities'
import { KINDS, type Build, type Heating, type Kind, type Perk } from '../data/dict'
import { MONTHS, eur, freeFrom, ymd } from './format'

/**
 * Готов текст от друг сайт, от съобщение или от изкуствен интелект: вадим каквото пише и нищо не си измисляме.
 * Всичко става в телефона на човека. Каквото липсва, остава празно и формата го пита.
 */
export type Ready = { fields: Partial<ListingFields>; address: string | null }

const BGN = 1.95583
const L = '(?<![а-яa-z0-9])', R = '(?![а-яa-z0-9])'
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Къде в текста стои името и какво има пред него. „кв. Чайка“ тежи повече от „близо до Чайка“. */
function weigh(text: string, name: string, prefix: RegExp, after?: string): number {
  let best = 0
  for (const m of text.matchAll(new RegExp(L + esc(name) + R, 'gi'))) {
    const before = text.slice(Math.max(0, m.index - 30), m.index)
    const cap = m[0][0] !== m[0][0]!.toLowerCase()
    let s = cap ? 1 : 0
    if (prefix.test(before)) s += 5
    else if (after && (new RegExp(L + esc(after) + String.raw`[\s,/|-]+$`, 'i').test(before) || new RegExp(String.raw`^\s*[,/|-]\s*(?:гр\.?\s*|град\s+)?` + esc(after) + R, 'i').test(text.slice(m.index + m[0].length, m.index + m[0].length + 40)))) s += 4
    else if (/(?<![а-я])в(?:ъв)?\s+["„“]?$/i.test(before)) s += 3
    if (/(?<![а-я])(до|към|срещу|от|за|над|с|и|ул\.?|улица|бул\.?|булевард|пл\.?|площад|търговски|спортен|медицински|бизнес|метростанция|спирка|пазар|парк|мол|училище|хотел|университет|област|обл\.?)\s*["„“]?$/i.test(before)) s -= 6
    best = Math.max(best, s)
  }
  return best && best + name.length / 100
}
const CITY = /(?<![а-я])(гр\.?|град)\s*$/i
const KV = /(?<![а-я])(кв\.?|квартал|квартала|ж\.?\s?к\.?|жк|р-н|район|района|местност|м-т)\s*["„“]?$/i
/** Имена, които са и обикновени думи: искат „гр.“, „кв.“ или „в“ пред себе си */
const WEAK = new Set(['Елена', 'Раковски', 'Гоце Делчев', 'Лом', 'Троян', 'Център', 'Изток', 'Запад', 'Изгрев', 'Победа', 'Младост', 'Дружба', 'Надежда', 'Родина', 'Диана', 'Гледка', 'Орел', 'Байкал', 'Куба', 'Зора', 'Южен', 'Марица', 'Строител', 'Проучване', 'Устрем', 'Левски', 'Васил Левски', 'Яворов', 'Витоша', 'Възраждане', 'Освобождение', 'Самара'])

function where(text: string, now: City): { city?: string; district?: string } {
  let city: City | undefined, top = 0
  for (const c of CITIES) { const w = weigh(text, c.name, CITY); if (w > Math.max(top, WEAK.has(c.name) ? 3 : 0)) { top = w; city = c } }
  const pick = (c: City) => {
    let name = '', best = 0
    for (const d of c.districts) for (const nm of [d.name, ...(d.alias ?? [])]) {
      const w = weigh(text, nm, KV, c.name)
      if (w > Math.max(best, nm !== d.name || WEAK.has(d.name) ? 3 : 0)) { best = w; name = d.name }
    }
    if (best < 4 && c.districts.some((d) => d.name === 'Център') && new RegExp(`${L}(?:цгч|(?:широк|идеален|топ|супер)\\s+център)${R}`, 'i').test(text)) return { name: 'Център', best: 4 }
    return { name, best }
  }
  if (city) { const d = pick(city); return { city: city.name, ...(d.name && { district: d.name }) } }
  // град не пише: кварталът го издава, ако името го има само в един голям град, или ако е в избрания
  const here = pick(now)
  const all = CITIES.filter((c) => !c.small).map((c) => ({ c, ...pick(c) })).filter((x) => x.name).sort((a, b) => b.best - a.best)
  const first = all[0]
  if (!first) return {}
  if (here.name && here.best >= first.best) return { city: now.name, district: here.name }
  return all.filter((x) => x.best === first.best).length === 1 ? { city: first.c.name, district: first.name } : {}
}

const KIND: [Kind, string][] = [
  ['maison', 'мезонет'], ['four', String.raw`четиристаен|четиристайн|многостаен|петстаен|(?<!\d)[45][\s-]*ст(?:аен|айн|\.|${R})`],
  ['three', String.raw`тристаен|тристайн|(?<!\d)3[\s-]*ст(?:аен|айн|\.|${R})`], ['two', String.raw`двустаен|двустайн|(?<!\d)2[\s-]*ст(?:аен|айн|\.|${R})`],
  ['studio', String.raw`едностаен|едностайн|гарсониер|боксониер|${L}студио${R}|(?<!\d)1[\s-]*ст(?:аен|айн|\.|${R})`],
  ['house', `${L}(?:къща|къщата|вила|вилата)${R}`], ['room', `${L}(?:самостоятелна стая|стая под наем|(?:от)?давам? стая|отдава се стая|дава се стая|стая в|стая за)${R}`],
]

const CUR = String.raw`(€|евро|евра|eur|euro|лв\.?|лева|bgn)`
const N = String.raw`(\d{1,3}(?:[ .,]\d{3})+(?!\d)|\d{2,6})(?:[.,]\d{1,2}(?!\d))?`
const money = (n: string, cur?: string) => Math.round(Number(n.replace(/[ .,]/g, '')) / (cur && /^(лв|лева|bgn)/i.test(cur) ? BGN : 1))
const COUNT: Record<string, number> = { половин: 0.5, един: 1, една: 1, едно: 1, два: 2, две: 2, двама: 2, три: 3, трима: 3, четирима: 4, петима: 5, шестима: 6, шест: 6, девет: 9 }
const count = (s: string) => COUNT[s] ?? Number(s)

function rent(t: string): number | undefined {
  const bad = /(депозит|такса|сметк|консуматив|ток|вода|интернет|гаранц|паркомяст|гараж|комисион|капаро|входа?)[^.,;\n\d]{0,24}$/
  const fits = (v: number) => (v >= 30 && v <= 20000 ? v : undefined)
  for (const m of t.matchAll(new RegExp(String.raw`(?:${L}цена|наем|наема|наемът|наемна цена)${R}[^\d.\n;]{0,26}(?:€\s*)?${N}\s*${CUR}?(?!\s*(?:кв|м2|м²|/\s*(?:кв|м)))`, 'g'))) {
    if (bad.test(t.slice(0, m.index)) || (!m[2] && Number(m[1]!.replace(/\D/g, '')) < 60)) continue
    const v = fits(money(m[1]!, m[2])); if (v) return v
  }
  for (const m of t.matchAll(new RegExp(String.raw`(?<![\d.,])${N}\s*${CUR}(?![а-я])(?!\s*(?:/|на|за)\s*(?:кв|м2|м²|квадрат))`, 'g'))) {
    if (bad.test(t.slice(0, m.index))) continue
    const v = fits(money(m[1]!, m[2])); if (v) return v
  }
  const e = new RegExp(String.raw`€\s*${N}`).exec(t)
  return e ? fits(money(e[1]!)) : undefined
}

function deposit(t: string, price?: number): number | undefined {
  if (/без депозит|депозит\s*:?\s*(?:няма|не)(?![а-я])|не (?:се )?иска(?:м)? депозит/.test(t)) return 0
  const m = new RegExp(String.raw`депозит[^.\d\n;]{0,40}${N}\s*${CUR}`).exec(t)
  if (m) return money(m[1]!, m[2])
  const bare = /депозит\s*(?:от|е|:|-|=)?\s*(\d{2,5})(?!\s*(?:%|кв|м2|м²|\d|[.,]\d))/.exec(t)
  if (bare && Number(bare[1]) >= 50) return Number(bare[1])
  const w = String.raw`(половин|един|една|два|две|три|[123])`
  const k = new RegExp(String.raw`депозит[^.\n;]{0,34}?${L}${w}\s*(?:месечн[аи]|месечен|наема?|месеца?)`).exec(t) ?? new RegExp(String.raw`${L}${w}\s*(?:месечн[аи]|месечен)?\s*(?:наема?|месеца?)?\s*(?:за\s+)?депозит`).exec(t)
  return k && price ? Math.round(price * count(k[1]!)) : undefined
}

const TEN = ['първи', 'втори', 'трети', 'четвърти', 'пети', 'шести', 'седми', 'осми', 'девети', 'десети']
const HIGH: [string, number][] = [['дву', 2], ['три', 3], ['четири', 4], ['пет', 5], ['шест', 6], ['седем', 7], ['осем', 8], ['девет', 9], ['десет', 10]]
function floors(t: string): { floor?: number; floors?: number } {
  const S = String.raw`\s*-?\s*(?:ти|ри|ви|ми|ий|ия|тия|рия|вия|мия|и|я)?`
  const out: { floor?: number; floors?: number } = {}
  const word = new RegExp(`${L}(${TEN.join('|')})я?\\s+етаж(?:\\s+от\\s+(?:общо\\s+)?(\\d{1,2}))?`).exec(t)
  const both = new RegExp(String.raw`(?:етаж|ет\.?)\s*:?\s*(\d{1,2})${S}\s*(?:от(?:\s+общо)?|/)\s*(\d{1,2})(?!\d)`).exec(t) ?? new RegExp(String.raw`(?<![\d.])(\d{1,2})${S}\s*(?:етаж|ет\.?)\s*(?:от(?:\s+общо)?|/)\s*(\d{1,2})(?!\d)`).exec(t)
  const one = new RegExp(String.raw`(?<![\d.])(\d{1,2})${S}\s*(?:ет\.|етаж(?![а-я]))`).exec(t) ?? /(?<![а-я])ет(?:аж|\.)?\s*:?\s*(\d{1,2})(?!\d)/.exec(t)
  if (both) { out.floor = Number(both[1]); out.floors = Number(both[2]) } else if (word) { out.floor = TEN.indexOf(word[1]!) + 1; if (word[2]) out.floors = Number(word[2]) }
  else if (one) out.floor = Number(one[1])
  const h = /(?<!\d)(\d{1,2})\s*-?\s*етаж(?:ен|на|ни)(?![а-я])/.exec(t) ?? /(?:етажност|етажи|общо)\s*:?\s*(\d{1,2})(?:\s*етажа)?(?!\d)/.exec(t)
  out.floors ??= h ? Number(h[1]) : HIGH.find(([w]) => new RegExp(`${L}${w}етаж(?:ен|на|ни)`).test(t))?.[1]
  if (out.floor === undefined && out.floors && /последен етаж/.test(t)) out.floor = out.floors
  if (out.floor !== undefined && (out.floor > 40 || (out.floors !== undefined && out.floor > out.floors))) delete out.floor
  if (out.floors !== undefined && (out.floors < 1 || out.floors > 40)) delete out.floors
  return out
}

function area(t: string): number | undefined {
  const all = [...t.matchAll(/(?<![\d.,])(\d{1,3})(?:[.,]\d{1,2})?\s*(?:кв\.?\s*м(?:етра|\.)?|кв\.|м2|м²|m2|квадрат[а-я]*|кв(?=[\s,;]|$))(?![а-я])/g)].map((m) => ({ v: Number(m[1]), b: t.slice(Math.max(0, m.index - 22), m.index) })).filter((x) => x.v >= 8 && x.v <= 600)
  const named = all.find((x) => /(площ|квадратура|рзп|застроена|обща|общо)[^\d\n]{0,14}$/.test(x.b))
  const flat = all.filter((x) => !/(двор|парцел|градина|тераса|тераси|балкон|мазе|гараж|хол|дневна|спалня|стая|кухня|баня|таван)[^\d\n,.;]{0,12}$/.test(x.b))
  return (named ?? flat.sort((a, b) => b.v - a.v)[0])?.v
}

function build(t: string): Build | undefined {
  const year = Number(/(?<!\d)(20[12]\d)\s*(?:г\.?|година)?(?!\d)/.exec(/(?:строителство|построен|сграда|кооперация|година|акт 16)[^\n]{0,40}/.exec(t)?.[0] ?? '')?.[1] ?? 0)
  if (/ново строителство|новострояща|новопостроен|нова (?:сграда|кооперация)|акт 16/.test(t) || year >= 2015) return 'new'
  if (/(?<![а-я])(?:епк|пк)(?![а-я])|едроплощен/.test(t)) return 'epk'
  if (/тухл/.test(t)) return 'brick'
  if (/панел/.test(t)) return 'panel'
  return undefined
}

const no = (t: string, w: string) => new RegExp(String.raw`(?:${L}(?:без|няма|липсва)\s+(?:[а-я]+\s+)?(?:${w})|(?:${w})[а-я]*\s*[:-]?\s*(?:не|няма)${R})`).test(t)
const has = (t: string, w: string) => new RegExp(w).test(t) && !no(t, w)
function heating(t: string): Heating | undefined {
  if (/(?<![а-я])тец(?![а-я])|парно/.test(t) && !no(t, 'тец|парно') && !/парно(?:то)?[^.\n]{0,12}спрян|спряно парно/.test(t)) return 'tec'
  if (/газифициран|газов котел|газово отопление|(?<![а-я])на газ(?![а-я])|(?<![а-я])газ\s*:\s*да/.test(t) && !no(t, 'газ')) return 'gas'
  if (has(t, 'климатик|климатизиран')) return 'ac'
  if (has(t, 'пелет|на дърва|камина')) return 'wood'
  if (/(?<![а-я])на ток(?![а-я])|електрическо отопление|конвектор|радиатор|подово отопление/.test(t)) return 'electric'
  return undefined
}
const PERK: [Perk, string][] = [
  ['terrace', 'терас|балкон|лоджия'], ['elevator', 'асансьор'], ['parking', 'паркомяст|паркинг|парко място|място за паркиране'], ['garage', 'гараж'], ['ac', 'климатик|климатизиран'], ['washer', 'пералня|пералнята'], ['dishwasher', 'съдомиялна|миялна машина'],
  ['oven', 'фурна|готварска печка'], ['internet', 'интернет|wi-?fi'], ['tv', 'телевизор'], ['storage', `${L}(?:мазе|мазето|изба)${R}`], ['desk', `${L}бюро${R}|работно място`], ['renovated', 'след ремонт|ремонтиран|реновиран|обновен|основен ремонт'],
  ['south', String.raw`южно изложение|изложение[^.\n]{0,18}(?:юг|южн)|(?<![а-я])южен(?![а-я])`], ['quiet', 'тиха улица|тихо място|тих район|тих квартал|тиха и спокойна|тих и спокоен'], ['sea', String.raw`гледка (?:към|на) мор|морска гледка|изглед към мор|морска панорама`],
  ['mountain', 'гледка към (?:планин|витоша)|панорама към (?:планин|витоша)'], ['metro', `${L}метро${R}|метростанция`], ['stroller', 'количк'],
]

function free(t: string, now: Date): string | undefined {
  const m = new RegExp(String.raw`(?:свобод(?:ен|н[а-я]+)|освобождава\s+се|наличн[а-я]*|нанасяне|нанес[а-я]*)\s*(?:е\s+|ще е\s+)?(?:от|на|след)\s*(\d{1,2})?[\s.\-/]*(${MONTHS.join('|')}|\d{1,2}(?=[.\-/\s,;]|$))(?:[\s.\-/]*(20\d{2}))?`).exec(t)
  if (m) {
    const mi = /^\d/.test(m[2]!) ? Number(m[2]) - 1 : MONTHS.indexOf(m[2]!)
    if (mi >= 0 && mi < 12) {
      const y = m[3] ? Number(m[3]) : now.getFullYear() + (mi < now.getMonth() - 1 ? 1 : 0)
      const d = new Date(y, mi, Math.min(Number(m[1] ?? 1) || 1, new Date(y, mi + 1, 0).getDate()))
      return ymd(d < now ? now : d)
    }
  }
  return /свобод(?:ен|н[а-я]+)\s*(?:е\s+)?(?:веднага|сега)|нанасяне веднага|веднага свобод|незабавно/.test(t) ? ymd(now) : undefined
}

function address(text: string): string | null {
  const tail = String.raw`((?:\s*,?\s*(?:бл|вх|ет|ап|блок|вход|етаж|апартамент)\.?\s*(?:\d{1,3}[А-Яа-я]?|[А-Яа-я])(?![а-я]))*)`
  const st = new RegExp(String.raw`(?<![а-яА-Я])((?:ул\.?|улица|бул\.?|булевард)\s*["„“]?[А-ЯA-Z0-9][А-Яа-яA-Za-z.\- ]{1,40}?["“”]?\s*(?:№|N|номер)?\s*\d{1,3}\s?[А-Яа-я]?(?![а-я\d]))` + tail).exec(text)
  const bl = new RegExp(String.raw`(?<![а-яА-Я])((?:бл\.?|блок)\s*\d{1,4}\s?[А-Яа-я]?(?![а-я\d]))` + tail).exec(text)
  const m = st ?? bl
  return m ? (m[1]! + (m[2] ?? '')).replace(/\s+/g, ' ').replace(/["„“”]/g, '').trim().slice(0, 160) : null
}

/** От таблицата на другия сайт остава само разказът. Думи като „комисион“ и „агенция“ не махаме: за тях сайтът пита. */
function story(text: string): string | null {
  const from = /(?:допълнителна информация|описание(?: на (?:имота|обявата))?)\s*:?\s*/i.exec(text)
  let s = from && text.length - from.index - from[0].length >= 40 ? text.slice(from.index + from[0].length) : text
  s = s.split('\n').filter((x) => !/^\s*(?:цена|площ|етаж|етажност|тец|газ|строителство|особености|двор|телефон|тел\.?|gsm|viber|година|вид|тип|град|квартал|местоположение|населено място|депозит|отопление|код на обявата|обява|публикувана|коригирана|разгледана)\s*[:№]/i.test(x)).join('\n')
  s = s.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (s.length > 2000) s = s.slice(0, 2000).replace(/\s+\S*$/, '')
  return s.length >= 25 ? s : null
}

export function readAd(input: string, now = new Date(), prefer: City = CITIES[0]!): Ready {
  const text = input.replace(/\r/g, '').replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/[–—−]/g, '-').trim()
  const t = text.toLowerCase()
  const f: Partial<ListingFields> = where(text, prefer)
  const kinds = KIND.map(([k, re]) => [k, t.search(new RegExp(re))] as const).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1])
  if (kinds[0]) f.kind = kinds[0][0]
  const put = <K extends keyof ListingFields>(k: K, v: ListingFields[K] | undefined) => { if (v !== undefined && v !== null) f[k] = v }
  put('area', area(t)); const fl = floors(t); put('floor', fl.floor); put('floors', fl.floors); put('build', build(t)); put('heating', heating(t))
  put('price', rent(t)); put('deposit', deposit(t, f.price))
  const fee = new RegExp(String.raw`такса[^.\d\n;]{0,30}(?:вход|поддръжк|асансьор)[^.\d\n;]{0,16}(\d{1,3})(?:[.,]\d{1,2})?\s*${CUR}`).exec(t); const plus = new RegExp(String.raw`(?<!\d)(\d{1,3})\s*${CUR}\s*(?:за\s+|такса\s+)?(?:за\s+)?вход${R}`).exec(t)
  if (fee) put('fee', money(fee[1]!, fee[2])); else if (plus) put('fee', money(plus[1]!, plus[2]))
  put('furnished', /необзаведен|без мебели|без обзавеждане/.test(t) ? 'none' : /частично обзаведен|полуобзаведен/.test(t) ? 'part' : /обзаведен|мебелиран/.test(t) ? 'full' : undefined)
  const perks = PERK.filter(([, w]) => has(t, w)).map(([p]) => p); if (perks.length) f.perks = perks
  const pet = '(?:домашн[а-я]*\\s+)?(?:любим|животн|куче|котк)'
  put('pets', new RegExp(String.raw`без\s+${pet}|${pet}[а-я]*[^.\n]{0,14}(?:${L}не${R}|забранен)|${L}не\s+(?:се\s+)?(?:приема|допуска|разреша|жела)[^.\n]{0,22}${pet}`).test(t) ? 'no'
    : new RegExp(String.raw`${pet}[а-я]*[^.\n]{0,26}(?:може|${L}да${R}|разреш|допуск|добре дошл|позвол|приема)|(?:може|разреш|позвол|приема|допуска)[^.\n]{0,26}${pet}|pet[- ]?friendly`).test(t) ? 'yes' : undefined)
  put('smoking', /непушач|не се пуши|без пушене|пушенето[^.\n]{0,12}забранен/.test(t) ? false : /може да се пуши|пушенето е разрешено/.test(t) ? true : undefined)
  put('students', new RegExp(String.raw`без студенти|${L}не\s+(?:се\s+)?(?:дава|отдава|приема|е подходящ)[^.\n]{0,20}студент|студенти\s*:\s*не`).test(t) ? false : /студент/.test(t.replace(/студентски(?:я)? град/g, '')) ? true : undefined)
  put('registration', new RegExp(String.raw`без (?:адресна )?регистрация|регистрация[а-я]*\s*[:-]?\s*(?:не|няма)${R}|${L}не\s+(?:се\s+)?(?:дава|прави|разреш)[^.\n]{0,24}регистрац`).test(t) ? false : /адресна регистрация|адресна карта/.test(t) ? true : undefined)
  const people = new RegExp(String.raw`${L}(?:до|за|максимум|най-много)\s+(\d|един|двама|трима|четирима|петима|шестима)(?:\s*(?:души|човека|човек)|(?<=ма)(?![а-я]))`).exec(t); if (people) { const n = count(people[1]!); if (n >= 1 && n <= 12) f.max_people = n }
  const months = new RegExp(String.raw`(?:минимум|минимален срок|най-малко|не по-малко от|минимален период|срок(?:\s+на\s+(?:договора|наема))?)\s*:?\s*(?:за|от|на)?\s*(\d{1,2}|една|две|три|шест|девет|половин)\s*-?\s*(годин|месец)`).exec(t)
  if (months) { const n = count(months[1]!) * (months[2] === 'годин' ? 12 : 1); const near = [1, 3, 6, 9, 12, 24, 36].filter((x) => x <= Math.max(n, 1)).at(-1)!; f.min_months = near } else if (/дългосроч/.test(t)) f.min_months = 12
  put('free_from', free(t, now))
  const about = story(text); if (about) f.about = about
  return { fields: f, address: address(text) }
}

/** Разбраното с думи, за да го провери човекът с един поглед */
export function heard(f: Partial<ListingFields>): string {
  const x: (string | false | null | undefined)[] = [
    f.kind && KINDS[f.kind].one.toLowerCase(), f.district ?? f.city, f.area !== undefined && `${f.area} м²`,
    f.floor !== undefined && f.floor !== null && `етаж ${f.floor}${f.floors ? ` от ${f.floors}` : ''}`,
    f.price !== undefined && `наем ${eur(f.price)}`, f.deposit !== undefined && (f.deposit ? `депозит ${eur(f.deposit)}` : 'без депозит'),
    f.furnished && { full: 'обзаведено', part: 'частично обзаведено', none: 'необзаведено' }[f.furnished],
    f.heating && { tec: 'топли се от ТЕЦ', ac: 'топли се с климатик', electric: 'топли се на ток', gas: 'топли се на газ', wood: 'топли се с дърва или пелети', none: 'без отопление' }[f.heating],
    f.free_from && freeFrom(f.free_from).replace('Свободна', 'свободно'),
    f.registration !== undefined && (f.registration ? 'с адресна регистрация' : 'без адресна регистрация'),
  ]
  return x.filter(Boolean).join(', ')
}
/** Какво не пише в текста и трябва да се допълни на ръка */
export const missing = (f: Partial<ListingFields>): string[] => ([['kind', 'какво е жилището'], ['district', 'кварталът'], ['area', 'площта'], ['floor', 'етажът'], ['price', 'наемът']] as const).filter(([k]) => f[k] === undefined || f[k] === null).map(([, n]) => n)
