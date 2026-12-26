// Вестите от домофона. Всяка идва от едно известие в базата (public.notices) и казва само каквото човекът вече може да види на сайта.
import { SITE, type Letter } from './letters.ts'

type Home = { code: string; kind: string; city: string; district: string; price: number; area: number }
export type News = {
  id: number; to: string; stop: string | null; kind: string; body: string | null; ring: string | null; who: string | null; note: string | null
  card: { work?: string; people?: number; pets?: string; about?: string } | null; home: Home | null
  /** Само при „Получихме сигнала ти“: кое писмо от „Контакти“ потвърждаваме */
  letter?: string
  /** Решението го е взела програма. Законът иска да го кажем. */
  auto?: boolean | null
  /** Само в писмата до домоуправителя: отваря решението за тази обява, без вход */
  key?: string | null
}

const KIND: Record<string, string> = { room: 'стая', studio: 'едностаен', two: 'двустаен', three: 'тристаен', four: 'четиристаен', maison: 'мезонет', house: 'къща' }
const where = (d: string) => (d === 'Център' ? 'в центъра' : `${/^[вф]/i.test(d) ? 'във' : 'в'} ${d}`)
const brief = (h: Home) => `${KIND[h.kind] ?? 'жилище'} ${where(h.district)}`
const full = (h: Home) => `${brief(h)}, ${h.city}`
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** От базата идва „28.12 18:00“ */
const at = (s: string | null) => (s ?? '').replace(' ', ' в ')
/** Числото и мярката не се разделят на два реда */
const eur = (n: number) => `${String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}\u00a0€`
const m2 = (n: number) => `${n}\u00a0м²`
const more = (h: Home | null): [string, string] => ['Виж другите', h ? `${SITE}/tarsi?kazano=${encodeURIComponent(`${KIND[h.kind] ?? ''} ${h.city}`.trim())}` : `${SITE}/tarsi`]

/** Същите причини като FLAGS в src/data/dict.ts */
export const WHY: Record<string, string> = {
  fee_words: 'в текста се иска комисион или платен оглед', scam_words: 'в текста се искат пари преди оглед', hate_words: 'в текста има отказ заради произход или вяра', bad_word: 'в текста има забранен израз',
  photo_twin: 'снимка се повтаря в обява на друг човек', banned_phone: 'телефонът е на спрян профил', too_many_flats: 'един човек предлага прекалено много жилища',
  said_rented: 'няколко души казаха, че вече е отдадена', said_price: 'няколко души казаха, че цената е друга',
  broker_words: 'в текста има дума като от агенция', agency_name: 'името на профила прилича на фирма', agency_mail: 'имейлът на профила прилича на агенция', many_flats: 'един човек предлага повече жилища от обичайното',
  reported: 'няколко души са сигнализирали', too_cheap: 'цената е много под обичайната за града', same_address: 'същият адрес стои и в обява на друг човек', copy_text: 'същият текст стои и в обява на друг човек',
  // тези ги получава само домоуправителят
  before: 'първо искаше комисион или пари преди оглед, после махна думата', met_broker: 'наемател каза, че на огледа го е посрещнал брокер', rang_broker: 'собственик каза, че му звъни като брокер',
}
/** Защо някой е казал на бабите. Същите като REASONS в src/data/dict.ts. */
export const SIGNAL: Record<string, string> = { broker: 'това е брокер или агенция', fake: 'обявата е измислена', rented: 'вече е отдадена', price: 'цената е друга', scam: 'искат пари преди оглед', other: 'друго' }
/** „broker_words: агенция, photo_twin“ става „в текста има дума като от агенция: „агенция“; снимка се повтаря…“ */
export const reasons = (note: string | null) => (note ?? '').split(/, (?=[a-z_]+(?::|,|$))/).map((x) => { const [, k = '', w] = /^([a-z_]+)(?:: (.+))?$/s.exec(x) ?? []; return WHY[k] ? WHY[k] + (w && !/^\d+$/.test(w) ? `: „${w}“` : '') : '' }).filter(Boolean)
/** За тези само питаме „Жилището твое ли е?“. Същите като ASK в src/data/dict.ts. */
export const ASKED = ['broker_words', 'agency_name', 'agency_mail', 'many_flats']
const APPEAL = 'Не приемаш решението? До шест месеца ни пиши от „Контакти“ и ще погледне човек, безплатно е. Можеш да се обърнеш и към съд или към орган за решаване на спорове извън съда.'
/** Какво е пипнал домоуправителят в чужда обява. Същите думи като в дневника (src/desk/words.ts). */
export const FIELD: Record<string, string> = {
  kind: 'вид', city: 'град', district: 'квартал', title: 'заглавие', about: 'описание', area: 'площ', floor: 'етаж', floors: 'етажи', build: 'строителство', price: 'наем', deposit: 'депозит', fee: 'такса вход', bills_summer: 'летни сметки', bills_winter: 'зимни сметки',
  heating: 'отопление', furnished: 'обзавеждане', perks: 'екстри', pets: 'любимци', smoking: 'пушене', students: 'студенти', registration: 'адресна регистрация', max_people: 'брой хора', min_months: 'най-малко за', free_from: 'свободна от', energy_class: 'енергиен клас', energy_kwh: 'разход на енергия',
  rented: 'отбелязана е като отдадена', paused: 'приспана е', draft: 'върната е в чернови',
}
const pl = (n: number, a: string, b: string) => `${String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}\u00a0${n === 1 ? a : b}`

