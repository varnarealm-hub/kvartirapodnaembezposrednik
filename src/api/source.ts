import { api } from '.'
import type { Query } from '../lib/parse'
import type { Listing, Site } from './types'

/** Кой стои зад сайта. Питаме веднъж и помним, освен ако не поискаме прясно. */
let site: Promise<Site> | null = null
const NOBODY: Site = { operator: null, operator_id: null, operator_vat: null, operator_address: null, operator_email: null, operator_phone: null }
export const siteInfo = (fresh = false) => (site && !fresh ? site : (site = api.site().catch(() => { site = null; return NOBODY })))

/** Когато страниците се правят предварително, обявите идват наготово оттук */
export const ready: { find?: (q: Query) => Listing[] } = {}

/** В списъка има само истински обяви. Няма ли такива, казваме го. */
export const find = (q: Query) => api.search(q)
export const one = (code: string) => api.listing(code)
