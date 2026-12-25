import { api } from '.'
import { buildExamples } from '../data/examples'
import { matches, sorted } from '../lib/match'
import type { Query } from '../lib/parse'
import type { Listing, Site } from './types'

/** Истинските обяви винаги са първи. Примерните допълват, докато сайтът се напълни, и носят табелка „Пример“. */
const ENOUGH = 12
let site: Promise<Site> | null = null
let ex: Listing[] | null = null
const examples = () => (ex ??= buildExamples())
export const siteInfo = (fresh = false) => (site && !fresh ? site : (site = api.site().catch(() => { site = null; return { examples: true, operator: null, operator_id: null, operator_address: null, operator_email: null } })))

/** Колко от списъка са истински. В прегледа всичко е измислено и така пише най-горе. */
export const realOf = (list: Listing[]) => (api.mode === 'demo' ? list.length : list.filter((l) => !l.example).length)

export async function find(q: Query): Promise<Listing[]> {
  const rows = await api.search(q)
  if (api.mode === 'demo' || rows.length >= ENOUGH || !(await siteInfo()).examples) return rows
  return [...rows, ...sorted(examples().filter((l) => matches(l, q)), q)]
}
export async function one(code: string): Promise<Listing | null> {
  const l = await api.listing(code)
  return l ?? (api.mode === 'live' ? examples().find((x) => x.code === code.toUpperCase() || x.id === code) ?? null : null)
}
