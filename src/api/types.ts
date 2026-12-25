import type { RoomKind, RoomStyle, ViewKind } from '../art/rooms'
import type { Patch } from '../art/util'
import type { Build, Energy, Furnished, Heating, Kind, Perk, Pets, Reason } from '../data/dict'
import type { Query } from '../lib/parse'

export type Person = {
  id: string
  name: string
  patch: Patch
  owner_checked_at: string | null
  rings_got: number
  rings_answered: number
  answer_minutes: number | null
  created_at: string
}
export type Me = Person & { email: string; admin: boolean }

export type Card = {
  phone?: string | null
  work?: string | null
  people?: number | null
  pets?: string | null
  smoker?: boolean | null
  move_in?: string | null
  stay_months?: number | null
  about?: string | null
}

export type Art = { room: RoomKind; seed: number; style: RoomStyle; view: ViewKind }
export type Photo = { id: string; pos: number; path?: string; url?: string; art?: Art; w?: number | null; h?: number | null }

export type ListingFields = {
  kind: Kind
  city: string
  district: string
  title: string | null
  about: string | null
  area: number
  floor: number | null
  floors: number | null
  build: Build | null
  price: number
  deposit: number
  fee: number
  bills_summer: number | null
  bills_winter: number | null
  heating: Heating | null
  furnished: Furnished
  perks: Perk[]
  pets: Pets
  smoking: boolean
  students: boolean
  registration: boolean
  max_people: number | null
  min_months: number
  free_from: string
  /** От сертификата за енергийни характеристики, ако сградата има такъв */
  energy_class?: Energy | null
  energy_kwh?: number | null
}
export type ListingStatus = 'draft' | 'active' | 'paused' | 'rented'
export type Listing = ListingFields & {
  id: string
  code: string
  owner_id: string
  status: ListingStatus
  review: 'ok' | 'hold' | 'blocked'
  flags: string[]
  /** Причината, ако домоуправителят я е спрял */
  review_note?: string | null
  views: number
  saves: number
  created_at: string
  published_at: string | null
  confirmed_at: string
  photos: Photo[]
  owner: Person
  /** рисувана обява от прегледа; в истинския сайт такива няма */
  example?: boolean
}
export type PlaceInfo = { address: string | null; bell: string | null; note: string | null }

export type RingStatus = 'ringing' | 'open' | 'declined' | 'cancelled' | 'expired' | 'closed'
export type Ring = {
  id: string
  listing_id: string
  tenant_id: string
  owner_id: string
  status: RingStatus
  note: string | null
  card: Omit<Card, 'phone'>
  created_at: string
  answered_at: string | null
  last_at: string
  listing: Listing
  tenant: Person
  owner: Person
  last?: { body: string; sender_id: string } | null
  unread: number
}
export type Contact = PlaceInfo & { phone: string | null }
export type Message = { id: number; ring_id: string; sender_id: string; body: string; created_at: string; read_at: string | null }
export type Slot = { id: string; listing_id: string; starts_at: string; minutes: number; taken: boolean }
export type Viewing = { slot_id: string; ring_id: string; listing_id: string; starts_at: string; minutes: number; as_owner: boolean; with_name: string }
export type Notice = { id: number; kind: string; listing_id: string | null; ring_id: string | null; body: string | null; created_at: string; read_at: string | null }
export type SavedSearch = { id: string; label: string; query: Query; seen_at: string; created_at: string; fresh?: number }

export type Report = { id: string; listing_id: string; reason: Reason; note: string | null; created_at: string; listing: Listing | null; reporter: string }
export type Proof = { id: string; owner_id: string; listing_id: string | null; created_at: string; url: string | null; owner: string; listing: Listing | null }
export type Overview = Record<'people' | 'people_week' | 'live' | 'hold' | 'rented' | 'rings_week' | 'opened_week' | 'reports' | 'proofs', number>
export type Site = Record<'operator' | 'operator_id' | 'operator_vat' | 'operator_address' | 'operator_email' | 'operator_phone', string | null>
export type PriceCheck = { basis: 'listings' | 'city'; low: number; mid: number; high: number; n?: number; source?: string; as_of?: string; eur_m2?: number } | null

