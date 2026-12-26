import { buildExamples } from '../data/examples'
import { addDays, ymd } from '../lib/format'
import { matches, sorted } from '../lib/match'
import type { Patch } from '../art/util'
import {
  ApiError, type Api, type Card, type Letter, type Listing, type ListingFields, type Me, type Message, type Notice, type Person, type Photo, type PlaceInfo,
  type Proof, type Report, type Ring, type SavedSearch, type Site, type Slot, type Topic, type Viewing,
} from './types'

/** Демо: всичко живее в паметта на страницата. Хазяите отговарят сами след няколко секунди. */
export type Role = 'guest' | 'tenant' | 'owner' | 'admin'

const now = () => new Date()
const iso = (minAgo = 0) => new Date(Date.now() - minAgo * 60000).toISOString()
let seq = 100
const uid = (p: string) => `${p}-${++seq}`
const clone = <T,>(v: T): T => structuredClone(v)
const wait = (ms = 140) => new Promise((r) => setTimeout(r, ms))

const person = (id: string, name: string, patch: Patch, extra: Partial<Person> = {}): Person => ({ id, name, patch, owner_checked_at: null, rings_got: 0, rings_answered: 0, answer_minutes: null, created_at: iso(60 * 24 * 40), ...extra })

type RingRow = Omit<Ring, 'listing' | 'tenant' | 'owner' | 'unread' | 'last'>
type SlotRow = Slot & { ring_id: string | null }

