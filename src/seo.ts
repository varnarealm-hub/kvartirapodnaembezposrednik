import type { Listing } from './api/types'
import { cityByName } from './data/cities'
import { FURNISHED, KINDS } from './data/dict'
import { RENTS } from './data/naemi'
import { QA } from './data/faq'
import type { DocSpec } from './lib/docs'
import type { Tip } from './lib/front'
import { SITE_URL } from './adres'
import { eur, floorText, freeFrom, num, pl } from './lib/format'
import type { Query } from './lib/parse'
import { PLACE, cityPath, listingUrl, queryPath } from './lib/slug'

/** Как изглеждаме отвън: заглавие в Google, описание, картинка при споделяне и данни за търсачките. */
export type Head = { path: string; title: string; description: string; image: string; alt: string; index: boolean; ld?: object[]; type?: 'article' }

export const BRAND = 'Вход Б'
/** Google реже заглавията към 60-ия знак, а името на сайта и без това пише над тях. Затова „Вход Б“ стои само където се събира. */
const end = (s: string) => (s.length + BRAND.length + 3 <= 60 ? `${s} | ${BRAND}` : s)
/** Дългото, ако се събира, иначе късото */
const fits = (long: string, short: string, max = 60) => (long.length <= max ? long : short)
const og = (name: string) => `/og/${name}.png`
export const absolute = (p: string) => (/^https?:/.test(p) ? p : SITE_URL + p)

const crumbs = (...c: [string, string][]) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: c.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absolute(path) })) })

export const homeHead = (): Head => ({
  path: '/', title: end('Квартири без посредник, под наем от собственик'), index: true, image: og('vhod-b'), alt: 'Шарен блок със светнали прозорци и надпис „Квартира направо от хазяина“',
  description: 'Квартири под наем без посредник в цяла България. Направо от собственика и без комисион. С безплатен договор за наем, протокол и наръчник.',
  ld: [
    { '@context': 'https://schema.org', '@type': 'Organization', name: BRAND, url: absolute('/'), logo: absolute('/icon-512.png'), slogan: 'Квартира направо от хазяина' },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND, alternateName: ['Vhod B', 'вход Б'], url: absolute('/'), inLanguage: 'bg', potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: absolute('/tarsi?kazano={search_term_string}') }, 'query-input': 'required name=search_term_string' } },
  ],
})

