// Адресите на живите обяви, написани точно както ги пише сайтът (src/lib/slug.ts). Пази ги karta.test.ts.
export const SITE = 'https://kvartiribezposrednik.com'
export type Row = { code: string; kind: string; city: string; district: string; confirmed_at: string; photos: { path: string; pos: number }[] | null }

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
