// Вестите от домофона. Всяка идва от едно известие в базата (public.notices) и казва само каквото човекът вече може да види на сайта.
import { SITE, type Letter } from './letters.ts'

type Home = { code: string; kind: string; city: string; district: string; price: number; area: number }
export type News = {
  id: number; to: string; stop: string | null; kind: string; body: string | null; ring: string | null; who: string | null; note: string | null
  card: { work?: string; people?: number; pets?: string; about?: string } | null; home: Home | null
  /** Само при „Получихме сигнала ти“: кое писмо от „Контакти“ потвърждаваме */
  letter?: string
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
  broker_words: 'в текста има думи на посредник', photo_twin: 'снимка се повтаря в обява на друг човек', too_cheap: 'цената е под 40% от средната за града',
  reported: 'трима или повече съседи са сигнализирали', hate_words: 'в текста има отказ заради произход или вяра',
}
const APPEAL = 'Не приемаш решението? До шест месеца ни пиши от „Контакти“ и ще погледнем пак, безплатно е. Можеш да се обърнеш и към съд или към орган за решаване на спорове извън съда.'

function one(n: News): Letter | null {
  const h = n.home; const who = n.who ?? 'Някой'; const talk = `${SITE}/domofon/${n.ring}`
  if (n.kind === 'letter') return { subject: 'Ново писмо от сайта', title: 'Ново писмо', text: ['Дойде през „Контакти“.'], quote: n.body ?? '', button: ['Отвори кутията', `${SITE}/domoupravitel`] }
  if (n.kind === 'proof') return { subject: 'Документ чака проверка', title: 'Документ за собственост', text: [h ? `Дойде документ от собственика на ${full(h)}.` : 'Собственик прати документ.', 'Файлът се трие веднага след решението ти.'], button: ['Прегледай', `${SITE}/domoupravitel`] }
  if (n.kind === 'proof_ok') return { subject: 'Вече си проверен собственик', title: 'Проверен собственик', text: ['Документът е наред. Табелката вече стои на обявите ти, а файлът е изтрит.'], button: ['Към профила', `${SITE}/az`] }
  if (n.kind === 'proof_no') return { subject: 'Документът не стигна за проверката', title: 'Документът не мина', text: ['Файлът е изтрит. Можеш да пратиш друг от профила си.'], quote: n.body ?? undefined, button: ['Към профила', `${SITE}/az`] }
  if (n.kind === 'ack') {
    const code = n.body?.match(/^\/o\/([a-z0-9]{6})$/i)?.[1]
    return { subject: 'Получихме сигнала ти', title: 'Сигналът е при нас', text: [code ? `За обява ${code.toUpperCase()}. Ще го прочете човек и ще ти пишем какво сме решили.` : 'Ще го прочете човек и ще ти пишем какво сме решили.'], small: 'Ако сигналът не е от теб, някой е сгрешил имейла си. Не прави нищо.' }
  }
  if (n.kind === 'banned') return { subject: 'Профилът ти във Вход Б е спрян', title: 'Профилът ти е спрян', text: ['Спряхме профила и обявите ти. Решението взе човек. Причината:'], quote: n.body ?? undefined, button: ['Пиши ни', `${SITE}/kontakti`], small: APPEAL }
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
    const why = (n.body ?? '').split(',').map((x) => WHY[x]).filter(Boolean).join(', ')
    return { subject: `Обявата ти чака преглед: ${brief(h)}`, title: 'Обявата ти чака преглед', text: [`Автоматична проверка скри обявата за ${full(h)}${why ? `: ${why}` : ''}.`, 'Ще я погледне човек. Ако причината е в текста, поправи го и я пусни пак.'], button: ['Към обявата', `${SITE}/az`], small: 'Мислиш, че проверката греши? Пиши ни от „Контакти“.' }
  }
  if (n.kind === 'review_no') return { subject: 'Обявата ти е спряна', title: 'Обявата ти е спряна', text: [`Спряхме обявата за ${full(h)}. Решението взе човек. Причината:`], quote: n.body ?? 'Обявата не отговаря на правилата.', button: ['Виж правилата', `${SITE}/pravila-za-sadarzhanie`], small: APPEAL }
  if (n.kind === 'report_yes') return { subject: 'Сигналът ти помогна', title: 'Спряхме я', text: [`Прегледахме сигнала ти и спряхме обявата за ${full(h)}. Благодарим, че каза на бабите.`], button: ['Към сайта', `${SITE}/tarsi`] }
  if (n.kind === 'report_no') return { subject: 'Погледнахме сигнала ти', title: 'Обявата остава', text: [`Прегледахме обявата за ${full(h)} и не намерихме нарушение.`], button: ['Пиши ни още', `${SITE}/kontakti?za=illegal&ot=/o/${h.code}`], small: APPEAL }
  if (n.kind === 'hold') return { subject: `Обява чака преглед: ${brief(h)}`, title: 'Обява чака преглед', text: [`${cap(full(h))}, ${eur(h.price)}, ${m2(h.area)}. Докато не я пуснеш, никой не я вижда.`], button: ['Прегледай', `${SITE}/domoupravitel`] }
  if (n.kind === 'report') return { subject: `Сигнал за обява: ${brief(h)}`, title: 'Някой каза на бабите', text: [`Има сигнал за ${full(h)}, ${eur(h.price)}.`], quote: n.body ?? undefined, button: ['Виж сигнала', `${SITE}/domoupravitel`] }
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
