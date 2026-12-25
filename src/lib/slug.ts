import { cityByName, cityBySlug } from '../data/cities'
import { KIND_KEYS, type Kind } from '../data/dict'
import type { Listing } from '../api/types'
import { toParams, type Query } from './parse'
import { slug } from './translit'

export { slug }

/** Всички градове и квартали стоят под този адрес. Хората търсят „квартири без посредник“, а страниците отпреди вече са в Google. */
export const PLACE = '/kvartiri-bez-posrednik'
export const cityPath = (citySlug: string) => `${PLACE}/${citySlug}`

export const KIND_SLUG: Record<Kind, string> = { room: 'staya', studio: 'ednostaen', two: 'dvustaen', three: 'tristaen', four: 'chetiristaen', maison: 'mezonet', house: 'kashta' }

/** /obyava/dvustaen-chayka-varna-pra2db: чете се от човек, а кодът накрая я намира винаги */
export const listingSlug = (l: Pick<Listing, 'kind' | 'district' | 'city' | 'code'>) => [KIND_SLUG[l.kind], slug(l.district), cityByName(l.city)?.slug ?? slug(l.city), l.code.toLowerCase()].join('-')
export const listingUrl = (l: Pick<Listing, 'kind' | 'district' | 'city' | 'code'>) => `/obyava/${listingSlug(l)}`
export const codeFrom = (s: string) => s.split('-').pop()!.toUpperCase()

/** Чистите търсения имат свой адрес: /kvartiri-bez-posrednik/varna/chayka/dvustaen. Останалите са в /tarsi?... */
export function queryPath(q: Query): string {
  const { city, districts = [], kinds = [], sort, ...rest } = q
  const c = cityByName(city)
  if (!c || Object.keys(rest).length || (sort && sort !== 'new') || districts.length > 1 || kinds.length > 1) { const p = String(toParams(q)); return p ? `/tarsi?${p}` : '/tarsi' }
  return [PLACE, c.slug, ...districts.map(slug), ...kinds.map((k) => KIND_SLUG[k])].join('/')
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
