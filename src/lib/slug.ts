import { cityByName, cityBySlug } from '../data/cities'
import { KIND_KEYS, type Kind } from '../data/dict'
import type { Listing } from '../api/types'
import { toParams, type Query } from './parse'

/** Транслитерация по закона: ч е ch, щ е sht, ъ е a, я е ya, а „ия“ в края на думата е ia. */
const MAP: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht', ъ: 'a', ь: 'y', ю: 'yu', я: 'ya' }
export const slug = (s: string) => s.toLowerCase().replace(/ия(?![а-я])/g, 'ia').replace(/[а-я]/g, (c) => MAP[c] ?? '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

export const KIND_SLUG: Record<Kind, string> = { room: 'staya', studio: 'ednostaen', two: 'dvustaen', three: 'tristaen', four: 'chetiristaen', maison: 'mezonet', house: 'kashta' }

/** /obyava/dvustaen-chayka-varna-pra2db: чете се от човек, а кодът накрая я намира винаги */
export const listingSlug = (l: Pick<Listing, 'kind' | 'district' | 'city' | 'code'>) => [KIND_SLUG[l.kind], slug(l.district), cityByName(l.city)?.slug ?? slug(l.city), l.code.toLowerCase()].join('-')
export const listingUrl = (l: Pick<Listing, 'kind' | 'district' | 'city' | 'code'>) => `/obyava/${listingSlug(l)}`
export const codeFrom = (s: string) => s.split('-').pop()!.toUpperCase()

/** Чистите търсения имат свой адрес: /naem/varna/chayka/dvustaen. Останалите са в /tarsi?... */
export function queryPath(q: Query): string {
  const { city, districts = [], kinds = [], sort, ...rest } = q
  const c = cityByName(city)
  if (!c || Object.keys(rest).length || (sort && sort !== 'new') || districts.length > 1 || kinds.length > 1) { const p = String(toParams(q)); return p ? `/tarsi?${p}` : '/tarsi' }
  return ['/naem', c.slug, ...districts.map(slug), ...kinds.map((k) => KIND_SLUG[k])].join('/')
}
export function queryFromPath(city: string, ...parts: (string | undefined)[]): Query | null {
  const c = cityBySlug(city)
  if (!c) return null
  const q: Query = { city: c.name }
  for (const p of parts) {
    if (!p) continue
    const kind = KIND_KEYS.find((k) => KIND_SLUG[k] === p)
    const district = c.districts.find((d) => slug(d.name) === p)
    if (kind && !q.kinds) q.kinds = [kind]
    else if (district && !q.districts) q.districts = [district.name]
    else return null
  }
  return q
}
