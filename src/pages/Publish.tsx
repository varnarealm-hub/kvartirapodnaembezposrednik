import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { api } from '../api'
import { errorText, type Listing, type ListingFields, type Photo, type PlaceInfo, type PublishResult } from '../api/types'
import { cityByName } from '../data/cities'
import { CityOptions } from '../ui/CityOptions'
import { BUILDS, ENERGY, FURNISHED, HEATING, flagsText, KINDS, KIND_KEYS, PERKS, PERK_KEYS, type Build, type Energy, type Heating } from '../data/dict'
import { addDays, dayShort, eur, floorText, freeFrom, months, time, ymd } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Field, Pic, Pick, PickMany, Stepper, Switch } from '../ui/bits'
import { Ask, Fixes } from '../ui/Fixes'
import { Icon } from '../ui/icons'
import { ListingCard } from '../ui/ListingCard'
import { Paste } from '../ui/Paste'
import { tell } from '../lib/razkaz'
import { listingUrl } from '../lib/slug'
import { YearCostChart } from '../ui/YearCost'
import { Loading } from './Misc'

const KEY = 'vhodb-chernova'
// Фактите за жилището започват празни: каквото стои готово, лесно остава и невярно
const START: ListingFields = { kind: 'two', city: 'Варна', district: '', title: null, about: null, area: 0, floor: null, floors: null, build: null, price: 0, deposit: 0, fee: 0, bills_summer: null, bills_winter: null, heating: null, furnished: 'full', perks: [], pets: 'ask', smoking: false, students: true, registration: true, max_people: null, min_months: 12, free_from: ymd(new Date()), energy_class: null, energy_kwh: null }
const STEPS = ['Жилището', 'Цената', 'Правилата', 'Снимките', 'Огледите', 'Преглед'] as const
/** За примерната карта и подсказката, докато площта още не е написана */
const USUAL: Record<ListingFields['kind'], number> = { room: 16, studio: 40, two: 62, three: 88, four: 115, maison: 120, house: 120 }
type Draft = { f: Partial<ListingFields>; place?: PlaceInfo; id?: string; wait?: boolean }
/** Черновата стои в телефона. wait: чакаме профил, за да продължим към снимките. */
const readDraft = (): Draft | null => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return x ? (x.f ? x : { f: x }) : null } catch { return null } }
const digits = (v: string) => { const s = v.replace(/\D/g, ''); return s ? Number(s) : null }