/** Седмицата в няколко изречения. Числата идват готови от базата. */
function digest(body: string | null): Letter {
  let d: Record<string, number> = {}
  try { d = JSON.parse(body ?? '{}') } catch { /* отчет без числа */ }
  const n = (k: string) => Number(d[k]) || 0
  const did = [n('refused') && `не пусна ${pl(n('refused'), 'обява', 'обяви')}`, n('stopped') && `свали ${pl(n('stopped'), 'обява', 'обяви')}`, n('banned') && `спря ${pl(n('banned'), 'профил', 'профила')}`].filter(Boolean)
  return {
    subject: 'Седмицата във Вход Б', title: 'Седмицата във входа',
    text: [
      `Нови хора: ${n('people')}. Общо: ${n('all')}.`, `Нови обяви: ${n('new')}. Светят сега: ${n('live')}. Отдадени тази седмица: ${n('rented')}.`, `Звънения: ${n('rings')}. Отворени врати: ${n('open')}. Огледи: ${n('seen')}.`,
      did.length ? `Сайтът сам ${did.join(', ').replace(/, ([^,]*)$/, ' и $1')}. Причините са в дневника и всичко може да се върне.` : 'Сайтът не е спирал нищо.',
      n('letters') ? `От теб се чака отговор на ${pl(n('letters'), 'писмо', 'писма')}.` : 'От теб не се чака нищо.',
    ],
    button: ['Отвори пулта', `${SITE}/domoupravitel${n('letters') ? '?t=pisma' : ''}`], small: 'Колко често идва това писмо се сменя от „Правила“ в пулта.',
  }
}