export type PublishResult = { review: 'ok' | 'hold'; flags: string[]; code: string }
/** all: всички вести, match: новите квартири по запазените търсения */
export type MailNews = { all: boolean; match: boolean }
export type Topic = 'rings' | 'messages' | 'notices' | 'session'

export interface Api {
  mode: 'demo' | 'live'
  me(): Promise<Me | null>
  signIn(email: string, password: string): Promise<void>
  signUp(name: string, email: string, password: string): Promise<{ confirm: boolean }>
  signOut(): Promise<void>
  resetPassword(email: string): Promise<void>
  /** човекът е дошъл от писмото за забравена парола */
  recovering(): boolean
  /** Кои вести идват и по имейл. null: базата още не ги праща */
  mailNews(): Promise<MailNews | null>
  setMailNews(what: keyof MailNews, on: boolean): Promise<void>
  /** „Спри тези писма“ от самото писмо, без вход */
  stopMail(token: string): Promise<void>
  /** Ключът от писмото: потвърждава имейла или отваря смяната на парола */
  openLetter(token: string, kind: string): Promise<void>
  setPassword(password: string): Promise<void>
  saveName(name: string): Promise<void>
  deleteMe(): Promise<void>
  exportMe(): Promise<unknown>

  card(): Promise<Card>
  saveCard(c: Card): Promise<void>

  search(q: Query): Promise<Listing[]>
  listing(idOrCode: string): Promise<Listing | null>
  queue(listingId: string): Promise<number>
  slots(listingId: string): Promise<Slot[]>
  priceCheck(city: string, kind: Kind, area: number, district?: string): Promise<PriceCheck>
  favorites(): Promise<string[]>
  setFavorite(id: string, on: boolean): Promise<void>
  report(id: string, reason: Reason, note?: string): Promise<void>
  seen(id: string): void

  mine(): Promise<Listing[]>
  save(fields: ListingFields, place: PlaceInfo, id?: string): Promise<string>
  place(listingId: string): Promise<PlaceInfo | null>
  addPhoto(listingId: string, file: File, pos: number): Promise<Photo>
  removePhoto(p: Photo): Promise<void>
  sortPhotos(ids: string[]): Promise<void>
  publish(id: string): Promise<PublishResult>
  setStatus(id: string, s: 'paused' | 'rented'): Promise<void>
  confirm(id: string): Promise<void>
  remove(id: string): Promise<void>
  addSlots(listingId: string, at: string[]): Promise<void>
  removeSlot(id: string): Promise<void>
  sendProof(file: File, listingId?: string): Promise<void>

  rings(): Promise<Ring[]>
  ring(listingId: string, note?: string): Promise<string>
  answer(ringId: string, open: boolean, text?: string): Promise<void>
  leave(ringId: string): Promise<void>
  contact(ringId: string): Promise<Contact | null>
  messages(ringId: string): Promise<Message[]>
  send(ringId: string, body: string): Promise<void>
  markRead(ringId: string): Promise<void>
  viewings(): Promise<Viewing[]>
  bookSlot(id: string): Promise<void>
  cancelSlot(id: string): Promise<void>

  notices(): Promise<Notice[]>
  readNotices(ids: number[]): Promise<void>
  subscribe(cb: (t: Topic) => void): () => void

  searches(): Promise<SavedSearch[]>
  saveSearch(label: string, q: Query): Promise<void>
  removeSearch(id: string): Promise<void>
  touchSearch(id: string): Promise<void>

