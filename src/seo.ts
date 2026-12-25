import type { Listing } from './api/types'
import { cityByName } from './data/cities'
import { FURNISHED, KINDS } from './data/dict'
import { CITY_M2 } from './lib/cost'
import { eur, floorText, freeFrom, num, pl } from './lib/format'
import type { Query } from './lib/parse'
import { listingUrl, queryPath } from './lib/slug'

/** Как изглеждаме отвън: заглавие в Google, описание, картинка при споделяне и данни за търсачките. */
export type Head = { path: string; title: string; description: string; image: string; alt: string; index: boolean; ld?: object[] }

export const BRAND = 'Вход Б'
const end = (s: string) => `${s} | ${BRAND}`
const og = (name: string) => `/og/${name}.png`
/** Адресът на сайта без наклонена черта накрая */
export const site = () => (import.meta.env.VITE_SITE_URL || (typeof location === 'undefined' ? '' : location.origin + import.meta.env.BASE_URL)).replace(/\/$/, '')
export const absolute = (p: string) => (/^https?:/.test(p) ? p : site() + p)

const crumbs = (...c: [string, string][]) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: c.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: absolute(path) })) })

export const homeHead = (): Head => ({
  path: '/', title: end('Апартаменти и квартири под наем от собственик'), index: true, image: og('vhod-b'), alt: 'Шарен блок със светнали прозорци и надпис „Квартира направо от хазяина“',
  description: 'Квартири под наем направо от собственика, без посредник и без комисион. Звъниш на домофона, казваш кой си и ти отварят. Обявите са безплатни.',
  ld: [
    { '@context': 'https://schema.org', '@type': 'Organization', name: BRAND, url: absolute('/'), logo: absolute('/icon-512.png'), slogan: 'Квартира направо от хазяина' },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND, alternateName: ['Vhod B', 'вход Б'], url: absolute('/'), inLanguage: 'bg', potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: absolute('/tarsi?kazano={search_term_string}') }, 'query-input': 'required name=search_term_string' } },
  ],
})