function one(n: News): Letter | null {
  const h = n.home; const who = n.who ?? 'Някой'; const talk = `${SITE}/domofon/${n.ring}`
  if (n.kind === 'letter') return { subject: 'Ново писмо от сайта', title: 'Ново писмо', text: ['Дойде през „Контакти“.'], quote: n.body ?? '', button: ['Отвори кутията', `${SITE}/domoupravitel?t=pisma`], small: 'Сигнал за незаконно съдържание се гледа възможно най-скоро, а на въпрос за лични данни се отговаря до един месец. Затова тези писма идват веднага.' }
  if (n.kind === 'digest') return digest(n.body)
  if (n.kind === 'doubt_man') {
    const [id = '', name = 'човек', ...rest] = (n.body ?? '').split(';'); const why = rest.join(';')
    const banned = /^banned: ([\s\S]+)$/.exec(why)?.[1]
    return { subject: banned ? `Сайтът спря профила на ${name}` : `Съмнение за ${name}`, title: banned ? 'Сайтът спря профил' : 'Съмнение за човек', text: banned ? [`${name}. Обявите от този профил също са скрити.`] : [`${cap(reasons(why)[0] ?? 'има съмнение')}. Става дума за ${name}, а звънецът вече е прибран.`], quote: banned, button: ['Виж и реши', `${SITE}/domoupravitel?t=hora&chovek=${id}`], small: banned ? 'Ако е грешка, оттам връщаш профила с едно натискане. Пита за вход.' : 'Ако всичко е наред, не прави нищо. Копчето пита за вход.' }
  }
  if (n.kind === 'removed') return { subject: 'Обявата ти е изтрита', title: 'Обявата ти е изтрита', text: ['Изтрихме твоя обява. Решението взе човек. Коя и защо:'], quote: n.body ?? undefined, button: ['Виж правилата', `${SITE}/pravila-za-sadarzhanie`], small: APPEAL }
  if (n.kind === 'proof') return { subject: 'Документ чака проверка', title: 'Документ за собственост', text: [h ? `Дойде документ от собственика на ${full(h)}.` : 'Собственик прати документ.', 'Файлът се трие веднага след решението ти.'], button: ['Прегледай', `${SITE}/domoupravitel?t=pisma`] }
  if (n.kind === 'proof_ok') return { subject: 'Вече си проверен собственик', title: 'Проверен собственик', text: ['Документът е наред. Табелката вече стои на обявите ти, а файлът е изтрит.'], button: ['Към профила', `${SITE}/az`] }
  if (n.kind === 'proof_no') return { subject: 'Документът не стигна за проверката', title: 'Документът не мина', text: ['Файлът е изтрит. Можеш да пратиш друг от профила си.'], quote: n.body ?? undefined, button: ['Към профила', `${SITE}/az`] }
  if (n.kind === 'ack') {
    const code = n.body?.match(/^\/o\/([a-z0-9]{6})$/i)?.[1]
    return { subject: 'Получихме сигнала ти', title: 'Сигналът е при нас', text: [code ? `За обява ${code.toUpperCase()}. Ще го прочете човек и ще ти пишем какво сме решили.` : 'Ще го прочете човек и ще ти пишем какво сме решили.'], small: 'Ако сигналът не е от теб, някой е сгрешил имейла си. Не прави нищо.' }
  }
  if (n.kind === 'banned') return n.auto
    ? { subject: 'Профилът ти във Вход Б е спрян', title: 'Профилът ти е спрян', text: ['Профилът и обявите ти са спрени. Решението взе програма, по това, което са отговорили други хора в сайта. Причината:'], quote: n.body ?? undefined, button: ['Виж и възрази', `${SITE}/az`], small: `Ако има грешка, връщаш профила си веднъж с едно натискане. ${APPEAL}` }
    : { subject: 'Профилът ти във Вход Б е спрян', title: 'Профилът ти е спрян', text: ['Спряхме профила и обявите ти. Решението взе човек. Причината:'], quote: n.body ?? undefined, button: ['Пиши ни', `${SITE}/kontakti`], small: APPEAL }
  if (n.kind === 'unbanned') return { subject: 'Профилът ти пак е отворен', title: 'Профилът ти пак е отворен', text: ['Погледнахме решението още веднъж и върнахме профила ти, заедно с обявите, които бяха спрени с него. Извинявай за чакането.'], button: ['Моите обяви', `${SITE}/az`] }
  if (n.kind === 'message') return { subject: `${who} ти писа`, title: `${who} ти писа`, text: [h ? `За ${full(h)}.` : ''].filter(Boolean), quote: n.note ?? n.body ?? undefined, button: ['Отговори', talk], small: 'Отговаря се от копчето. Писма до този адрес никой не чете.' }
  if (!h) return null
  if (n.kind === 'ring') {
    const c = n.card ?? {}
    const facts = [c.work, c.people === 1 ? 'Сам човек' : c.people ? `Ще живеят ${c.people} души` : '', c.pets || 'Без домашни любимци'].filter(Boolean).join('. ')
    return { subject: `${who} звъни за ${brief(h)}`, title: `${who} звъни`, text: [`За ${full(h)}, ${eur(h.price)} на месец.`, `${facts}.`], quote: n.note ?? c.about ?? undefined, button: ['Виж кой е', talk], small: 'Номерът ти не се вижда, докато не отвориш. Звънецът чака три дни.' }
  }
  if (n.kind === 'opened') return { subject: `${who} ти отвори`, title: 'Отвориха ти', text: [`${who} отвори за ${full(h)}. Вече виждаш телефона и адреса и си избираш час за оглед.`], quote: n.note ?? undefined, button: ['Към разговора', talk], small: 'Не давай пари преди оглед и подпис.' }
  if (n.kind === 'declined') return { subject: `Този път не: ${brief(h)}`, title: 'Този път не', text: [`Собственикът избра друг човек за ${full(h)}. Не го приемай лично, има и други прозорци.`], button: more(h) }
  if (n.kind === 'ring_expired') return { subject: `Никой не отвори: ${brief(h)}`, title: 'Никой не отвори', text: [`Три дни никой не отговори за ${full(h)}, затова прибрахме звънеца.`], button: more(h) }
  if (n.kind === 'rented') return { subject: `Вече има наемател: ${brief(h)}`, title: 'Вече има наемател', text: [`Намери се човек за ${full(h)}. Казваме ти веднага, за да не чакаш.`], button: more(h) }
  if (n.kind === 'viewing') return { subject: `Оглед на ${at(n.body)}`, title: `Оглед на ${at(n.body)}`, text: [`${who} си запази този час за ${full(h)}.`, 'Ако не можеш, отмени го навреме от разговора.'], button: ['Към разговора', talk] }
  if (n.kind === 'viewing_off') return { subject: `Огледът на ${at(n.body)} отпада`, title: 'Огледът отпада', text: [`${who} отмени огледа на ${at(n.body)} за ${full(h)}.`], button: ['Към разговора', talk] }
  if (n.kind === 'viewing_soon') return { subject: `Днес в ${n.body} имаш оглед`, title: `Днес в ${n.body}`, text: [`Оглед с ${who} за ${full(h)}. Адресът и телефонът са в разговора.`], button: ['Към разговора', talk] }
  if (n.kind === 'still_free') return { subject: `Още ли е свободно? ${cap(full(h))}`, title: 'Още ли е свободно?', text: [`Потвърди обявата си за ${full(h)}. Ако мълчиш, след няколко дни слиза сама, за да не звънят хората напразно.`], button: ['Потвърди', `${SITE}/az`] }
  if (n.kind === 'slept') return { subject: 'Обявата ти заспа', title: 'Обявата ти заспа', text: [`21 дни никой не потвърди обявата за ${full(h)}, и тя вече не се вижда. Ако още е свободно, събуди я с едно натискане.`], button: ['Събуди я', `${SITE}/az`] }
  if (n.kind === 'review_ok') return { subject: 'Обявата ти свети', title: 'Обявата ти свети', text: [`Прегледахме обявата за ${full(h)}. Всичко е наред и хората вече я виждат.`], button: ['Виж я', `${SITE}/o/${h.code}`] }
  if (n.kind === 'held') {
    const flags = (n.body ?? '').split(',').filter((x) => WHY[x])
    const why = flags.map((x) => WHY[x]).join(', ')
    if (flags.length && flags.every((x) => ASKED.includes(x))) return { subject: `Жилището твое ли е? ${cap(brief(h))}`, title: 'Жилището твое ли е?', text: [`Програма забеляза нещо в обявата за ${full(h)}: ${why}. Тук обяви пускат само собственици, затова питаме.`, 'Дотогава обявата не се вижда. Отговаряш с едно натискане и пак свети.'], button: ['Отговори', `${SITE}/az`], small: 'Имаш пълномощно от собственика? И това е отговор.' }
    return { subject: `Обявата ти е скрита: ${brief(h)}`, title: 'Обявата ти е скрита', text: [`Автоматична проверка скри обявата за ${full(h)}${why ? `: ${why}` : ''}.`, 'Поправи я и я пусни пак. Светва веднага, без да чакаш човек.'], button: ['Виж какво да поправиш', `${SITE}/az`], small: 'Мислиш, че проверката греши? Пиши ни от „Контакти“ и ще погледне човек.' }
  }
  if (n.kind === 'review_no') return n.auto
    ? { subject: 'Обявата ти е спряна', title: 'Обявата ти е спряна', text: [`Обявата за ${full(h)} е спряна. Решението взе програма, след като различни хора съобщиха за нея. Причината:`], quote: n.body ?? 'Обявата не отговаря на правилата.', button: ['Към обявата', `${SITE}/az`], small: `Ако има грешка, от „Моите обяви“ виждаш как да я върнеш. ${APPEAL}` }
    : { subject: 'Обявата ти е спряна', title: 'Обявата ти е спряна', text: [`Спряхме обявата за ${full(h)}. Решението взе човек. Причината:`], quote: n.body ?? 'Обявата не отговаря на правилата.', button: ['Виж правилата', `${SITE}/pravila-za-sadarzhanie`], small: APPEAL }
  if (n.kind === 'edited') { const what = (n.body ?? '').split(/,\s*/).map((x) => FIELD[x]).filter(Boolean).join(', '); return { subject: 'Поправка в обявата ти', title: 'Поправка в обявата ти', text: [`Домоуправителят промени обявата за ${full(h)}${what ? `: ${what}` : ''}.`, 'Виж дали всичко е вярно. Ако не е, смени го или ни пиши.'], button: ['Към обявата', `${SITE}/az`] } }
  if (n.kind === 'how_was') return { subject: `Кой те посрещна? ${cap(brief(h))}`, title: 'Кой те посрещна?', text: [`Имаше оглед за ${full(h)}, при ${who}. Кажи ни с едно натискане: собственик, брокер или никой не дойде.`, 'Така следващият ще знае на кого звъни.'], button: ['Отговори', talk], small: 'Отговорът ти не се показва на другата страна.' }
  if (n.kind === 'report_yes') return { subject: 'Сигналът ти помогна', title: 'Спряхме я', text: [`Обявата за ${full(h)} вече не се вижда. Благодарим, че каза на бабите.`], button: ['Към сайта', `${SITE}/tarsi`] }
  if (n.kind === 'report_no') return { subject: 'Погледнахме сигнала ти', title: 'Обявата остава', text: [`Прегледахме обявата за ${full(h)} и не намерихме нарушение.`], button: ['Пиши ни още', `${SITE}/kontakti?za=illegal&ot=/o/${h.code}`], small: APPEAL }
  if (n.kind === 'hold') return { subject: `Обява чака преглед: ${brief(h)}`, title: 'Обява чака преглед', text: [`${cap(full(h))}, ${eur(h.price)}, ${m2(h.area)}. Докато не я пуснеш, никой не я вижда.`], button: ['Прегледай', `${SITE}/domoupravitel?t=obyavi`] }
  const from = n.who ? ` Пусна я ${n.who}.` : ''
  const decide = n.key ? `${SITE}/domoupravitel?klyuch=${n.key}` : `${SITE}/domoupravitel?t=dnevnik&vid=asked`
  if (n.kind === 'report') {
    const [, k = '', said] = /^([a-z]+)(?:: ([\s\S]+))?$/.exec(n.body ?? '') ?? []
    return { subject: `Сигнал: ${brief(h)}`, title: 'Някой каза на бабите', text: [`За ${full(h)}, ${eur(h.price)}.${from}`, SIGNAL[k] ? `Причината: ${SIGNAL[k]}.` : '', 'Обявата още свети. Съберат ли се още сигнали от различни хора, слиза сама.'].filter(Boolean), quote: said ?? (SIGNAL[k] ? undefined : n.body ?? undefined), button: ['Виж и реши', decide], small: 'Ако всичко е наред, не прави нищо.' }
  }
  if (n.kind === 'doubt') return { subject: `Съмнение: ${brief(h)}, ${eur(h.price)}`, title: 'Виж тази обява', text: [`${cap(full(h))}, ${eur(h.price)}.${from} Обявата свети, нищо не е спряно.`, `Какво прави впечатление: ${reasons(n.body).join('; ') || 'има съмнение'}.`], quote: n.note ?? undefined, button: ['Виж и реши', decide], small: 'Ако всичко е наред, не прави нищо. Копчето работи без вход, затова не препращай писмото.' }
  if (n.kind === 'auto_stop') return { subject: `Сайтът спря обява: ${brief(h)}`, title: 'Сайтът спря обява', text: [`${cap(full(h))}, ${eur(h.price)}.${from} Причината:`], quote: n.body ?? undefined, button: ['Виж я', decide], small: 'Ако е грешка, оттам я връщаш с едно натискане. Копчето работи без вход, затова не препращай писмото.' }
  if (n.kind === 'match') return { subject: `Светна нова: ${full(h)}, ${eur(h.price)}`, title: 'Светна нов прозорец', text: [`${cap(full(h))}, ${m2(h.area)}, ${eur(h.price)} на месец.`, `Пишем ти, защото пазиш търсенето „${n.body}“.`], button: ['Виж я', `${SITE}/o/${h.code}`] }
  return null
}

