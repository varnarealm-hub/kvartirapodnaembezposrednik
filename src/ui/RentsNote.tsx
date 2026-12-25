import { RENTS_AS_OF, RENTS_SOURCE } from '../data/naemi'
import { fullDay } from '../lib/format'

export const RentsNote = () => <p className="soft small">Медианата на наемите по обявите за апартаменти в <a href={RENTS_SOURCE.url} target="_blank" rel="noopener">{RENTS_SOURCE.name}</a> към {fullDay(RENTS_AS_OF)} Това са поискани цени, не сключени договори. Градовете с под 20 обяви не ги показваме, защото числото подскача.</p>