export function Publish() {
  const { id: editId } = useParams()
  const { me, needMe, toast, oops } = useApp()
  const nav = useNavigate()
  const [params] = useSearchParams()
  // „Поправи текста“ отваря направо нужната стъпка: /pusni/…?stapka=3
  const [step, setStep] = useState(() => Math.min(Math.max(Number(params.get('stapka') ?? 1) - 1, 0), editId ? 5 : 0))
  const [draft] = useState(() => (editId ? null : readDraft()))
  const [f, setF] = useState<ListingFields>({ ...START, ...draft?.f })
  const [place, setPlace] = useState<PlaceInfo>(draft?.place ?? { address: null, bell: null, note: null })
  const [id, setId] = useState<string | undefined>(editId)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [up, setUp] = useState(0)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState<PublishResult | null>(null)
  const [wrote, setWrote] = useState('')
  // дошъл е от прегледа да смени едно нещо: оттам се връща с едно натискане
  const [fix, setFix] = useState(false)
  const [begun, setBegun] = useState(() => !!draft && !!(draft.f.district || draft.f.area || draft.f.price || draft.f.about || draft.place?.address))
  const top = useRef<HTMLDivElement>(null)

  const old = useLoad(async () => (editId ? ((await api.mine()).find((l) => l.id === editId) ?? (me?.admin ? await api.listing(editId) : null)) : null), [editId, me?.id])
  // домоуправителят поправя чужда обява: само я записва, без да я пуска от името на собственика
  const theirs = !!old.data && !!me && old.data.owner_id !== me.id
  useEffect(() => {
    const l = old.data
    if (!l) return
    setF(Object.fromEntries((Object.keys(START) as (keyof ListingFields)[]).map((k) => [k, l[k]])) as unknown as ListingFields)
    setPhotos(l.photos); setId(l.id)
    api.place(l.id).then((p) => p && setPlace(p), () => {})
  }, [old.data])
  const wait = useRef(!!draft?.wait)
  const keep = () => { if (!editId) try { localStorage.setItem(KEY, JSON.stringify({ f, place, id, wait: wait.current } satisfies Draft)) } catch { /* без памет */ } }
  useEffect(keep, [f, place, id, editId]) // eslint-disable-line react-hooks/exhaustive-deps
  // затворил е страницата по средата: снимките му са още тук
  useEffect(() => { if (me && !id && draft?.id) api.mine().then((x) => { const l = x.find((y) => y.id === draft.id && y.status === 'draft'); if (l) { setId(l.id); setPhotos(l.photos) } }, () => {}) }, [me?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // профилът е готов, тук или през писмото: продължаваме от снимките
  useEffect(() => { if (me && wait.current && !editId) { wait.current = false; void go(3) } }, [me?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (p: Partial<ListingFields>) => { setErr(''); setF((x) => ({ ...x, ...p })) }
  const city = cityByName(f.city)
  const size = f.area || USUAL[f.kind]
  const hint = useLoad(() => (f.kind === 'room' ? Promise.resolve(null) : api.priceCheck(f.city, f.kind, size).catch(() => null)), [f.city, f.kind, size])
  const preview = useMemo(() => ({ ...f, area: size, price: f.price || hint.data?.mid || 0, id: id ?? 'new', code: 'NOVA', owner_id: me?.id ?? '', status: 'draft', review: 'ok', flags: [], views: 0, saves: 0, created_at: '', published_at: null, confirmed_at: new Date().toISOString(), district: f.district || 'квартал', photos, owner: { ...(me ?? { id: '', name: 'Ти', patch: 'roza', rings_got: 0, rings_answered: 0, answer_minutes: null, created_at: '' }), owner_checked_at: me?.owner_checked_at ?? null } }) as Listing, [f, size, photos, me, id, hint.data])

  const problem = (s: number): string => {
    if (s === 0 && !f.district.trim()) return 'Избери квартал.'
    if (s === 0 && !f.area) return 'Напиши площта.'
    if (s === 0 && (f.area < 6 || f.area > 600)) return 'Провери квадратурата.'
    if (s === 0 && f.floor != null && f.floors != null && f.floor > f.floors) return 'Етажът е по-висок от сградата.'
    if (s === 1 && (f.price < 30 || f.price > 20000)) return 'Напиши месечния наем.'
    if (s === 1 && f.energy_kwh != null && (f.energy_kwh < 1 || f.energy_kwh > 2000)) return 'Провери разхода на енергия от сертификата.'
    if (s === 1 && f.bills_summer != null && f.bills_winter != null && f.bills_winter < f.bills_summer) return 'Зимните сметки са по-ниски от летните. Провери ги.'
    if (s === 3 && photos.length < 3) return 'Трябват поне 3 снимки.'
    return ''
  }
  const persist = async () => { const x = await api.save({ ...f, price: f.price || 500 }, place, id); setId(x); return x }
  const go = async (n: number) => {
    if (n > step) {
      for (let s = step; s < n; s++) { const p = problem(s); if (p) { setStep(s); setErr(p); return } }
      if (n >= 3 && !me) { wait.current = true; keep(); needMe('Обявата ти е запазена. За снимките ти трябва профил.', undefined, '/pusni'); return }
      if (n >= 3) { setBusy(true); try { await persist() } catch (e) { setErr(errorText(e)); oops(e); setBusy(false); return } setBusy(false) }
    }
    setErr(''); setStep(n); if (n === 5) setFix(false); top.current?.scrollIntoView({ block: 'start' })
  }
  const anew = () => { wait.current = false; setF(START); setPlace({ address: null, bell: null, note: null }); setId(undefined); setPhotos([]); setErr(''); setBegun(false) }
  const addFiles = async (files: FileList | File[]) => {
    const list = [...files].filter((x) => x.type.startsWith('image/')).slice(0, 14 - photos.length)
    if (!list.length) return
    setUp(list.length); setErr('')
    let pid = id
    try { pid ??= await persist() } catch (e) { oops(e); setUp(0); return }
    let pos = photos.length
    for (const file of list) { try { const p = await api.addPhoto(pid, file, pos++); setPhotos((x) => [...x, p]) } catch (e) { oops(e) } setUp((n) => n - 1) }
  }
  const move = (i: number, d: number) => setPhotos((x) => { const y = [...x]; const [p] = y.splice(i, 1); y.splice(i + d, 0, p!); void api.sortPhotos(y.map((q) => q.id)).catch(oops); return y })
  // щом екранът се смени, а не преди това: иначе телефонът задържа старото място и новото заглавие излиза извън екрана
  const shown = useRef(done)
  useLayoutEffect(() => { if (shown.current !== done) { shown.current = done; scrollTo(0, 0) } }, [done])
  const publish = async (mine?: boolean) => {
    setBusy(true)
    if (theirs) { try { await persist(); toast('Запазено. Собственикът ще научи какво е поправено.'); void nav(listingUrl(old.data!)) } catch (e) { setErr(errorText(e)); oops(e) } finally { setBusy(false) } return }
    try { const pid = await persist(); const r = await api.publish(pid, mine); setDone((d) => ({ ...r, cleaned: r.cleaned || d?.cleaned })); if (r.review !== 'ask' && r.review !== 'fix') try { localStorage.removeItem(KEY) } catch { /* без памет */ } } catch (e) { setErr(errorText(e)); toast(errorText(e), { bad: true }) } finally { setBusy(false) }
  }

  if (editId && old.loading) return <div className="wrap band"><Loading /></div>
  if (done?.review === 'ask') return (
    <section className="band"><div className="wrap donepage">
      <Ask big flags={done.flags} why={done.why} busy={busy} onYes={() => void publish(true)}
        other={done.flags.includes('broker_words') ? <><button type="button" className="link" onClick={() => { setDone(null); setStep(2) }}>Ще поправя текста</button></> : done.flags.includes('agency_name') ? <Link className="link" to="/az#ime">Ще сменя името на профила</Link> : null} />
      <div className="previewcard"><ListingCard l={{ ...preview, code: done.code }} /></div>
    </div></section>
  )
  if (done?.review === 'fix') return (
    <section className="band"><div className="wrap donepage">
      <div className="stack" style={{ '--g': '24px' } as CSSProperties}>
        <h1>{done.flags.length === 1 ? 'Още една поправка' : 'Още малко поправки'}</h1>
        <p className="lead">Обявата е запазена. Щом я оправиш, светва веднага, без да чакаш някого.</p>
        <Fixes l={{ id, code: done.code }} flags={done.flags} why={done.why} onStep={(n) => { setDone(null); setStep(n) }} />
        <div className="row"><button type="button" className="btn lg" disabled={busy} onClick={() => void publish()}><Icon name="lamp" />Пусни пак</button><Link className="btn lg quiet" to="/az">По-късно</Link></div>
      </div><div className="previewcard"><ListingCard l={{ ...preview, code: done.code }} /></div>
    </div></section>
  )
  if (done) return (
    <section className="band"><div className="wrap donepage">
      <div className="stack" style={{ '--g': '20px' } as CSSProperties}>
        <h1>{done.review === 'ok' ? 'Прозорецът ти светна' : 'Бабите искат да погледнат'}</h1>
        {done.review === 'ok' ? <><p className="lead">Обявата е на сайта. Щом някой звънне, ще го видиш в домофона.</p>
          {done.cleaned && <p className="note"><b>Махнахме телефона, имейла или линка от текста,</b> за да не ти звънят агенции. Наемателите ги виждат, щом им отвориш. Телефонът се пише във <Link to="/az">визитката ти</Link>.</p>}
          {done.flags.includes('photo_twin') && <p className="note">Поне една снимка стои и в обява на друг човек, затова до обявата има предупреждение. Сложиш ли свои, то изчезва. Ако са твои и някой ги е взел, <Link to={`/kontakti?za=listing&ot=/o/${done.code}`}>пиши ни</Link>.</p>}
          {done.flags.includes('too_cheap') && <p className="note">Цената е много под обичайната за града, затова до нея има предупреждение към наемателите. Ако имаш грешка в числото, <Link to={`/pusni/${id}?stapka=2`}>поправи го</Link>.</p>}</>
          : <p className="lead">Обявата е запазена, но първо ще я прегледа човек: {flagsText(done.flags)}.</p>}
        <div className="row"><Link className="btn lg" to={`/o/${done.code}`}>Виж обявата</Link>{done.review === 'ok' && <Link className="btn lg line" to={`/afish/${done.code}`}><Icon name="print" />Афиш за блока</Link>}</div>
      </div><div className="previewcard"><ListingCard l={{ ...preview, code: done.code }} /></div>
    </div></section>
  )

  return (
    <section className="publish" ref={top}>
      <div className="wrap publish-in">
        <div className="stack" style={{ '--g': '26px' } as CSSProperties}>
          <h1 className="h2">{theirs ? `Обявата на ${old.data!.owner.name}` : editId ? 'Промени обявата' : 'Пусни обява'}</h1>
          <ol className="stepbar" aria-label="Стъпки">{STEPS.map((t, i) => <li key={t} className={i < step ? 'past' : i === step ? 'now' : ''}><button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => void go(i)}><i className="num">{i + 1}</i><span>{t}</span></button></li>)}</ol>

          {step === 0 && <>
            {begun && <p>Продължаваш започнатата си обява. <button type="button" className="link" onClick={anew}>Започни отначало</button></p>}
            {!editId && <Paste city={city} onPhotos={() => void go(3)} onRead={({ fields, address }) => { set({ ...fields, ...(fields.price !== undefined && { deposit: fields.deposit ?? fields.price }) }); if (address) setPlace((x) => ({ ...x, address: x.address || address })) }} />}
            <fieldset className="field"><legend className="label">Какво даваш</legend><Pick name="kind" label="Вид" options={KIND_KEYS.map((k) => [k, KINDS[k].one] as const)} value={f.kind} onChange={(kind) => set({ kind })} /></fieldset>
            <div className="cols2">
              <Field id="p-city" label="Град"><select id="p-city" className="in" value={f.city} onChange={(e) => set({ city: e.target.value, district: '' })}><CityOptions /></select></Field>
              <Field id="p-dist" label="Квартал"><input id="p-dist" className="in" list="dlist" value={f.district} maxLength={60} onChange={(e) => set({ district: e.target.value })} placeholder="Започни да пишеш" /><datalist id="dlist">{city?.districts.map((d) => <option key={d.name} value={d.name} />)}</datalist></Field>
            </div>
            <div className="cols3">
              <Field id="p-area" label="Площ"><div className="unit"><input id="p-area" className="in" inputMode="numeric" placeholder={String(USUAL[f.kind])} value={f.area || ''} onChange={(e) => set({ area: digits(e.target.value) ?? 0 })} /><span>м²</span></div></Field>
              <Field id="p-floor" label="Етаж"><input id="p-floor" className="in" inputMode="numeric" placeholder="3" value={f.floor ?? ''} onChange={(e) => set({ floor: digits(e.target.value) })} /></Field>
              <Field id="p-floors" label="От общо"><input id="p-floors" className="in" inputMode="numeric" placeholder="8" value={f.floors ?? ''} onChange={(e) => set({ floors: digits(e.target.value) })} /></Field>
            </div>
            <fieldset className="field"><legend className="label">Строителство</legend><Pick name="build" options={Object.entries(BUILDS) as [Build, string][]} value={f.build} onChange={(build) => set({ build })} /></fieldset>
            <fieldset className="field"><legend className="label">Има</legend><PickMany options={PERK_KEYS.map((k) => [k, PERKS[k]] as const)} value={f.perks} onChange={(perks) => set({ perks })} /></fieldset>
            <div className="note stack" style={{ '--g': '14px' } as CSSProperties}><p><b>Точният адрес не се показва в обявата.</b> Вижда го само човек, на когото си отворил.</p>
              <div className="cols2"><Field id="p-addr" label="Адрес"><input id="p-addr" className="in" value={place.address ?? ''} maxLength={160} autoComplete="street-address" onChange={(e) => setPlace({ ...place, address: e.target.value })} placeholder="ул. Шипка 12, вх. Б, ап. 17" /></Field><Field id="p-bell" label="На звънеца пише"><input id="p-bell" className="in" value={place.bell ?? ''} maxLength={60} onChange={(e) => setPlace({ ...place, bell: e.target.value })} placeholder="сем. Колеви" /></Field></div></div>
          </>}

          {step === 1 && <>
            <Field id="p-price" label="Месечен наем" hint={hint.data ? <>За {f.area} м² {city?.prep} {f.city} обичайно е от {eur(hint.data.low)} до {eur(hint.data.high)}. {hint.data.basis === 'city' ? `По средния наем в града: ${String(hint.data.eur_m2).replace('.', ',')} € на квадрат (${hint.data.source}, октомври 2026).` : `По ${hint.data.n} обяви тук.`}</> : 'Крайна цена. Комисион няма.'}><div className="unit big"><input id="p-price" className="in num" inputMode="numeric" value={f.price || ''} onChange={(e) => { const price = digits(e.target.value) ?? 0; set({ price, deposit: f.deposit === f.price ? price : f.deposit }) }} placeholder={hint.data ? String(Math.round(hint.data.mid / 10) * 10) : '500'} /><span>€</span></div></Field>
            <div className="cols2">
              <Field id="p-dep" label="Депозит" hint="Най-често един наем."><div className="unit"><input id="p-dep" className="in" inputMode="numeric" value={f.deposit || ''} onChange={(e) => set({ deposit: digits(e.target.value) ?? 0 })} placeholder="0" /><span>€</span></div></Field>
              <Field id="p-fee" label="Такса вход на месец"><div className="unit"><input id="p-fee" className="in" inputMode="numeric" value={f.fee || ''} onChange={(e) => set({ fee: digits(e.target.value) ?? 0 })} placeholder="0" /><span>€</span></div></Field>
            </div>
            <fieldset className="field"><legend className="label">Как се топли</legend><Pick name="heat" options={Object.entries(HEATING) as [Heating, string][]} value={f.heating} onChange={(heating) => set({ heating })} /></fieldset>
            <div className="note stack" style={{ '--g': '12px' } as CSSProperties}><p><b>Има ли сградата енергиен сертификат?</b> Ако има, законът иска числото от него да стои в обявата, а преди подписване да го покажеш на наемателя. Най-често го пази домоуправителят. Ако няма, остави празно.</p>
              <div className="cols2"><Field id="p-kwh" label="Разход на първична енергия"><div className="unit"><input id="p-kwh" className="in" inputMode="numeric" value={f.energy_kwh ?? ''} onChange={(e) => set({ energy_kwh: digits(e.target.value) })} placeholder="142" /><span>kWh/м²</span></div></Field>
                <Field id="p-class" label="Клас"><select id="p-class" className="in" value={f.energy_class ?? ''} onChange={(e) => set({ energy_class: (e.target.value || null) as Energy | null })}><option value="">Не знам</option>{ENERGY.map((x) => <option key={x}>{x}</option>)}</select></Field></div></div>
            <div className="cols2">
              <Field id="p-sum" label="Сметки през лятото" hint="Ток, вода, интернет общо."><div className="unit"><input id="p-sum" className="in" inputMode="numeric" value={f.bills_summer ?? ''} onChange={(e) => set({ bills_summer: digits(e.target.value) })} placeholder="60" /><span>€</span></div></Field>
              <Field id="p-win" label="Сметки през зимата" hint="В най-студения месец."><div className="unit"><input id="p-win" className="in" inputMode="numeric" value={f.bills_winter ?? ''} onChange={(e) => set({ bills_winter: digits(e.target.value) })} placeholder="120" /><span>€</span></div></Field>
            </div>
            {f.bills_summer != null && f.bills_winter != null && f.price > 0 && <div className="truecost one"><YearCostChart l={preview} /></div>}
            <p className="hint">Честните сметки спестяват половината въпроси по домофона.</p>
          </>}

          {step === 2 && <>
            <div className="cols2"><Field id="p-free" label="Свободна от"><input id="p-free" type="date" className="in" value={f.free_from} onChange={(e) => set({ free_from: e.target.value || ymd(new Date()) })} /></Field>
              <Field id="p-min" label="Най-малко за"><select id="p-min" className="in" value={f.min_months} onChange={(e) => set({ min_months: Number(e.target.value) })}>{[1, 3, 6, 9, 12, 24, 36].map((m) => <option key={m} value={m}>{m === 12 ? '1 година' : m === 24 ? '2 години' : m === 36 ? '3 години' : m === 1 ? '1 месец' : `${m} месеца`}</option>)}</select></Field></div>
            <fieldset className="field"><legend className="label">Обзавеждане</legend><Pick name="furn" options={Object.entries(FURNISHED) as [ListingFields['furnished'], string][]} value={f.furnished} onChange={(furnished) => set({ furnished })} /></fieldset>
            <fieldset className="field"><legend className="label">Домашни любимци</legend><Pick name="pets" options={[['yes', 'Може'], ['ask', 'По уговорка'], ['no', 'Не може']]} value={f.pets} onChange={(pets) => set({ pets })} /></fieldset>
            <div className="switches"><Switch checked={f.registration} onChange={(registration) => set({ registration })}><b>Давам съгласие за адресна регистрация</b></Switch><Switch checked={f.students} onChange={(students) => set({ students })}><b>Подходяща е за студенти</b></Switch><Switch checked={f.smoking} onChange={(smoking) => set({ smoking })}><b>Може да се пуши вътре</b></Switch></div>
            <div className="row between"><span className="label">Най-много хора</span><Stepper label="Най-много хора" min={0} max={12} value={f.max_people ?? 0} zero="без значение" onChange={(n) => set({ max_people: n || null })} /></div>
            <Field id="p-title" label="Едно изречение за нея" hint={`${(f.title ?? '').length} от 70 знака`}><input id="p-title" className="in" maxLength={70} value={f.title ?? ''} onChange={(e) => set({ title: e.target.value || null })} placeholder="Пет минути пеша до Морската градина" /></Field>
            <Field id="p-about" label="Разкажи я, както би я разказал на приятел" hint="Телефонът и имейлът излизат от текста сами: хората ги виждат, след като им отвориш."><textarea id="p-about" className="in" maxLength={2000} rows={6} value={f.about ?? ''} onChange={(e) => set({ about: e.target.value || null })} placeholder="Живяхме тук шест години. Сутрин слънцето влиза в кухнята, а съседите са тихи…" /></Field>
            {(!f.about?.trim() || f.about === wrote) && <div className="row"><button type="button" className="btn quiet sm" onClick={() => { const about = tell(f); setWrote(about); set({ about }) }}><Icon name="pencil" />{wrote && f.about === wrote ? 'Напиши го пак' : 'Напиши го вместо мен'}</button><span className="hint">{wrote && f.about === wrote ? 'Добави и нещо, което знаеш само ти.' : 'От това, което вече попълни.'}</span></div>}
          </>}

          {step === 3 && <>
            <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void addFiles(e.dataTransfer.files) }}><input type="file" accept="image/*" multiple className="vh" onChange={(e) => { void addFiles(e.target.files ?? []); e.target.value = '' }} /><Icon name="camera" /><b>{up > 0 ? `Качваме още ${up}…` : 'Избери снимки или ги пусни тук'}</b><span className="soft small">От 3 до 14. Първата е корицата. Скритият адрес (GPS) в тях се маха сам.</span></label>
            {photos.length > 0 && <ul className="photogrid">{photos.map((p, i) => <li key={p.id}><Pic photo={p} alt={`Снимка ${i + 1}`} />{i === 0 && <span className="tag white">Корица</span>}<div><button type="button" aria-label="Наляво" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="left" /></button><button type="button" aria-label="Надясно" disabled={i === photos.length - 1} onClick={() => move(i, 1)}><Icon name="right" /></button><button type="button" aria-label="Изтрий" onClick={() => { setPhotos((x) => x.filter((y) => y.id !== p.id)); void api.removePhoto(p).catch(oops) }}><Icon name="trash" /></button></div></li>)}</ul>}
            <p className="hint">Снимай по светло, от ъгъла на стаята и на височината на гърдите. Покажи и банята, всички питат за нея.</p>
          </>}

          {step === 4 && id && <SlotEditor listingId={id} />}

          {step === 5 && <>
            <p className="lead">{theirs ? 'Така ще изглежда, като я запазиш.' : 'Така ще я видят хората. Ако всичко е вярно, светвай прозореца.'}</p>
            <div><ul className="lines">{([
              [0, true, `${KINDS[f.kind].one}, ${f.district}, ${f.city}, ${f.area} м²${f.floor == null ? '' : `, ${floorText(f.floor, f.floors)!.toLowerCase()}`}`],
              [1, true, `${eur(f.price)} на месец, депозит ${f.deposit ? eur(f.deposit) : 'няма'}`],
              [2, true, `${freeFrom(f.free_from)}, най-малко за ${months(f.min_months)}`],
              [2, true, `${FURNISHED[f.furnished]}, домашни любимци: ${{ yes: 'може', ask: 'по уговорка', no: 'не може' }[f.pets]}`],
              [3, photos.length >= 3, `${photos.length} снимки`],
              [2, !!f.about, f.about ? 'Има описание' : 'Няма описание. С него звънят повече хора.'],
            ] as [number, boolean, string][]).map(([n, ok, t], i) => <li key={i}><button type="button" onClick={() => { setFix(true); void go(n) }}><Icon name={ok ? 'check' : 'eye'} /><span>{t}</span><Icon name="pencil" /><span className="vh">Промени</span></button></li>)}</ul>
            <div className="switches"><Switch checked={f.registration} onChange={(registration) => set({ registration })}><b>Давам съгласие за адресна регистрация</b></Switch><Switch checked={f.students} onChange={(students) => set({ students })}><b>Подходяща е за студенти</b></Switch></div></div>
          </>}

          {err && <p className="err" role="alert">{err}</p>}
          <div className="row between pub-nav">
            {step > 0 ? <button type="button" className="btn quiet lg" onClick={() => void go(step - 1)}>Назад</button> : <button type="button" className="btn quiet lg" onClick={() => nav(-1)}>Откажи</button>}
            {step < 5 ? <button type="button" className="btn lg grow" disabled={busy || up > 0} onClick={() => void go(fix ? 5 : step + 1)}>{fix || step === 4 ? 'Към прегледа' : 'Напред'}</button> : <button type="button" className="btn lg grow" disabled={busy} onClick={() => void publish()}>{theirs ? 'Запази промените' : <><Icon name="lamp" />Пусни обявата</>}</button>}
          </div>
        </div>
        <aside className="previewcard" aria-label="Как изглежда"><ListingCard l={preview} still /></aside>
      </div>
    </section>
  )
}

export function SlotEditor({ listingId }: { listingId: string }) {
  const { oops } = useApp()
  const s = useLoad(() => api.slots(listingId), [listingId])
  const days = useMemo(() => Array.from({ length: 10 }, (_, i) => addDays(new Date(), i + 1)), [])
  const [d, setD] = useState(0)
  const hours = days[d]!.getDay() % 6 === 0 ? [10, 11, 12, 13, 14, 15, 16, 17] : [9, 12, 17, 18, 19, 20]
  const at = (h: number, m: number) => { const x = new Date(days[d]!); x.setHours(h, m, 0, 0); return x.toISOString() }
  const map = new Map((s.data ?? []).map((x) => [new Date(x.starts_at).toISOString(), x]))
  const flip = async (iso: string) => { const has = map.get(iso); try { if (has) { if (has.taken) return; await api.removeSlot(has.id) } else await api.addSlots(listingId, [iso]); s.reload() } catch (e) { oops(e) } }
  return (
    <div className="stack" style={{ '--g': '18px' } as CSSProperties}>
      <p>Отбележи кога можеш. Хората, на които отвориш, сами си избират час по 20 минути. Можеш и да пропуснеш.</p>
      <div className="pick days" role="radiogroup" aria-label="Ден">{days.map((x, i) => { const n = (s.data ?? []).filter((y) => new Date(y.starts_at).toDateString() === x.toDateString()).length; return <label key={i}><input type="radio" name="day" checked={i === d} onChange={() => setD(i)} /><span>{dayShort(x)}{n > 0 && <i className="cnt num">{n}</i>}</span></label> })}</div>
      <div className="hourgrid">{hours.flatMap((h) => [0, 20, 40].map((m) => { const iso = at(h, m); const x = map.get(iso); return <button key={iso} type="button" className={'hour num' + (x ? ' on' : '') + (x?.taken ? ' taken' : '')} aria-pressed={!!x} onClick={() => void flip(iso)}>{time(new Date(iso))}</button> }))}</div>
      {(s.data?.length ?? 0) > 0 && <p className="soft small">Отбелязани: {s.data!.length}.</p>}
    </div>
  )
}
