// Адресите на живите обяви, написани точно както ги пише сайтът (src/lib/slug.ts). Пази ги karta.test.ts.
export const SITE = 'https://kvartiribezposrednik.com'
export type Row = { code: string; kind: string; city: string; district: string; confirmed_at: string; photos: { path: string; pos: number }[] | null; price?: number; area?: number; published_at?: string | null }

const MAP: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht', ъ: 'a', ь: 'y', ю: 'yu', я: 'ya' }
export const slug = (s: string) => s.toLowerCase().replace(/ия(?![а-я])/g, 'ia').replace(/[а-я]/g, (c) => MAP[c] ?? '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const KIND: Record<string, string> = { room: 'staya', studio: 'ednostaen', two: 'dvustaen', three: 'tristaen', four: 'chetiristaen', maison: 'mezonet', house: 'kashta' }

export const cityUrl = (city: string) => `${SITE}/kvartiri-bez-posrednik/${slug(city)}`
export const listingUrl = (l: Pick<Row, 'code' | 'kind' | 'city' | 'district'>) => `${SITE}/obyava/${[KIND[l.kind] ?? 'kvartira', slug(l.district), slug(l.city), l.code.toLowerCase()].join('-')}`

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const day = (iso: string) => iso.slice(0, 10)

/** Първо градовете, в които има нещо ново, после самите обяви. Празна карта търсачките броят за грешка, затова винаги има поне една страница. */
function pages(rows: Row[], store = ''): { loc: string; mod?: string; photo?: string }[] {
  const cities = new Map<string, string>()
  for (const r of rows) if (day(r.confirmed_at) > (cities.get(r.city) ?? '')) cities.set(r.city, day(r.confirmed_at))
  const cover = (r: Row) => [...(r.photos ?? [])].sort((a, b) => a.pos - b.pos)[0]
  return [
    { loc: `${SITE}/kvartiri-bez-posrednik` },
    ...[...cities].map(([c, mod]) => ({ loc: cityUrl(c), mod })),
    ...rows.map((r) => ({ loc: listingUrl(r), mod: day(r.confirmed_at), photo: cover(r) && `${store}/${cover(r)!.path}` })),
  ]
}

export const xml = (rows: Row[], store: string) => [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...pages(rows, store).map((p) => `<url><loc>${esc(p.loc)}</loc>${p.mod ? `<lastmod>${p.mod}</lastmod>` : ''}${p.photo ? `<image:image><image:loc>${esc(p.photo)}</image:loc></image:image>` : ''}</url>`),
  '</urlset>', '',
].join('\n')

/** Същите адреси, по един на ред. Supabase праща всеки XML като обикновен текст, а за обикновен текст Google иска точно това. */
export const plain = (rows: Row[]) => pages(rows).map((p) => p.loc + '\n').join('')

/**
 * Новите обяви като лента (Atom), първо най-новата. Google приема лента вместо карта, а редът „hub“ му казва кой ще го извести,
 * щом в нея се появи нещо (WebSub). Известява същата функция, щом светне обява, а после и scripts/kazhi.mjs.
 */
export const HUB = 'https://pubsubhubbub.appspot.com/'
const NAME: Record<string, string> = { room: 'Стая', studio: 'Едностаен', two: 'Двустаен', three: 'Тристаен', four: 'Четиристаен', maison: 'Мезонет', house: 'Къща' }
const when = (iso: string) => new Date(iso).toISOString().replace(/\.\d+Z$/, 'Z')
export function atom(rows: Row[], self: string) {
  const list = [...rows].sort((a, b) => (b.published_at ?? b.confirmed_at).localeCompare(a.published_at ?? a.confirmed_at)).slice(0, 100)
  const last = rows.map((r) => r.confirmed_at).sort().pop()
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="bg">',
    `<id>${SITE}/kvartiri-bez-posrednik</id>`, '<title>Нови квартири без посредник, Вход Б</title>', `<updated>${last ? when(last) : '2026-12-26T00:00:00Z'}</updated>`,
    '<author><name>Вход Б</name></author>',
    `<link rel="self" type="application/atom+xml" href="${esc(self)}"/>`, `<link rel="hub" href="${HUB}"/>`, `<link rel="alternate" type="text/html" href="${SITE}/kvartiri-bez-posrednik"/>`,
    ...list.map((r) => {
      const name = `${NAME[r.kind] ?? 'Квартира'} в ${r.district}, ${r.city}`, url = listingUrl(r)
      return `<entry><id>${esc(url)}</id><title>${esc(name + (r.price ? `, ${r.price} € на месец` : ''))}</title><link rel="alternate" type="text/html" href="${esc(url)}"/><published>${when(r.published_at ?? r.confirmed_at)}</published><updated>${when(r.confirmed_at)}</updated><summary>${esc(`${name}${r.area ? `, ${r.area} м²` : ''}. Направо от собственика, без комисион.`)}</summary></entry>`
    }),
    '</feed>', '',
  ].join('\n')
}

/** Ключът за IndexNow. Не е тайна: стои и на сайта като /<ключ>.txt и доказва само, че питаме от името на сайта. */
export const KEY = 'dfcc4d7c3bb288195223373e313dd42e'
/** Колко време след като светне, една обява е новина. После я казва „Сайт“ в GitHub. */
export const NEWS = 15 * 60000

/** Какво да кажем на търсачките: новите обяви, които не сме казвали, и страниците, на които вече се виждат. */
export function news(rows: Row[], told: Map<string, number>, now: number): string[] {
  for (const [code, at] of told) if (now - at > NEWS) told.delete(code)
  const hot = rows.filter((r) => now - Date.parse(r.confirmed_at) < NEWS && !told.has(r.code))
  for (const r of hot) told.set(r.code, now)
  return hot.length ? [...new Set([...hot.map(listingUrl), ...hot.map((r) => cityUrl(r.city)), `${SITE}/kvartiri-bez-posrednik`])] : []
}