export const STATIC: Record<string, Omit<Head, 'path' | 'index'> & { index?: boolean }> = {
  '/tarsi': { title: end('Търси квартира под наем от собственик'), description: 'Напиши с думи какво търсиш, например „двустаен в Чайка до 550, с куче“. Всички обяви са направо от собственика.', image: og('vhod-b'), alt: 'Шарен блок със светнали прозорци', index: false },
  '/pusni': { title: end('Пусни безплатна обява за квартира под наем'), description: 'Обява за квартира под наем, безплатно и без агенция. Телефонът ти не се вижда, идват визитки и ти избираш на кого да отвориш. Договорът и афишът са готови.', image: og('pusni'), alt: 'Афиш „Давам квартира“ с лентички и QR код' },
  '/dogovor': { title: end('Договор за наем на апартамент: бланка в Word и PDF'), description: 'Договор за наем на апартамент с приемо-предавателен протокол. Попълваш го тук и го сваляш в Word или PDF, или взимаш празна бланка. Безплатно, без регистрация.', image: og('dogovor'), alt: 'Договор за наем с два подписа' },
  '/kak-raboti': { title: end('Как работи: квартира без посредник на стъпки'), description: 'Наемателят звъни на домофона и казва кой е, собственикът решава на кого да отвори. Как се пуска обява, как се уговаря оглед и как пазим от брокери.', image: og('vhod-b'), alt: 'Шарен блок със светнали прозорци' },
  '/za-hazyai': { title: end('Дай апартамент под наем без агенция и без комисион'), description: 'Безплатна обява за собственици. Телефонът ти не се вижда, идват визитки и ти избираш на кого да отвориш. С готов договор, протокол и афиш.', image: og('pusni'), alt: 'Афиш „Давам квартира“ с лентички и QR код' },
  '/za-nas': { title: end('За нас'), description: 'Защо направихме Вход Б, в какво вярваме и как проверяваме това, което пишем.', image: og('vhod-b'), alt: 'Вход Б' },
  '/kontakti': { title: end('Контакти'), description: 'Въпрос, грешка, подозрителна обява или идея. Пиши на Вход Б, чете го човек.', image: og('vhod-b'), alt: 'Вход Б' },
  '/pravila-za-sadarzhanie': { title: end('Правила за обявите'), description: 'Какво пускаме и какво не, как проверяваме, как се подава сигнал и какво следва.', image: og('vhod-b'), alt: 'Вход Б' },
  '/pravna-informaciya': { title: end('Правна информация'), description: 'Кой поддържа Вход Б, как се подава жалба и къде са условията, поверителността и правилата.', image: og('vhod-b'), alt: 'Вход Б' },
  '/biskvitki': { title: end('Бисквитки'), description: 'Нямаме рекламни и следящи бисквитки. Ето какво пази браузърът ти и как да го махнеш.', image: og('vhod-b'), alt: 'Вход Б' },
  '/dostapnost': { title: end('Достъпност'), description: 'Какво сме направили, за да се ползва сайтът без мишка, с екранен четец и с увеличен текст, и какво още не е наред.', image: og('vhod-b'), alt: 'Вход Б' },
  '/obshi-usloviya': { title: end('Общи условия'), description: 'Правилата на Вход Б: кой може да пуска обяви, какво пазим и какво не правим.', image: og('vhod-b'), alt: 'Вход Б' },
  '/politika-za-poveritelnost': { title: end('Поверителност'), description: 'Какви лични данни пази Вход Б, защо и колко време, кой ги вижда, как да си ги свалиш и как да изтриеш профила си с едно копче.', image: og('vhod-b'), alt: 'Вход Б' },
  '/kalkulatori/danak-naem': { title: end('Калкулатор данък наем 2026: колко и до кога'), description: 'Въвеждаш наема и виждаш данъка по тримесечия, сроковете и колко ти остава. За хора, които дават жилище под наем. Безплатно.', image: og('danak'), alt: 'Калкулатор с число 9%' },
  '/kalkulatori/naem': { title: end('Калкулатор наем: колко струва апартамент под наем'), description: 'Избираш град, стаи и площ и виждаш обичайния наем. За хазяи, които се чудят колко да поискат, и за наематели, които се чудят дали не е много.', image: og('naemi'), alt: 'Блокове с различни цени' },
  '/domofon': { title: end('Домофон'), description: 'Твоите звънения, разговори и огледи.', image: og('vhod-b'), alt: 'Вход Б', index: false },
  '/lyubimi': { title: end('Любими'), description: 'Запазените ти квартири и търсения.', image: og('vhod-b'), alt: 'Вход Б', index: false },
  '/az': { title: end('Моят профил'), description: 'Обявите ти, визитката ти и настройките.', image: og('vhod-b'), alt: 'Вход Б', index: false },
  '/domoupravitel': { title: end('Домоуправител'), description: 'Преглед на обявите и сигналите.', image: og('vhod-b'), alt: 'Вход Б', index: false },
}
const DOCS_TRAIL: [string, string] = ['Документи и бланки', '/dokumenti']
/** Името на страницата в пътечката, която Google показва над резултата */
const NAMES: Record<string, string> = { '/pusni': 'Пусни обява', '/dogovor': 'Договор за наем', '/kak-raboti': 'Как работи', '/za-hazyai': 'За хазяи', '/za-nas': 'За нас', '/kontakti': 'Контакти', '/kalkulatori/danak-naem': 'Данък наем', '/kalkulatori/naem': 'Колко струва наемът' }
export const staticHead = (path: string): Head => ({
  index: true, ...(STATIC[path] ?? { title: end('Сбъркал си входа'), description: 'Тук няма такава страница.', image: og('vhod-b'), alt: 'Вход Б', index: false }), path,
  ...(NAMES[path] ? { ld: [crumbs([BRAND, '/'], ...(/^\/(dogovor|kalkulatori)/.test(path) ? [DOCS_TRAIL] : []), [NAMES[path], path])] } : {}),
})