  overview(): Promise<Overview>
  holds(): Promise<Listing[]>
  /** Спрените обяви и спрените профили: оттук има път назад */
  blocked(): Promise<Listing[]>
  banned(): Promise<Banned[]>
  reports(): Promise<Report[]>
  proofs(): Promise<Proof[]>
  /** Причината отива дословно при собственика */
  review(id: string, v: 'ok' | 'hold' | 'blocked', reason?: string): Promise<void>
  decideProof(id: string, ok: boolean, note?: string): Promise<void>
  ban(userId: string, on: boolean, reason?: string): Promise<void>
  closeReport(id: string): Promise<void>
  /** Писмо от страницата „Контакти“. Става и без профил. */
  write(l: NewLetter): Promise<void>
  letters(): Promise<Letter[]>
  closeLetter(id: string): Promise<void>
  site(): Promise<Site>
  saveSite(s: Partial<Site>): Promise<void>
}

export const TOPICS = { question: 'Въпрос', listing: 'За обява', broker: 'Брокер или измама', illegal: 'Незаконно съдържание', mistake: 'Грешка в сайта', data: 'Личните ми данни', press: 'Медии и партньори', other: 'Друго' } as const
export type LetterTopic = keyof typeof TOPICS
/** Без име и имейл минава само сигнал за насилие над дете (topic: illegal) */
export type NewLetter = { topic: LetterTopic; name: string | null; email: string | null; body: string; page?: string }
export type Letter = NewLetter & { id: string; created_at: string }

export type Banned = { id: string; name: string; banned_at: string; note: string | null }

/** Грешка с код от базата. Текстът за човека е в errorText(). */
export class ApiError extends Error {
  constructor(public code: string, detail?: string) { super(detail ?? code) }
}
const TEXT: Record<string, string> = {
  not_signed_in: 'Първо влез.',
  banned: 'Този профил е спрян. Причината я пратихме на имейла ти. Не я приемаш? Пиши ни от „Контакти“.',
  need_photos: 'Трябват поне 3 снимки.',
  phone_in_text: 'Махни телефона от текста. Ще го видят само хората, на които отвориш.',
  too_many: 'Имаш 3 активни обяви. За повече ни прати документ за собственост.',
  blocked: 'Обявата е спряна от домоуправителя. Причината я има в „Моите обяви“.',
  not_available: 'Тази квартира вече не е на сайта.',
  own_listing: 'Това е твоята обява.',
  need_card: 'Първо кажи кой си.',
  already_rang: 'Вече звъня тук. Виж домофона.',
  too_many_rings: 'Двайсет звънения за ден стигат. Продължи утре.',
  queue_full: 'Десет души вече чакат на звънеца. Запази обявата и пробвай по-късно.',
  already_answered: 'На това позвъняване вече е отговорено.',
  slot_gone: 'Този час мина.',
  slot_taken: 'Някой взе този час преди теб. Избери друг.',
  not_open: 'Оглед се записва, след като ти отворят.',
  not_admin: 'Тук влиза само домоуправителят.',
  is_admin: 'Домоуправител не може да бъде спрян.',
  owner_banned: 'Профилът на собственика е спрян. Първо върни него от „Домоуправител“.',
  not_found: 'Не го намерихме. Може вече да е изтрито.',
  bad_login: 'Имейлът или паролата не съвпадат.',
  not_confirmed: 'Първо отвори писмото, което ти пратихме, и потвърди имейла си.',
  exists: 'Този имейл вече има профил. Влез с него.',
  weak_password: 'Паролата трябва да е поне 8 знака.',
  mail_off: 'Сайтът още не може да праща писма до този имейл.',
  old_link: 'Този линк вече е ползван или е изтекъл.',
  rate: 'Много опити наведнъж. Изчакай малко и пробвай пак.',
  no_box: 'Кутията за писма още не е закачена. Опитай пак по-късно.',
  bad_letter: 'Провери имейла и напиши поне едно изречение.',
  file: 'Файлът не е снимка или е прекалено голям.',
  offline: 'Няма връзка. Провери интернета и опитай пак.',
}
export const errorText = (e: unknown) => (e instanceof ApiError ? TEXT[e.code] : undefined) ?? 'Нещо спря по средата. Опитай пак.'