/** Хората пишат каквото си искат, а писмото носи нашето име. Затова чужди линкове не минават през пощата: стоят само в сайта. */
const LINK = /(?<![@\w.-])(?:https?:\/\/\S+|www\.\S+|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/\S*)?)/gi
const clean = (s: string) => s.replace(LINK, '[линк]')
const tidy = (l: Letter): Letter => ({ ...l, subject: clean(l.subject).replace(/\s+/g, ' '), title: clean(l.title), text: l.text.map(clean), quote: l.quote && clean(l.quote) })

export type Out = { ids: number[]; acks: string[]; to: string; letter: Letter }
/** Няколко нови квартири за един човек идват в едно писмо */
export function newsLetters(all: News[]): Out[] {
  const out: Out[] = []
  const fresh = new Map<string, News[]>()
  for (const n of all) {
    if (n.kind === 'match' && n.home) { fresh.set(n.to, [...(fresh.get(n.to) ?? []), n]); continue }
    const letter = one(n)
    if (letter) out.push({ ids: n.letter ? [] : [n.id], acks: n.letter ? [n.letter] : [], to: n.to, letter: { ...tidy(letter), stop: n.stop ?? undefined } })
  }
  for (const [to, list] of fresh) {
    const letter: Letter = list.length === 1 ? one(list[0]!)! : {
      subject: `Светнаха ${list.length} нови квартири`, title: `Светнаха ${list.length} нови прозореца`, text: ['По търсенията, които пазиш:'],
      links: list.slice(0, 10).map((n) => [`${cap(full(n.home!))}, ${m2(n.home!.area)}, ${eur(n.home!.price)}`, `${SITE}/o/${n.home!.code}`]), button: ['Виж всички', `${SITE}/lyubimi`],
    }
    out.push({ ids: list.map((n) => n.id), acks: [], to, letter: { ...tidy(letter), stop: list[0]!.stop ?? undefined } })
  }
  return out
}
