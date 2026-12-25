import { KINDS, type Kind } from '../data/dict'
import { eur } from './format'
export const listingName = (l: { kind: Kind; district: string; city: string }) => `${KINDS[l.kind].one} в ${l.district}, ${l.city}`
export const eurText = eur
