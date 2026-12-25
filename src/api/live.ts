import { createClient, type EmailOtpType, type PostgrestError } from '@supabase/supabase-js'
import { extOf, prepare } from '../lib/photo'
import { sorted } from '../lib/match'
import type { Query } from '../lib/parse'
import { ApiError, type Api, type Card, type Letter, type Listing, type Message, type Notice, type Person, type Photo, type Proof, type Report, type Ring, type SavedSearch, type Site, type Slot, type Topic, type Viewing } from './types'

const PERSON = 'id,name,patch,owner_checked_at,rings_got,rings_answered,answer_minutes,created_at'
const LISTING = `*,photos:listing_photos(id,path,pos,w,h),owner:profiles!listings_owner_id_fkey(${PERSON})`

const AUTH: Record<string, string> = {
  invalid_credentials: 'bad_login', email_not_confirmed: 'not_confirmed', user_already_exists: 'exists', email_exists: 'exists', weak_password: 'weak_password',
  email_address_not_authorized: 'mail_off', over_email_send_rate_limit: 'rate', over_request_rate_limit: 'rate',
}
const fail = (e: { message: string; code?: string } | PostgrestError): never => {
  if (/fetch|network/i.test(e.message)) throw new ApiError('offline', e.message)
  // базата още не познава функцията: новият код е пуснат преди промяната в нея
  if (e.code === 'PGRST202') throw new ApiError('no_box', e.message)
  throw new ApiError(e.code && AUTH[e.code] ? AUTH[e.code]! : /^[a-z_]+$/.test(e.message) ? e.message : 'unknown', e.message)
}
type Res<T> = { data: T; error: PostgrestError | null }
const ok = async <T,>(p: PromiseLike<Res<T>>): Promise<NonNullable<T>> => { const { data, error } = await p; if (error) fail(error); return data as NonNullable<T> }