const page = (path: string, title: string, description: string, image: string, alt: string, ...trail: [string, string][]): Head => ({ path, title: end(title), description, image: og(image), alt, index: true, ld: [crumbs([BRAND, '/'], ...trail)] })
export const guideHead = () => page('/saveti', 'Наръчник за наематели и хазяи: договор, депозит, данък', 'Кратки статии за квартири под наем: комисион, депозит, договор, предизвестие, данък, адресна регистрация, измами и квартали. С източници и дата на проверка.', 'narachnik', 'Табло с бележки', ['Наръчник', '/saveti'])
export const tipHead = (t: Tip): Head => {
  const path = `/saveti/${t.slug}`
  return { path, title: end(t.seo), description: t.description, image: og(`saveti/${t.slug}`), alt: t.title, index: true, type: 'article', ld: [
    { '@context': 'https://schema.org', '@type': 'Article', headline: t.title.slice(0, 110), description: t.description, inLanguage: 'bg', datePublished: t.published, dateModified: t.checked > t.published ? t.checked : t.published, image: absolute(og(`saveti/${t.slug}`)), mainEntityOfPage: absolute(path), author: { '@type': 'Organization', name: BRAND, url: absolute('/za-nas') }, publisher: { '@type': 'Organization', name: BRAND, logo: { '@type': 'ImageObject', url: absolute('/icon-512.png') } }, citation: t.sources.map((x) => x.url) },
    crumbs([BRAND, '/'], ['Наръчник', '/saveti'], [t.title, path]),
  ] }
}
export const docsHead = () => page('/dokumenti', 'Бланки за наем в Word и PDF: договор, протокол, анекс', 'Безплатни бланки за квартира под наем: договор, приемо-предавателен протокол, предизвестие, анекс и разписка. Попълваш ги тук или ги сваляш в Word и PDF.', 'dokumenti', 'Договор за наем и химикалка', DOCS_TRAIL)
export const docHead = (d: DocSpec) => page(`/dokumenti/${d.slug}`, d.seo, d.description, `dokumenti/${d.slug}`, d.title, DOCS_TRAIL, [d.title, `/dokumenti/${d.slug}`])
export const rentsHead = () => page('/naemi', 'Наеми в София, Варна, Пловдив и още 23 града: цени', 'Колко струва наемът на едностаен, двустаен и тристаен апартамент по градове и на квадратен метър. Числа от обявите към 25 декември 2026 г.', 'naemi', 'Блокове с различни цени', ['Наеми по градове', '/naemi'])
export const placesHead = () => page(PLACE, 'Квартири без посредник по градове: 82 града', 'Избери град и виж квартири под наем без посредник, обичайния наем и кварталите. София, Варна, Пловдив, Бургас, Русе и още 77 града.', 'gradove', 'Пощенски кутии с имена на градове', ['Квартири без посредник', PLACE])
export const faqHead = (): Head => {
  const h = page('/faq', 'Въпроси и отговори за квартири без посредник', 'Има ли комисион, кой вижда телефона ми, колко се плаща първия ден, как познавате брокерите и как да изтрия профила си.', 'vhod-b', 'Вход Б', ['Въпроси', '/faq'])
  return { ...h, ld: [...h.ld!, { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: Object.values(QA).flat().map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] }
}

/** „Двустайни в Чайка, Варна“ */
export function listName(q: Query) {
  const what = q.kinds?.length === 1 ? KINDS[q.kinds[0]!].many : 'Квартири'
  const c = cityByName(q.city)
  const where = q.districts?.length === 1 ? ` в ${q.districts[0]}${c ? `, ${c.name}` : ''}` : c ? ` ${c.prep} ${c.name}` : ' в България'
  return what + where
}
export function listHead(q: Query, count?: number): Head {
  const path = queryPath(q)
  const c = cityByName(q.city)
  const what = q.kinds?.length === 1 ? KINDS[q.kinds[0]!].many : 'Квартири'
  const rest = listName(q).slice(what.length)
  const kind = q.kinds?.length === 1 ? q.kinds[0]! : null
  // „двустайни апартаменти“, но „стаи“, „мезонети“ и „къщи“ си остават сами
  const wide = !kind ? 'Квартири' : ['studio', 'two', 'three'].includes(kind) ? `${what} апартаменти` : kind === 'four' ? 'Четиристайни апартаменти' : what
  const r = q.city ? RENTS[q.city] : undefined
  const clean = !path.includes('?')
  const top = !!c && path === cityPath(c.slug)
  const said = `${top ? 'Квартири и апартаменти' : wide} под наем${rest} от собственик, без посредник и комисион.${count ? ` Сега ${count === 1 ? 'свети един прозорец' : `светят ${count} прозореца`}.` : ''}${r ? ` ${r.two ? `Двустаен е около ${r.two} €` : `Обичайният наем е ${String(r.m2).replace('.', ',')} € на м²`}.` : ''}`
  return {
    // квартал или вид без обяви не се дава на Google: празна страница не помага на никого. Градът има какво да каже и сам.
    path, index: clean && (top || !!count), image: og(c?.slug ?? 'vhod-b'), alt: c ? `Квартири без посредник ${c.prep} ${c.name}` : 'Шарен блок със светнали прозорци',
    title: end(top ? fits(`Квартири под наем${rest} без посредник, от собственик`, `Квартири${rest} без посредник, от собственик`) : `${wide} под наем${rest} от собственик`),
    description: fits(`${said} Виж цените, кварталите и какво да питаш на огледа.`, `${said} Виж цените и кварталите.`, 160),
    ld: c && clean ? [crumbs([BRAND, '/'], ['Квартири без посредник', PLACE], [`${c.name}`, cityPath(c.slug)], ...(top ? [] : [[listName(q), path] as [string, string]]))] : undefined,
  }
}

export function listingHead(l: Listing): Head {
  const name = `${KINDS[l.kind].one} в ${l.district}, ${l.city}`
  const c = cityByName(l.city)
  const path = listingUrl(l)
  const photo = l.photos[0]?.url
  const facts = [`${num(l.area)} м²`, floorText(l.floor, l.floors)?.toLowerCase(), FURNISHED[l.furnished].toLowerCase(), freeFrom(l.free_from).toLowerCase()].filter(Boolean).join(', ')
  return {
    path, index: !l.example && l.status === 'active' && l.review === 'ok',
    title: end(`${name}, ${eur(l.price)} на месец`),
    description: `${l.title ? `${l.title}. ` : ''}${facts}. Направо от собственика, без комисион.`.slice(0, 200),
    image: photo ?? og(c?.slug ?? 'vhod-b'), alt: photo ? name : `Квартири без посредник ${c ? `${c.prep} ${c.name}` : ''}`.trim(),
    ld: l.example ? undefined : [
      { '@context': 'https://schema.org', '@type': 'RealEstateListing', name, url: absolute(path), datePosted: (l.published_at ?? l.created_at).slice(0, 10), image: l.photos.map((p) => p.url).filter(Boolean), description: l.about || undefined,
        about: { '@type': l.kind === 'house' ? 'House' : l.kind === 'room' ? 'Room' : 'Apartment', floorSize: { '@type': 'QuantitativeValue', value: l.area, unitCode: 'MTK' }, floorLevel: l.floor ?? undefined, address: { '@type': 'PostalAddress', addressLocality: l.city, addressRegion: l.district, addressCountry: 'BG' } },
        offers: { '@type': 'Offer', businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut', price: l.price, priceCurrency: 'EUR', availability: 'https://schema.org/InStock', availabilityStarts: l.free_from, priceSpecification: { '@type': 'UnitPriceSpecification', price: l.price, priceCurrency: 'EUR', unitCode: 'MON' } } },
      crumbs([BRAND, '/'], [`Квартири ${c?.prep ?? 'в'} ${l.city}`, c ? cityPath(c.slug) : '/tarsi'], [name, path]),
    ],
  }
}

/** Слага заглавието и картинката в <head>, докато човекът обикаля сайта */
export function applyHead(h: Head) {
  document.title = h.title
  const meta = (attr: 'name' | 'property', key: string, content: string | null) => {
    let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
    if (content === null) return el?.remove()
    if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.append(el) }
    el.content = content
  }
  const url = absolute(h.path)
  let link = document.head.querySelector<HTMLLinkElement>('link[rel=canonical]')
  if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.append(link) }
  link.href = url
  meta('name', 'description', h.description); meta('name', 'robots', h.index ? null : 'noindex,follow')
  meta('property', 'og:type', h.type ?? 'website'); meta('property', 'og:title', h.title); meta('property', 'og:description', h.description); meta('property', 'og:url', url); meta('property', 'og:image', absolute(h.image)); meta('property', 'og:image:alt', h.alt)
  document.head.querySelectorAll('script[type="application/ld+json"]').forEach((x) => x.remove())
  for (const x of h.ld ?? []) { const s = document.createElement('script'); s.type = 'application/ld+json'; s.textContent = JSON.stringify(x); document.head.append(s) }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Същото, но като текст за готовите страници */
export function headHtml(h: Head) {
  const url = absolute(h.path); const img = absolute(h.image)
  const own = h.image.startsWith('/og/')
  return [
    `<title>${esc(h.title)}</title>`,
    `<meta name="description" content="${esc(h.description)}">`,
    h.index ? '' : '<meta name="robots" content="noindex,follow">',
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="${h.type ?? 'website'}">`, `<meta property="og:site_name" content="${BRAND}">`, `<meta property="og:locale" content="bg_BG">`,
    `<meta property="og:title" content="${esc(h.title)}">`, `<meta property="og:description" content="${esc(h.description)}">`, `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(img)}">`, own ? '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' : '', `<meta property="og:image:alt" content="${esc(h.alt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    ...(h.ld ?? []).map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`),
  ].filter(Boolean).join('\n')
}
export const countText = (n: number) => pl(n, 'квартира', 'квартири')
