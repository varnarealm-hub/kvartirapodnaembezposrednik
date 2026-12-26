import type { ListingFields } from '../api/types'
import type { Kind, Perk } from '../data/dict'

/**
 * Разказ за жилището от това, което вече е попълнено. Само каквото не се сменя:
 * цената, датата и правилата стоят в обявата отделно и няма да се разминат с текста.
 */
const WHO: Record<Kind, [string, 'm' | 'f']> = {
  room: ['Стая', 'f'], studio: ['Едностаен апартамент', 'm'], two: ['Двустаен апартамент', 'm'], three: ['Тристаен апартамент', 'm'], four: ['Четиристаен апартамент', 'm'], maison: ['Мезонет', 'm'], house: ['Къща', 'f'],
}
const NTH = ['първия', 'втория', 'третия', 'четвъртия', 'петия', 'шестия', 'седмия', 'осмия', 'деветия', 'десетия', 'единайсетия', 'дванайсетия']
const HEAT: Partial<Record<NonNullable<ListingFields['heating']>, string>> = { tec: 'от ТЕЦ', ac: 'с климатик', electric: 'на ток', gas: 'на газ', wood: 'с дърва или пелети' }
const THINGS: [Perk, string][] = [['ac', 'климатик'], ['washer', 'пералня'], ['dishwasher', 'съдомиялна'], ['oven', 'фурна'], ['tv', 'телевизор'], ['internet', 'интернет'], ['desk', 'работно място'], ['terrace', 'тераса']]
const PLACES: [Perk, string][] = [['parking', 'паркомясто'], ['garage', 'гараж'], ['storage', 'мазе']]
const VIEW: [Perk, string][] = [['south', 'на юг'], ['sea', 'към морето'], ['mountain', 'към планината']]
const HOUSE: Partial<Record<NonNullable<ListingFields['build']>, string>> = { panel: 'панелна', brick: 'тухлена', epk: 'ЕПК', new: 'нова' }

const and = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} и ${x.at(-1)}` : (x[0] ?? ''))
const inPlace = (d: string) => (d === 'Център' ? 'в центъра' : `${/^[вф]/i.test(d) ? 'във' : 'в'} ${d}`)

export function tell(f: ListingFields): string {
  const [who, sex] = WHO[f.kind]
  const got = (list: [Perk, string][]) => list.filter(([p]) => f.perks.includes(p)).map(([, w]) => w)
  const flat = f.kind !== 'house'
  const up = flat && f.floor != null && f.floor > 0 ? `, на ${NTH[f.floor - 1] ?? `${f.floor}-ия`} етаж${f.floors ? ` от ${f.floors}` : ''}` : ''
  const things = got(THINGS), places = got(PLACES), view = got(VIEW)
  const furn = f.furnished === 'none' ? 'без мебели' : `${f.furnished === 'part' ? 'частично ' : ''}${sex === 'f' ? 'обзаведена' : 'обзаведен'}`
  const house = flat && f.build ? HOUSE[f.build] : undefined
  const lift = flat && f.perks.includes('elevator')
  const say = [
    `${who} ${f.district ? inPlace(f.district) : ''}${f.area ? `, ${f.area} м²` : ''}${up}`.replace(/ +,/, ','),
    `Дава се ${furn}${things.length ? `, с ${and(things)}` : ''}`,
    f.perks.includes('renovated') ? 'След ремонт е' : '',
    view.length ? `Гледа ${and(view)}${f.perks.includes('quiet') ? ', а улицата е тиха' : ''}` : f.perks.includes('quiet') ? 'Улицата е тиха' : '',
    house && lift ? `Сградата е ${house} и има асансьор` : house ? `Сградата е ${house}` : lift ? 'В сградата има асансьор' : '',
    places.length ? `Има ${and(places)}` : '',
    f.perks.includes('metro') ? 'Метрото е наблизо' : '',
    f.perks.includes('stroller') ? 'Влиза се лесно и с детска количка' : '',
    f.heating && HEAT[f.heating] && !(f.heating === 'ac' && f.perks.includes('ac')) ? `Топли се ${HEAT[f.heating]}` : '',
  ]
  return say.filter(Boolean).map((x) => `${x.trim()}.`).join(' ')
}
