export const KINDS = {
  room: { one: 'Стая', many: 'Стаи', art: 'стая' },
  studio: { one: 'Едностаен', many: 'Едностайни', art: 'едностаен апартамент' },
  two: { one: 'Двустаен', many: 'Двустайни', art: 'двустаен апартамент' },
  three: { one: 'Тристаен', many: 'Тристайни', art: 'тристаен апартамент' },
  four: { one: 'Четиристаен', many: 'Четиристайни и по-големи', art: 'четиристаен апартамент' },
  maison: { one: 'Мезонет', many: 'Мезонети', art: 'мезонет' },
  house: { one: 'Къща', many: 'Къщи', art: 'къща' },
} as const
export type Kind = keyof typeof KINDS
export const KIND_KEYS = Object.keys(KINDS) as Kind[]

export const BUILDS = { panel: 'Панел', brick: 'Тухла', epk: 'ЕПК', new: 'Ново строителство', house: 'Къща' } as const
export type Build = keyof typeof BUILDS

export const HEATING = { tec: 'ТЕЦ', ac: 'Климатик', electric: 'Ток', gas: 'Газ', wood: 'Дърва или пелети', none: 'Няма' } as const
export type Heating = keyof typeof HEATING

export const FURNISHED = { full: 'Обзаведено', part: 'Частично обзаведено', none: 'Необзаведено' } as const
export type Furnished = keyof typeof FURNISHED

export const PETS = { yes: 'Да, добре дошли са', ask: 'По уговорка', no: 'Не' } as const
export type Pets = keyof typeof PETS

export const PERKS = {
  terrace: 'Тераса',
  elevator: 'Асансьор',
  parking: 'Паркомясто',
  garage: 'Гараж',
  ac: 'Климатик',
  washer: 'Пералня',
  dishwasher: 'Съдомиялна',
  oven: 'Фурна',
  internet: 'Интернет',
  tv: 'Телевизор',
  storage: 'Мазе',
  desk: 'Работно място',
  renovated: 'След ремонт',
  south: 'Южно изложение',
  quiet: 'Тиха улица',
  sea: 'Гледка към морето',
  mountain: 'Гледка към планината',
  metro: 'До метро',
  stroller: 'Достъпно с количка',
} as const
export type Perk = keyof typeof PERKS
export const PERK_KEYS = Object.keys(PERKS) as Perk[]

export const REASONS = {
  broker: 'Това е брокер или агенция',
  fake: 'Обявата е измислена',
  rented: 'Вече е отдадена',
  price: 'Цената е друга',
  scam: 'Искат пари преди оглед',
  other: 'Друго',
} as const
export type Reason = keyof typeof REASONS

export const FLAGS: Record<string, string> = {
  broker_words: 'В текста има думи на посредник',
  photo_twin: 'Снимка се повтаря в обява на друг човек',
  too_cheap: 'Цената е под 40% от средната за града',
  reported: 'Трима или повече съседи са сигнализирали',
  hate_words: 'В текста има отказ заради произход или вяра',
}

/** Причините, с които домоуправителят спира обява или профил. Собственикът ги получава дословно. */
export const BLOCKS = {
  broker: 'Обявата е от посредник или агенция.',
  fake: 'Жилището или данните за него не са истински.',
  photos: 'Снимките са чужди.',
  money: 'Искат се пари преди оглед и договор.',
  hate: 'Отказва се на хора заради произход, вяра, пол, възраст, увреждане или сексуална ориентация.',
  rented: 'Жилището вече е отдадено.',
  illegal: 'Съдържанието е незаконно.',
  other: 'Обявата не отговаря на правилата.',
} as const
export type Block = keyof typeof BLOCKS

export const ENERGY = ['A+', 'A', 'B', 'C', 'D', 'E', 'F', 'G'] as const
export type Energy = (typeof ENERGY)[number]

/** Обичайният комисион при наем: един месечен наем, плаща го наемателят. Източник: innovires.com, април 2026 */
export const COMMISSION_NOTE = 'Обичайният комисион е един месечен наем и го плаща наемателят (innovires.com, април 2026).'