export const STATIC: Record<string, Omit<Head, 'path' | 'index'> & { index?: boolean }> = {
  '/tarsi': { title: end('Търси квартира под наем от собственик'), description: 'Напиши с думи какво търсиш, например „двустаен в Чайка до 550, с куче“. Всички обяви са направо от собственика.', image: og('vhod-b'), alt: 'Шарен блок със светнали прозорци' },
  '/pusni': { title: end('Дай апартамент под наем без посредник'), description: 'Пусни обява безплатно. Телефонът ти не се вижда, идват визитки и ти избираш на кого да отвориш. Договорът и афишът са готови.', image: og('pusni'), alt: 'Афиш „Давам квартира“ с лентички и QR код' },
  '/dogovor': { title: end('Договор за наем на апартамент, образец за печат'), description: 'Попълваш полетата и получаваш договор за наем и приемо-предавателен протокол по българския закон. Безплатно, без регистрация.', image: og('dogovor'), alt: 'Договор за наем с два подписа' },
  '/usloviya': { title: end('Общи условия'), description: 'Правилата на Вход Б: кой може да пуска обяви, какво пазим и какво не правим.', image: og('vhod-b'), alt: 'Вход Б' },
  '/poveritelnost': { title: end('Поверителност'), description: 'Какви данни пази Вход Б, кой ги вижда и как да ги изтриеш.', image: og('vhod-b'), alt: 'Вход Б' },
  '/domofon': { title: end('Домофон'), description: 'Твоите звънения, разговори и огледи.', image: og('vhod-b'), alt: 'Вход Б', index: false },
  '/lyubimi': { title: end('Любими'), description: 'Запазените ти квартири и търсения.', image: og('vhod-b'), alt: 'Вход Б', index: false },
  '/az': { title: end('Моят профил'), description: 'Обявите ти, визитката ти и настройките.', image: og('vhod-b'), alt: 'Вход Б', index: false },
  '/domoupravitel': { title: end('Домоуправител'), description: 'Преглед на обявите и сигналите.', image: og('vhod-b'), alt: 'Вход Б', index: false },
}
export const staticHead = (path: string): Head => ({ index: true, ...(STATIC[path] ?? { title: end('Сбъркал си входа'), description: 'Тук няма такава страница.', image: og('vhod-b'), alt: 'Вход Б', index: false }), path })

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
  const wide = !kind ? 'Апартаменти и квартири' : ['studio', 'two', 'three'].includes(kind) ? `${what} апартаменти` : kind === 'four' ? 'Четиристайни апартаменти' : what
  const m2 = q.city ? CITY_M2[q.city] : undefined
  const clean = !path.includes('?')
  return {
    path, index: clean && (path.split('/').length <= 3 || count !== 0), image: c ? og(c.slug) : og('vhod-b'), alt: c ? `Квартири без посредник ${c.prep} ${c.name}` : 'Шарен блок със светнали прозорци',
    title: end(`${wide} под наем${rest} от собственик`),
    description: `${wide} под наем${rest}, направо от собственика, без посредник и без комисион.${count ? ` Сега ${count === 1 ? 'свети един прозорец' : `светят ${count} прозореца`}.` : ''}${m2 ? ` Средният наем в града е ${String(m2).replace('.', ',')} € на квадрат.` : ''} Звъниш на домофона и ти отварят.`,
    ld: c && clean ? [crumbs([BRAND, '/'], [`Квартири ${c.prep} ${c.name}`, `/naem/${c.slug}`], ...(path === `/naem/${c.slug}` ? [] : [[listName(q), path] as [string, string]]))] : undefined,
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
    image: photo ?? (c ? og(c.slug) : og('vhod-b')), alt: photo ? name : `Квартири без посредник ${c ? `${c.prep} ${c.name}` : ''}`.trim(),
    ld: l.example ? undefined : [
      { '@context': 'https://schema.org', '@type': 'RealEstateListing', name, url: absolute(path), datePosted: (l.published_at ?? l.created_at).slice(0, 10), image: l.photos.map((p) => p.url).filter(Boolean), description: l.about || undefined,
        about: { '@type': l.kind === 'house' ? 'House' : l.kind === 'room' ? 'Room' : 'Apartment', floorSize: { '@type': 'QuantitativeValue', value: l.area, unitCode: 'MTK' }, floorLevel: l.floor ?? undefined, address: { '@type': 'PostalAddress', addressLocality: l.city, addressRegion: l.district, addressCountry: 'BG' } },
        offers: { '@type': 'Offer', businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut', price: l.price, priceCurrency: 'EUR', availability: 'https://schema.org/InStock', availabilityStarts: l.free_from, priceSpecification: { '@type': 'UnitPriceSpecification', price: l.price, priceCurrency: 'EUR', unitCode: 'MON' } } },
      crumbs([BRAND, '/'], [`Квартири ${c?.prep ?? 'в'} ${l.city}`, c ? `/naem/${c.slug}` : '/tarsi'], [name, path]),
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
  meta('property', 'og:title', h.title); meta('property', 'og:description', h.description); meta('property', 'og:url', url); meta('property', 'og:image', absolute(h.image)); meta('property', 'og:image:alt', h.alt)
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
    `<meta property="og:type" content="website">`, `<meta property="og:site_name" content="${BRAND}">`, `<meta property="og:locale" content="bg_BG">`,
    `<meta property="og:title" content="${esc(h.title)}">`, `<meta property="og:description" content="${esc(h.description)}">`, `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(img)}">`, own ? '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' : '', `<meta property="og:image:alt" content="${esc(h.alt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    ...(h.ld ?? []).map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`),
  ].filter(Boolean).join('\n')
}
export const countText = (n: number) => pl(n, 'квартира', 'квартири')