export function createDemo(): Api & { role(): Role; setRole(r: Role): void; bare(): boolean; setBare(b: boolean): void; onBare(f: () => void): void; landlord: string } {
  const subs = new Set<(t: Topic) => void>()
  const emit = (...t: Topic[]) => t.forEach((x) => subs.forEach((f) => f(x)))

  const listings: Listing[] = buildExamples()
  const people = new Map<string, Person>(listings.map((l) => [l.owner_id, l.owner]))
  const add = (p: Person) => { people.set(p.id, p); return p }
  const maria = people.get('ex-o0000')!
  const nikol = add(person('d-nikol', 'Никол', 'lila'))
  const boss = add(person('d-admin', 'Вера', 'limon'))
  const georgi = add(person('d-georgi', 'Георги', 'nebe'))
  const silvia = add(person('d-silvia', 'Силвия', 'kaisia'))
  const lukas = add(person('d-lukas', 'Лукас', 'shamfastak'))
  const desi = add(person('d-desi', 'Десислава', 'tuhla'))
  const zlati = add(person('d-zlati', 'Топ Имоти', 'beton', { created_at: iso(60 * 5) }))
  const ivo = add(person('d-ivo', 'Ивайло', 'roza', { created_at: iso(60 * 24 * 3) }))

  const roleIds: Record<Role, string | null> = { guest: null, tenant: nikol.id, owner: maria.id, admin: boss.id }
  // прегледът тръгва празен, какъвто е сайтът в първия ден, и по желание се пълни с измислени обяви
  let bare = true
  let barely = () => {}
  let role: Role = 'guest'
  const me = () => { const id = roleIds[role]; if (!id) throw new ApiError('not_signed_in'); return id }
  const by = (id: string) => { const l = listings.find((x) => x.id === id || x.code === id.toUpperCase()); if (!l) throw new ApiError('not_found'); return l }

  // втората обява на Мария е заспала, защото не я е потвърдила
  const asleep = clone(listings[3]!)
  Object.assign(asleep, { id: 'd-asleep', code: 'MRA7KD', owner_id: maria.id, owner: maria, district: 'Трошево', title: 'Двустаен до пазара, първи етаж', price: 410, deposit: 410, status: 'paused', confirmed_at: iso(60 * 24 * 23), views: 212, saves: 6 })
  listings.push(asleep)
  // две обяви чакат домоуправителя
  const hold = (src: number, id: string, owner: Person, f: Partial<Listing>) => { const l = clone(listings[src]!); Object.assign(l, { id, code: id.toUpperCase().slice(-6), owner_id: owner.id, owner, status: 'active', review: 'hold', example: true, confirmed_at: iso(90) }, f); listings.push(l) }
  hold(8, 'd-hold01', zlati, { district: 'Изток', title: 'ТОП ОФЕРТА! Луксозен двустаен', about: 'Агенция „Топ Имоти“ предлага луксозен апартамент. Комисион 50% от наема. Огледът се заплаща.', price: 640, flags: ['broker_words', 'photo_twin'] })
  hold(15, 'd-hold02', ivo, { city: 'София', district: 'Лозенец', title: 'Едностаен, спешно, само днес', about: 'Продължавам образованието си в чужбина и ключовете са у мен. Преведи капаро и ти ги пращам по куриер.', price: 150, flags: ['too_cheap'] })

  const cards = new Map<string, Card>([
    [nikol.id, { phone: '0888 555 014', work: 'Учителка по английски', people: 2, pets: 'Котка, кастрирана', smoker: false, move_in: ymd(addDays(now(), 14)), stay_months: 24, about: 'С приятеля ми търсим дом за дълго. Той е програмист и работи от вкъщи.' }],
    [maria.id, { phone: '0888 555 001', work: 'Счетоводител', people: 3 }],
  ])
  const places = new Map<string, PlaceInfo>(listings.map((l, i) => [l.id, { address: `ул. „Примерна“ ${10 + i}, вх. Б, ет. ${l.floor ?? 1}`, bell: l.owner.name, note: 'Звънни на втория бутон отгоре.' }]))
  const rings: RingRow[] = []
  const messages: Message[] = []
  const notices: (Notice & { user_id: string })[] = []
  const mailNews = { all: true, match: true }
  const favs = new Map<string, Set<string>>([[nikol.id, new Set(['ex-0000', 'ex-0007', 'ex-0006'])]])
  const searches: (SavedSearch & { user_id: string })[] = [{ id: 'd-s1', user_id: nikol.id, label: 'Варна, Двустаен, до 550 €', query: { city: 'Варна', kinds: ['two'], max: 550 }, seen_at: iso(60 * 30), created_at: iso(60 * 24 * 6) }]
  const reports: Report[] = [
    { id: 'd-r1', listing_id: 'ex-0014', reason: 'rented', note: 'Звънях, каза, че е дадена от миналата седмица.', created_at: iso(130), listing: null, reporter: 'Георги' },
    { id: 'd-r2', listing_id: 'd-hold01', reason: 'broker', note: 'Същата квартира я видях в сайта на агенция.', created_at: iso(75), listing: null, reporter: 'Силвия' },
  ]
  const proofs: Proof[] = [{ id: 'd-p1', owner_id: 'ex-o0003', listing_id: 'ex-0003', created_at: iso(200), url: null, owner: 'Димитър', listing: null }]
  const bans = new Map<string, { banned_at: string; note: string | null }>()
  const letters: Letter[] = [{ id: 'p0', topic: 'question', name: 'Деница', email: 'denitsa@primer.bg', body: 'Здравейте! Мога ли да пусна стая, ако и аз съм под наем в апартамента?', page: '/faq', created_at: new Date(Date.now() - 5 * 3600e3).toISOString() }]
  const site: Site = { operator: null, operator_id: null, operator_vat: null, operator_address: null, operator_email: null, operator_phone: null }

  const slots: SlotRow[] = []
  listings.forEach((l, i) => {
    for (const [d, h, m] of [[1, 18, 0], [2, 11, 0], [2, 11, 30], [3, 10, 30], [5, 18, 30], [6, 12, 0]] as const) {
      const t = addDays(now(), d + (i % 2)); t.setHours(h, m, 0, 0)
      slots.push({ id: uid('sl'), listing_id: l.id, starts_at: t.toISOString(), minutes: 20, taken: false, ring_id: null })
    }
  })

  const notify = (user_id: string, kind: string, listing_id: string | null, ring_id: string | null, body: string | null = null, minAgo = 0, read = false) =>
    notices.unshift({ id: ++seq, user_id, kind, listing_id, ring_id, body, created_at: iso(minAgo), read_at: read ? iso(minAgo) : null })
  const seedRing = (listing_id: string, tenant: Person, card: Ring['card'], note: string, status: Ring['status'], minAgo: number, chat: [who: 't' | 'o', text: string, minAgo: number][] = []) => {
    const l = by(listing_id)
    const r: RingRow = { id: uid('r'), listing_id: l.id, tenant_id: tenant.id, owner_id: l.owner_id, status, note, card, created_at: iso(minAgo), answered_at: status === 'ringing' ? null : iso(Math.max(minAgo - 40, 1)), last_at: iso(chat.length ? chat[chat.length - 1]![2] : minAgo) }
    rings.push(r)
    for (const [w, body, m] of chat) messages.push({ id: ++seq, ring_id: r.id, sender_id: w === 't' ? tenant.id : l.owner_id, body, created_at: iso(m), read_at: iso(m) })
    return r
  }
  const { phone: _p, ...nikolCard } = cards.get(nikol.id)!
  void _p
  // звънците на Мария
  seedRing('ex-0000', georgi, { work: 'Инженер в пристанището', people: 1, smoker: false, move_in: ymd(addDays(now(), 10)), stay_months: 18, about: 'Местя се от Русе за новата работа. Тих съм, имам колело.' }, 'Здравейте! Кварталът е точно до работата ми. Мога да дойда на оглед всяка вечер след шест.', 'ringing', 24)
  seedRing('ex-0000', silvia, { work: 'Медицинска сестра и готвач', people: 2, pets: 'Куче, 9 кг, на 6 години', smoker: false, move_in: ymd(addDays(now(), 21)), stay_months: 36, about: 'Двама сме, с едно старо и мързеливо куче. На сегашното място сме от четири години.' }, 'Видях, че приемате кучета, и направо се зарадвах.', 'ringing', 95)
  seedRing('ex-0000', lukas, { work: 'Студент по медицина, трети курс', people: 1, smoker: false, move_in: ymd(addDays(now(), 30)), stay_months: 36, about: 'От Лайпциг съм, говоря малко български. Плащам навреме, родителите ми са гаранти.' }, 'Добър ден! Извинете за българския.', 'ringing', 220)
  const open1 = seedRing('ex-0000', desi, { work: 'Графичен дизайнер', people: 2, smoker: false, stay_months: 24, about: 'С дъщеря ми, на девет години.' }, 'Здравейте, търсим нещо близо до училището в Чайка.', 'open', 60 * 26, [
    ['o', 'Здравей, Деси! Училището е на пет минути. Избери си час за оглед.', 60 * 25], ['t', 'Чудесно, записах се. Има ли къде да си оставим тротинетката?', 60 * 3], ['o', 'Има, във входа до мазетата. До скоро!', 60 * 2]])
  const s1 = slots.find((s) => s.listing_id === 'ex-0000')!; s1.ring_id = open1.id; s1.taken = true
  notify(maria.id, 'ring', 'ex-0000', rings[0]!.id, 'Георги', 24)
  notify(maria.id, 'ring', 'ex-0000', rings[1]!.id, 'Силвия', 95)
  notify(maria.id, 'still_free', 'd-asleep', null, null, 60 * 24 * 2, true)
  // звънците на Никол
  const g = seedRing('ex-0002', nikol, nikolCard, 'Здравейте! Търсим жилище с кабинет, а вашата остъклена тераса изглежда чудесна за това.', 'open', 60 * 20, [
    ['o', 'Здравей, Никол! Терасата е топла и през зимата, ползвах я за същото. Елате да я видите.', 60 * 19], ['t', 'Супер! Котката ни проблем ли е?', 60 * 18], ['o', 'Никакъв, и аз имам две.', 70]])
  messages[messages.length - 1]!.read_at = null
  seedRing('ex-0003', nikol, nikolCard, 'Здравейте, свободна ли е още?', 'ringing', 160)
  seedRing('ex-0005', nikol, nikolCard, 'Много ни хареса дворът със смокинята.', 'declined', 60 * 50)
  notify(nikol.id, 'message', 'ex-0002', g.id, 'Никакъв, и аз имам две.', 70)
  notify(nikol.id, 'opened', 'ex-0002', g.id, null, 60 * 19, true)
  notify(boss.id, 'report', 'd-hold01', null, null, 75)

  const full = (r: RingRow): Ring => {
    const mine = messages.filter((m) => m.ring_id === r.id)
    const last = mine[mine.length - 1]
    const id = roleIds[role]
    return { ...clone(r), listing: clone(by(r.listing_id)), tenant: people.get(r.tenant_id)!, owner: people.get(r.owner_id)!, last: last ? { body: last.body, sender_id: last.sender_id } : null, unread: mine.filter((m) => m.sender_id !== id && !m.read_at).length }
  }
  const ringOf = (id: string) => { const r = rings.find((x) => x.id === id); if (!r || (r.tenant_id !== me() && r.owner_id !== me())) throw new ApiError('not_found'); return r }
  const mineListing = (id: string) => { const l = by(id); if (l.owner_id !== me()) throw new ApiError('not_found'); return l }
  const say = (ring_id: string, sender_id: string, body: string) => {
    const r = rings.find((x) => x.id === ring_id)!
    messages.push({ id: ++seq, ring_id, sender_id, body, created_at: iso(), read_at: null }); r.last_at = iso()
    const to = sender_id === r.tenant_id ? r.owner_id : r.tenant_id
    if (!notices.some((x) => x.user_id === to && x.ring_id === ring_id && x.kind === 'message' && !x.read_at)) notify(to, 'message', r.listing_id, ring_id, body)
    emit('messages', 'rings', 'notices')
  }
  const openRing = (r: RingRow, text?: string) => {
    r.status = 'open'; r.answered_at = iso(); r.last_at = iso(); notify(r.tenant_id, 'opened', r.listing_id, r.id)
    if (text) say(r.id, r.owner_id, text); else emit('rings', 'notices')
  }
  const reply = (body: string) =>
    /оглед|час|видя|дойд/i.test(body) ? 'Избери си час от графика горе, аз съм там десет минути по-рано.'
    : /депозит|капаро/i.test(body) ? 'Депозитът е един наем и се връща при освобождаване. Нищо не се превежда преди оглед и договор.'
    : /сметк|ток|парно|отопл/i.test(body) ? 'Сметките са честни, както в обявата. Мога да ти покажа последните.'
    : /куче|котк|любим/i.test(body) ? 'Нямам нищо против, стига да не дращи дограмата.'
    : 'Да, разбира се. Ела да видиш мястото и ще говорим спокойно.'

  const meFull = (): Me | null => { const id = roleIds[role]; const p = id ? people.get(id) : null; return p ? { ...p, email: `${role}@primer.test`, admin: role === 'admin' } : null }
  const inspect = (l: ListingFields & { title: string | null; about: string | null }) => {
    const text = `${l.title ?? ''} ${l.about ?? ''}`.toLowerCase()
    if (/(\+|00)?\s?(359|0)[\s\-./]?8[789]([\s\-./]?\d){7}/.test(text)) throw new ApiError('phone_in_text')
    const clean = text.replace(/(без|не съм|не сме)\s+(\S+\s+){0,2}?(посредни|комисион|агенци|брокер)\S*/g, ' ').replace(/(посредни|агенци|брокер)\S*\s*,?\s*(моля\s+)?(да\s+)?не\s+\S*/g, ' ')
    return /(комисион|агенци|брокер|посредни)/.test(clean) ? ['broker_words'] : []
  }

  return {
    mode: 'demo',
    role: () => role,
    landlord: maria.id,
    setRole(r) { role = r; emit('session', 'rings', 'notices') },
    bare: () => bare,
    setBare(b) { bare = b; role = b ? 'guest' : 'tenant'; barely() },
    onBare(f) { barely = f },
    async me() { return meFull() },
    async signIn() { await wait(300); role = 'tenant'; emit('session') },
    async signUp(name) { await wait(400); nikol.name = name || nikol.name; role = 'tenant'; emit('session'); return { confirm: false } },
    async signOut() { role = 'guest'; emit('session') },
    async resetPassword() { await wait(300) },
    recovering: () => false,
    async openLetter() { await wait(300) },
    async mailNews() { return { ...mailNews } },
    async setMailNews(what, on) { await wait(200); mailNews[what] = on },
    async stopMail(token) { await wait(200); mailNews[token.includes('.match.') ? 'match' : 'all'] = false },
    async setPassword() { await wait(300) },
    async saveName(name) { people.get(me())!.name = name; emit('session') },
    async deleteMe() { role = 'guest'; emit('session') },
    async exportMe() { const id = me(); return { профил: people.get(id), визитка: cards.get(id), обяви: listings.filter((l) => l.owner_id === id).map(({ photos: _x, owner: _o, ...l }) => l), звънения: rings.filter((r) => r.tenant_id === id || r.owner_id === id), съобщения: messages.filter((m) => m.sender_id === id) } },

    async card() { return { ...(cards.get(me()) ?? {}) } },
    async saveCard(c) { await wait(); cards.set(me(), { ...c }) },

    async search(q) { await wait(); return bare ? [] : clone(sorted(listings.filter((l) => l.status === 'active' && l.review === 'ok' && matches(l, q)), q)) },
    async listing(id) { await wait(80); try { return clone(by(id)) } catch { return null } },
    async queue(id) { return rings.filter((r) => r.listing_id === id && r.status === 'ringing').length + (id === 'ex-0008' ? 10 : 0) },
    async slots(id) { return slots.filter((s) => s.listing_id === id && new Date(s.starts_at) > now()).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map(({ ring_id: _r, ...s }) => ({ ...s })) },
    async priceCheck(city, _kind, area) {
      const m2 = ({ София: 9.6, Варна: 8.8, Бургас: 8.3, Пловдив: 7.4, Русе: 6.3 } as Record<string, number>)[city]
      return m2 ? { basis: 'city', low: Math.round(m2 * area * 0.85), mid: Math.round(m2 * area), high: Math.round(m2 * area * 1.2), source: 'alo.bg', as_of: '2026-10-23', eur_m2: m2 } : null
    },
    async favorites() { return [...(favs.get(roleIds[role] ?? '') ?? [])] },
    async setFavorite(id, on) { const k = me(); const s = favs.get(k) ?? new Set(); if (on) s.add(id); else s.delete(id); favs.set(k, s); const l = by(id); l.saves += on ? 1 : -1 },
    async report(id, reason, note) { await wait(250); reports.unshift({ id: uid('rep'), listing_id: id, reason, note: note ?? null, created_at: iso(), listing: null, reporter: people.get(me())!.name }) },
    seen(id) { const l = listings.find((x) => x.id === id); if (l && l.owner_id !== roleIds[role]) l.views++ },

    async mine() { const id = me(); return clone(listings.filter((l) => l.owner_id === id)) },
    async save(f, place, id) {
      await wait(200)
      if (id) { const l = mineListing(id); Object.assign(l, f); places.set(id, place); return id }
      const owner = people.get(me())!
      const l: Listing = { ...f, id: uid('l'), code: Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join(''), owner_id: owner.id, owner, status: 'draft', review: 'ok', flags: [], views: 0, saves: 0, created_at: iso(), published_at: null, confirmed_at: iso(), photos: [] }
      listings.unshift(l); places.set(l.id, place); return l.id
    },
    async place(id) { return places.get(id) ?? null },
    async addPhoto(id, file, pos) { const p: Photo = { id: uid('ph'), pos, url: URL.createObjectURL(file) }; const l = mineListing(id); l.photos = [...l.photos, p].sort((a, b) => a.pos - b.pos); return { ...p } },
    async removePhoto(p) { for (const l of listings) l.photos = l.photos.filter((x) => x.id !== p.id) },
    async sortPhotos(ids) { for (const l of listings) if (l.photos.some((p) => ids.includes(p.id))) l.photos = l.photos.map((p) => ({ ...p, pos: ids.indexOf(p.id) })).sort((a, b) => a.pos - b.pos) },
    async publish(id) {
      await wait(500); const l = mineListing(id)
      if (l.photos.length < 3) throw new ApiError('need_photos')
      const flags = inspect(l); l.status = 'active'; l.review = flags.length ? 'hold' : 'ok'; l.flags = flags; l.confirmed_at = iso(); l.published_at ??= iso()
      for (let d = 1; d <= 3 && !slots.some((s) => s.listing_id === id); d++) void d
      return { review: l.review as 'ok' | 'hold', flags, code: l.code }
    },
    async setStatus(id, s) { const l = mineListing(id); l.status = s; if (s === 'rented') for (const r of rings) if (r.listing_id === id && r.status === 'ringing') { r.status = 'closed'; notify(r.tenant_id, 'rented', id, r.id) } emit('rings') },
    async confirm(id) { const l = mineListing(id); l.confirmed_at = iso() },
    async remove(id) { mineListing(id); listings.splice(listings.findIndex((l) => l.id === id), 1); for (let i = rings.length - 1; i >= 0; i--) if (rings[i]!.listing_id === id) rings.splice(i, 1); emit('rings') },
    async addSlots(listing_id, at) { mineListing(listing_id); for (const t of at) if (!slots.some((s) => s.listing_id === listing_id && s.starts_at === t)) slots.push({ id: uid('sl'), listing_id, starts_at: t, minutes: 20, taken: false, ring_id: null }) },
    async removeSlot(id) { const i = slots.findIndex((s) => s.id === id); if (i >= 0) slots.splice(i, 1) },
    async sendProof(_f, listing_id) { await wait(400); proofs.unshift({ id: uid('pr'), owner_id: me(), listing_id: listing_id ?? null, created_at: iso(), url: null, owner: people.get(me())!.name, listing: null }) },

    async rings() { const id = me(); return rings.filter((r) => r.tenant_id === id || r.owner_id === id).sort((a, b) => b.last_at.localeCompare(a.last_at)).map(full) },
    async ring(listingId, note) {
      await wait(350); const id = me(); const l = by(listingId)
      if (l.owner_id === id) throw new ApiError('own_listing')
      if (rings.some((r) => r.listing_id === l.id && r.tenant_id === id)) throw new ApiError('already_rang')
      const c = cards.get(id); if (!c?.work || !c.people) throw new ApiError('need_card')
      if (l.id === 'ex-0008') throw new ApiError('queue_full')
      const { phone: _x, ...card } = c
      const r: RingRow = { id: uid('r'), listing_id: l.id, tenant_id: id, owner_id: l.owner_id, status: 'ringing', note: note?.trim() || null, card, created_at: iso(), answered_at: null, last_at: iso() }
      rings.push(r); notify(l.owner_id, 'ring', l.id, r.id, people.get(id)!.name); emit('rings', 'notices')
      if (l.owner_id !== maria.id) setTimeout(() => { if (r.status === 'ringing') openRing(r, `Здравей, ${people.get(id)!.name}! Отворих ти. Квартирата е свободна, избери си час за оглед.`) }, 4200)
      return r.id
    },
    async answer(id, open, text) { await wait(250); const r = ringOf(id); if (r.owner_id !== me()) throw new ApiError('not_found'); const o = people.get(r.owner_id)!; o.rings_answered++; if (open) openRing(r, text?.trim() || undefined); else { r.status = 'declined'; r.answered_at = iso(); r.last_at = iso(); notify(r.tenant_id, 'declined', r.listing_id, r.id); emit('rings', 'notices') } },
    async leave(id) { const r = ringOf(id); r.status = r.status === 'ringing' ? 'cancelled' : 'closed'; r.last_at = iso(); for (const s of slots) if (s.ring_id === id) { s.ring_id = null; s.taken = false } emit('rings') },
    async contact(id) { const r = ringOf(id); if (r.status !== 'open') return null; const other = r.tenant_id === me() ? r.owner_id : r.tenant_id; return { phone: cards.get(other)?.phone ?? '0888 555 0' + String(10 + (seq % 89)), ...(places.get(r.listing_id) ?? { address: null, bell: null, note: null }) } },
    async messages(id) { ringOf(id); return clone(messages.filter((m) => m.ring_id === id)) },
    async send(id, body) {
      const r = ringOf(id); if (r.status !== 'open') throw new ApiError('not_open'); const from = me(); say(id, from, body.trim())
      if (from === nikol.id && r.owner_id !== maria.id) setTimeout(() => say(id, r.owner_id, reply(body)), 2600)
      else if (from === maria.id && r.tenant_id !== nikol.id) setTimeout(() => say(id, r.tenant_id, 'Чудесно, благодаря! Записвам се за оглед.'), 2600)
    },
    async markRead(id) { const k = roleIds[role]; let hit = false; for (const m of messages) if (m.ring_id === id && m.sender_id !== k && !m.read_at) { m.read_at = iso(); hit = true } for (const x of notices) if (x.user_id === k && x.ring_id === id && !x.read_at) { x.read_at = iso(); hit = true } if (hit) emit('rings', 'notices') },
    async viewings() {
      const id = me()
      return slots.filter((s) => s.ring_id).flatMap((s): Viewing[] => { const r = rings.find((x) => x.id === s.ring_id)!; if (r.tenant_id !== id && r.owner_id !== id) return []; const own = r.owner_id === id; return [{ slot_id: s.id, ring_id: r.id, listing_id: s.listing_id, starts_at: s.starts_at, minutes: s.minutes, as_owner: own, with_name: people.get(own ? r.tenant_id : r.owner_id)!.name }] }).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    },
    async bookSlot(id) {
      await wait(200); const s = slots.find((x) => x.id === id); if (!s) throw new ApiError('slot_gone'); if (s.ring_id) throw new ApiError('slot_taken')
      const r = rings.find((x) => x.listing_id === s.listing_id && x.tenant_id === me() && x.status === 'open'); if (!r) throw new ApiError('not_open')
      for (const x of slots) if (x.ring_id === r.id) { x.ring_id = null; x.taken = false }
      s.ring_id = r.id; s.taken = true; notify(r.owner_id, 'viewing', s.listing_id, r.id, s.starts_at); emit('rings', 'notices')
    },
    async cancelSlot(id) { const s = slots.find((x) => x.id === id); if (s?.ring_id) { const r = rings.find((x) => x.id === s.ring_id)!; notify(r.tenant_id === me() ? r.owner_id : r.tenant_id, 'viewing_off', s.listing_id, r.id, s.starts_at); s.ring_id = null; s.taken = false; emit('rings', 'notices') } },

    async notices() { const k = roleIds[role]; return clone(notices.filter((x) => x.user_id === k)) },
    async readNotices(ids) { for (const x of notices) if (ids.includes(x.id)) x.read_at ??= iso(); emit('notices') },
    subscribe(cb) { subs.add(cb); return () => { subs.delete(cb) } },

    async searches() { const k = me(); return clone(searches.filter((s) => s.user_id === k)).map((s) => ({ ...s, fresh: listings.filter((l) => l.status === 'active' && l.review === 'ok' && (l.published_at ?? '') > s.seen_at && matches(l, s.query)).length })) },
    async saveSearch(label, query) { searches.unshift({ id: uid('s'), user_id: me(), label, query, seen_at: iso(), created_at: iso() }) },
    async removeSearch(id) { searches.splice(searches.findIndex((s) => s.id === id), 1) },
    async touchSearch(id) { const s = searches.find((x) => x.id === id); if (s) s.seen_at = iso() },

    async overview() { if (role !== 'admin') throw new ApiError('not_admin'); return { people: 1284, people_week: 96, live: listings.filter((l) => l.status === 'active' && l.review === 'ok').length, hold: listings.filter((l) => l.review === 'hold').length, rented: 212, rings_week: 341, opened_week: 268, reports: reports.length, proofs: proofs.length } },
    async holds() { return clone(listings.filter((l) => l.review === 'hold' && l.status === 'active')) },
    async blocked() { return clone(listings.filter((l) => l.review === 'blocked' && !bans.has(l.owner_id))) },
    async banned() { return [...bans].map(([id, b]) => ({ id, name: people.get(id)!.name, ...b })) },
    async reports() { return reports.map((r) => ({ ...r, listing: clone(listings.find((l) => l.id === r.listing_id) ?? null) })) },
    async proofs() { return proofs.map((p) => ({ ...p, listing: clone(listings.find((l) => l.id === p.listing_id) ?? null) })) },
    async review(id, v, reason) { await wait(); const l = by(id); l.review = v; l.review_note = v === 'blocked' ? reason ?? null : null; if (v === 'ok') l.flags = []; for (let i = reports.length - 1; i >= 0; i--) if (reports[i]!.listing_id === id) reports.splice(i, 1) },
    async decideProof(id, ok) { await wait(); const i = proofs.findIndex((p) => p.id === id); const p = proofs[i]; if (p) { if (ok) people.get(p.owner_id)!.owner_checked_at = iso(); proofs.splice(i, 1) } },
    async ban(userId, on, reason) {
      const was = bans.get(userId)
      for (const l of listings) if (l.owner_id === userId) { if (on && l.review !== 'blocked') { l.review = 'blocked'; l.review_note = reason ?? null } else if (!on && was && l.review === 'blocked' && l.review_note === was.note) { l.review = 'ok'; l.review_note = null; l.flags = [] } }
      if (on) bans.set(userId, { banned_at: iso(), note: reason ?? null }); else bans.delete(userId)
    },
    async closeReport(id) { reports.splice(reports.findIndex((r) => r.id === id), 1) },
    async write(l) { letters.unshift({ ...l, id: 'p' + letters.length, created_at: new Date().toISOString() }) },
    async letters() { return [...letters] },
    async closeLetter(id) { letters.splice(letters.findIndex((x) => x.id === id), 1) },
    async site() { return { ...site } },
    async saveSite(s) { Object.assign(site, s) },
  }
}
