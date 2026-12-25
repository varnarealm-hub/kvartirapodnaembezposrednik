import { PLACES, districtOf, km } from '../data/cities'
import type { Listing } from '../api/types'
import type { Query } from './parse'

export const placeOf = (q: Query) => (q.near ? PLACES.find((p) => p.name === q.near && (!q.city || p.city === q.city)) : undefined)
export function distance(l: Pick<Listing, 'city' | 'district'>, q: Query): number | undefined {
  const p = placeOf(q)
  const at = districtOf(l.city, l.district)?.at
  return p && at && p.city === l.city ? km(p.at, at) : undefined
}

export function matches(l: Listing, q: Query): boolean {
  if (q.city && l.city !== q.city) return false
  if (q.districts?.length && !q.districts.includes(l.district)) return false
  if (q.kinds?.length && !q.kinds.includes(l.kind)) return false
  if (q.min && l.price < q.min) return false
  if (q.max && l.price > q.max) return false
  if (q.area && l.area < q.area) return false
  if (q.pets && l.pets === 'no') return false
  if (q.students && !l.students) return false
  if (q.registration && !l.registration) return false
  if (q.furnished && l.furnished !== q.furnished && !(q.furnished === 'full' && l.furnished === 'part')) return false
  if (q.perks?.length && !q.perks.every((p) => l.perks.includes(p))) return false
  if (q.people && l.max_people && l.max_people < q.people) return false
  if (q.freeBy && l.free_from > q.freeBy) return false
  return true
}

export function sorted(list: Listing[], q: Query): Listing[] {
  const by = [...list]
  if (q.sort === 'cheap') return by.sort((a, b) => a.price - b.price)
  if (q.sort === 'big') return by.sort((a, b) => b.area - a.area)
  if (q.sort === 'near' && q.near) return by.sort((a, b) => (distance(a, q) ?? 99) - (distance(b, q) ?? 99))
  return by.sort((a, b) => b.confirmed_at.localeCompare(a.confirmed_at))
}