export function createLive(url: string, key: string): Api {
  // линкът за нова парола идва с type=recovery; четем го, преди клиентът да изчисти адреса
  let recovering = /[#&?]type=recovery/.test(location.hash + location.search)
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  // собствените ни действия се виждат веднага, без да чакат вестта от базата
  const subs = new Set<(t: Topic) => void>()
  const tell = (...t: Topic[]) => { for (const x of t) subs.forEach((f) => f(x)) }
  const then = <A extends unknown[], R>(f: (...a: A) => Promise<R>, ...t: Topic[]) => async (...a: A) => { const r = await f(...a); tell(...t); return r }
  const uid = async () => { const { data } = await sb.auth.getSession(); const id = data.session?.user.id; if (!id) throw new ApiError('not_signed_in'); return id }
  const photoUrl = (path: string) => sb.storage.from('photos').getPublicUrl(path).data.publicUrl
  let energy = false
  const fix = (l: Listing): Listing => (energy ||= 'energy_class' in l, { ...l, photos: [...(l.photos ?? [])].sort((a, b) => a.pos - b.pos).map((p) => ({ ...p, url: p.path ? photoUrl(p.path) : undefined })) as Photo[] })
  const rpc = async <T = null,>(fn: string, args: Record<string, unknown> = {}) => { const { data, error } = await sb.rpc(fn, args); if (error) fail(error); return data as T }

  const apply = (q: Query) => {
    let r = sb.from('listings').select(LISTING).eq('status', 'active').eq('review', 'ok')
    if (q.city) r = r.eq('city', q.city)
    if (q.districts?.length) r = r.in('district', q.districts)
    if (q.kinds?.length) r = r.in('kind', q.kinds)
    if (q.min) r = r.gte('price', q.min)
    if (q.max) r = r.lte('price', q.max)
    if (q.area) r = r.gte('area', q.area)
    if (q.pets) r = r.neq('pets', 'no')
    if (q.students) r = r.eq('students', true)
    if (q.registration) r = r.eq('registration', true)
    if (q.furnished) r = q.furnished === 'full' ? r.in('furnished', ['full', 'part']) : r.eq('furnished', q.furnished)
    if (q.perks?.length) r = r.contains('perks', q.perks)
    if (q.people) r = r.or(`max_people.is.null,max_people.gte.${q.people}`)
    if (q.freeBy) r = r.lte('free_from', q.freeBy)
    return r
  }

  return {
    mode: 'live',
    async me() {
      const { data } = await sb.auth.getSession(); const u = data.session?.user; if (!u) return null
      const [p, a] = await Promise.all([ok(sb.from('profiles').select(PERSON).eq('id', u.id).maybeSingle()), ok(sb.from('admins').select('user_id').eq('user_id', u.id))])
      return p ? { ...(p as unknown as Person), email: u.email ?? '', admin: a.length > 0 } : null
    },
    async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) fail(error) },
    async signUp(name, email, password) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: location.origin + import.meta.env.BASE_URL } })
      if (error) fail(error)
      if (data.user && data.user.identities?.length === 0) throw new ApiError('exists')
      return { confirm: !data.session }
    },
    async signOut() { await sb.auth.signOut({ scope: 'local' }) },
    async resetPassword(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + import.meta.env.BASE_URL + 'az' }); if (error) fail(error) },
    recovering: () => recovering,
    async mailNews() { const { data, error } = await sb.from('quiet').select('what'); const off = data?.map((x) => x.what as string); return error || !off ? null : { all: !off.includes('all'), match: !off.includes('match') } },
    async setMailNews(what, on) { const user_id = await uid(); await ok(on ? sb.from('quiet').delete().eq('user_id', user_id).eq('what', what).select('what') : sb.from('quiet').upsert({ user_id, what }, { onConflict: 'user_id,what', ignoreDuplicates: true }).select('what')) },
    async stopMail(p_token) { await rpc('mail_stop', { p_token }) },
    async openLetter(token, kind) {
      const { error } = await sb.auth.verifyOtp({ token_hash: token, type: kind as EmailOtpType })
      if (error) throw new ApiError(/fetch|network/i.test(error.message) ? 'offline' : 'old_link', error.message)
      if (kind === 'recovery') recovering = true
    },
    async setPassword(password) { const { error } = await sb.auth.updateUser({ password }); if (error) fail(error); recovering = false },
    async saveName(name) { await ok(sb.from('profiles').update({ name }).eq('id', await uid()).select('id')) },
    async deleteMe() {
      const id = await uid()
      // снимките и непрегледаните документи не са в базата и не изчезват сами с профила
      for (const box of ['photos', 'proofs']) {
        const { data: files } = await sb.storage.from(box).list(id, { limit: 1000 })
        if (files?.length) await sb.storage.from(box).remove(files.map((f) => `${id}/${f.name}`))
      }
      await rpc('delete_me'); await sb.auth.signOut({ scope: 'local' })
    },
    async exportMe() {
      const id = await uid(); const mine = (await ok(sb.from('listings').select('id').eq('owner_id', id))).map((x) => x.id as string)
      const [p, c, l, a, h, r, m, f, s, n, g, d, q] = await Promise.all([['profiles', 'id'], ['cards', 'user_id'], ['listings', 'owner_id'], ['listing_places', 'listing_id'], ['slots', 'listing_id'], ['rings', ''], ['messages', ''], ['favorites', 'user_id'], ['searches', 'user_id'], ['notices', 'user_id'], ['reports', 'reporter_id'], ['proofs', 'owner_id'], ['quiet', 'user_id']].map(async ([t, col]) => {
        const x = sb.from(t!).select(t === 'profiles' ? PERSON : t === 'slots' ? 'id,listing_id,starts_at,minutes,taken' : '*')
        const { data } = await (col === 'listing_id' ? x.in(col, mine) : col ? x.eq(col, id) : x); return data ?? []
      }))
      return { профил: p, визитка: c, обяви: l, адреси: a, часове: h, звънения: r, съобщения: m, любими: f, търсения: s, известия: n, сигнали: g, документи: d, спрени_писма: q }
    },

    async card() { const id = await uid(); const { data, error } = await sb.from('cards').select('*').eq('user_id', id).maybeSingle(); if (error) fail(error); return (data ?? {}) as Card },
    async saveCard(c) { const user_id = await uid(); const { phone, work, people, pets, smoker, move_in, stay_months, about } = c; await ok(sb.from('cards').upsert({ user_id, phone: phone || null, work: work || null, people: people || null, pets: pets || null, smoker: smoker ?? null, move_in: move_in || null, stay_months: stay_months || null, about: about || null }).select('user_id')) },

    async search(q) { const rows = await ok(apply(q).order('confirmed_at', { ascending: false }).limit(120)); return sorted((rows as unknown as Listing[]).map(fix), q) },
    async listing(id) {
      const col = /^[0-9a-f-]{36}$/i.test(id) ? 'id' : 'code'
      const { data, error } = await sb.from('listings').select(LISTING).eq(col, col === 'code' ? id.toUpperCase() : id).maybeSingle()
      if (error) fail(error)
      return data ? fix(data as unknown as Listing) : null
    },
    queue: (id) => rpc<number>('listing_queue', { p_listing: id }),
    async slots(id) { return (await ok(sb.from('slots').select('id,listing_id,starts_at,minutes,taken').eq('listing_id', id).gt('starts_at', new Date().toISOString()).order('starts_at'))) as Slot[] },
    priceCheck: (p_city, p_kind, p_area, p_district) => rpc('price_check', { p_city, p_kind, p_area, p_district: p_district ?? null }),
    async favorites() { const { data } = await sb.auth.getSession(); if (!data.session) return []; return (await ok(sb.from('favorites').select('listing_id'))).map((x) => x.listing_id as string) },
    async setFavorite(id, on) { const u = await uid(); if (on) { const { error } = await sb.from('favorites').insert({ listing_id: id }); if (error && error.code !== '23505') fail(error) } else await ok(sb.from('favorites').delete().eq('user_id', u).eq('listing_id', id).select('listing_id')) },
    report: (p_listing, p_reason, p_note) => rpc('report_listing', { p_listing, p_reason, p_note: p_note ?? null }),
    seen(id) { void sb.rpc('count_view', { p_listing: id }) },

    async mine() { return ((await ok(sb.from('listings').select(LISTING).eq('owner_id', await uid()).order('created_at', { ascending: false }))) as unknown as Listing[]).map(fix) },
    async save({ energy_class, energy_kwh, ...rest }, place, id) {
      // полетата за енергия се пращат само ако базата вече ги познава или има какво да се запише
      const f = energy_class || energy_kwh || energy ? { ...rest, energy_class: energy_class ?? null, energy_kwh: energy_kwh ?? null } : rest
      const row = id ? await ok(sb.from('listings').update(f).eq('id', id).select('id').single()) : await ok(sb.from('listings').insert(f).select('id').single())
      const listing_id = (row as { id: string }).id
      await ok(sb.from('listing_places').upsert({ listing_id, ...place }).select('listing_id'))
      return listing_id
    },
    async place(id) { const { data, error } = await sb.from('listing_places').select('address,bell,note').eq('listing_id', id).maybeSingle(); if (error) fail(error); return data },
    async addPhoto(listing_id, file, pos) {
      const u = await uid(); const p = await prepare(file); const path = `${u}/${crypto.randomUUID()}.${extOf(p.blob)}`
      const up = await sb.storage.from('photos').upload(path, p.blob, { contentType: p.blob.type, cacheControl: '31536000' }); if (up.error) throw new ApiError('file', up.error.message)
      const row = await ok(sb.from('listing_photos').insert({ listing_id, path, pos, w: p.w, h: p.h, dhash: p.dhash.toString() }).select('id,path,pos,w,h').single())
      return { ...(row as Photo), url: photoUrl(path) }
    },
    async removePhoto(p) { await ok(sb.from('listing_photos').delete().eq('id', p.id).select('id')); if (p.path) await sb.storage.from('photos').remove([p.path]) },
    async sortPhotos(ids) { await Promise.all(ids.map((id, pos) => ok(sb.from('listing_photos').update({ pos }).eq('id', id).select('id')))) },
    publish: (p_id) => rpc('publish_listing', { p_id }),
    setStatus: (p_id, p_status) => rpc('set_listing_status', { p_id, p_status }),
    confirm: (p_id) => rpc('confirm_listing', { p_id }),
    async remove(id) {
      const ph = (await ok(sb.from('listing_photos').select('path').eq('listing_id', id))) as { path: string }[]
      await ok(sb.from('listings').delete().eq('id', id).select('id'))
      if (ph.length) await sb.storage.from('photos').remove(ph.map((x) => x.path))
    },
    async addSlots(listing_id, at) { const { error } = await sb.from('slots').upsert(at.map((starts_at) => ({ listing_id, starts_at })), { onConflict: 'listing_id,starts_at', ignoreDuplicates: true }); if (error) fail(error) },
    async removeSlot(id) { await ok(sb.from('slots').delete().eq('id', id).select('id')) },
    async sendProof(file, listing_id) {
      const u = await uid()
      const body = file.type === 'application/pdf' ? file : (await prepare(file, 2000)).blob
      const path = `${u}/${crypto.randomUUID()}.${extOf(body)}`
      const up = await sb.storage.from('proofs').upload(path, body, { contentType: body.type }); if (up.error) throw new ApiError('file', up.error.message)
      await ok(sb.from('proofs').insert({ listing_id: listing_id ?? null, path }).select('id'))
    },

    async rings() {
      const me = await uid()
      const rows = (await ok(sb.from('rings').select(`*,listing:listings!rings_listing_id_fkey(${LISTING}),tenant:profiles!rings_tenant_id_fkey(${PERSON}),owner:profiles!rings_owner_id_fkey(${PERSON}),messages(body,sender_id,read_at,id)`).order('last_at', { ascending: false }).limit(200))) as unknown as (Ring & { messages: { id: number; body: string; sender_id: string; read_at: string | null }[] })[]
      return rows.filter((r) => r.listing).map(({ messages, ...r }) => { const s = [...messages].sort((a, b) => a.id - b.id); const last = s[s.length - 1]; return { ...r, listing: fix(r.listing), last: last ? { body: last.body, sender_id: last.sender_id } : null, unread: s.filter((m) => m.sender_id !== me && !m.read_at).length } })
    },
    ring: then((p_listing: string, p_note?: string) => rpc<string>('ring_listing', { p_listing, p_note: p_note ?? null }), 'rings'),
    answer: then((p_ring: string, p_open: boolean, p_text?: string) => rpc<void>('answer_ring', { p_ring, p_open, p_text: p_text ?? null }), 'rings', 'notices'),
    leave: then((p_ring: string) => rpc<void>('leave_ring', { p_ring }), 'rings'),
    contact: (p_ring) => rpc('ring_contact', { p_ring }),
    async messages(id) { return (await ok(sb.from('messages').select('*').eq('ring_id', id).order('id').limit(500))) as Message[] },
    async send(ring_id, body) { const { error } = await sb.from('messages').insert({ ring_id, body: body.trim() }); if (error) fail(error.code === '42501' ? { message: 'not_open' } : error) },
    markRead: then((p_ring: string) => rpc<void>('mark_read', { p_ring }), 'notices'),
    viewings: () => rpc<Viewing[]>('my_viewings'),
    bookSlot: then((p_slot: string) => rpc<void>('book_slot', { p_slot }), 'rings'),
    cancelSlot: then((p_slot: string) => rpc<void>('cancel_slot', { p_slot }), 'rings'),

    async notices() { return (await ok(sb.from('notices').select('*').order('id', { ascending: false }).limit(60))) as Notice[] },
    async readNotices(ids) { if (ids.length) await ok(sb.from('notices').update({ read_at: new Date().toISOString() }).in('id', ids).select('id')) },
    subscribe(cb) {
      subs.add(cb)
      const on = (t: Topic) => () => cb(t)
      // домофонът слуша на живо само за влезли хора: на гост не му трябва, а и връзките са броени
      let ch: ReturnType<typeof sb.channel> | null = null
      const listen = (yes: boolean) => {
        if (!yes) { if (ch) void sb.removeChannel(ch); ch = null } else ch ??= sb.channel('domofon')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, on('messages'))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'rings' }, on('rings'))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'notices' }, on('notices')).subscribe()
      }
      const { data } = sb.auth.onAuthStateChange((e, session) => { if (e !== 'TOKEN_REFRESHED') setTimeout(() => { listen(!!session); cb('session') }, 0) })
      return () => { subs.delete(cb); data.subscription.unsubscribe(); listen(false) }
    },

    async searches() {
      const rows = (await ok(sb.from('searches').select('*').order('created_at', { ascending: false }))) as SavedSearch[]
      return Promise.all(rows.map(async (s) => { const fresh = await ok(apply(s.query).gt('published_at', s.seen_at).limit(20)); return { ...s, fresh: fresh.length } }))
    },
    async saveSearch(label, query) { await ok(sb.from('searches').insert({ label, query }).select('id')) },
    async removeSearch(id) { await ok(sb.from('searches').delete().eq('id', id).select('id')) },
    async touchSearch(id) { await ok(sb.from('searches').update({ seen_at: new Date().toISOString() }).eq('id', id).select('id')) },

    overview: () => rpc('admin_overview'),
    async holds() { return ((await ok(sb.from('listings').select(LISTING).eq('review', 'hold').eq('status', 'active').order('updated_at'))) as unknown as Listing[]).map(fix) },
    async blocked() { return ((await ok(sb.from('listings').select(LISTING).eq('review', 'blocked').order('updated_at', { ascending: false }).limit(100))) as unknown as Listing[]).map(fix) },
    banned: () => rpc('admin_banned'),
    async reports() {
      const rows = (await ok(sb.from('reports').select(`id,listing_id,reason,note,created_at,listing:listings!reports_listing_id_fkey(${LISTING}),reporter:profiles!reports_reporter_id_fkey(name)`).eq('status', 'new').order('created_at'))) as unknown as (Omit<Report, 'reporter'> & { reporter: { name: string } | null })[]
      return rows.map((r) => ({ ...r, listing: r.listing ? fix(r.listing) : null, reporter: r.reporter?.name ?? 'Съсед' }))
    },
    async proofs() {
      const rows = (await ok(sb.from('proofs').select(`id,owner_id,listing_id,path,created_at,owner:profiles!proofs_owner_id_fkey(name),listing:listings!proofs_listing_id_fkey(${LISTING})`).eq('status', 'new').order('created_at'))) as unknown as (Omit<Proof, 'owner' | 'url'> & { path: string | null; owner: { name: string } | null })[]
      return Promise.all(rows.map(async (p) => ({ ...p, listing: p.listing ? fix(p.listing) : null, owner: p.owner?.name ?? 'Съсед', url: p.path ? (await sb.storage.from('proofs').createSignedUrl(p.path, 600)).data?.signedUrl ?? null : null })))
    },
    review: (p_listing, p_review, p_reason) => rpc('admin_review', { p_listing, p_review, ...(p_reason && { p_reason }) }),
    async decideProof(p_proof, p_ok, p_note) { const path = await rpc<string | null>('admin_decide_proof', { p_proof, p_ok, p_note: p_note ?? null }); if (path) await sb.storage.from('proofs').remove([path]) },
    ban: (p_user, p_on, p_reason) => rpc('admin_ban', { p_user, p_on, ...(p_reason && { p_reason }) }),
    closeReport: (p_report) => rpc('admin_close_report', { p_report }),
    write: (l) => rpc('write_letter', { p_topic: l.topic, p_name: l.name, p_email: l.email, p_body: l.body, p_page: l.page ?? null }),
    async letters() { return (await ok(sb.from('letters').select('id,topic,name,email,body,page,created_at').is('done_at', null).order('created_at', { ascending: false }).limit(200))) as Letter[] },
    closeLetter: (p_letter) => rpc('admin_close_letter', { p_letter }),
    async site() { return (await ok(sb.from('site').select('*').single())) as Site },
    async saveSite(s) { await ok(sb.from('site').update({ ...s, updated_at: new Date().toISOString() }).eq('id', true).select('id')) },
  }
}
