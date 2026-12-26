import { Suspense, lazy, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { find, one } from '../api/source'
import type { Listing } from '../api/types'
import { PLACES, cityByName, districtOf, km } from '../data/cities'
import { ASK, BUILDS, FIX, FURNISHED, HEATING, KINDS, PERKS, PETS, REASONS, flagsText, type Reason } from '../data/dict'
import { CITY_M2, CITY_M2_NOTE, firstDay, m2Verdict } from '../lib/cost'
import { ago, dayShort, energyText, eur, floorText, freeFrom, months, num, peopleText, pl, time } from '../lib/format'
import { codeFrom, listingSlug, listingUrl, queryPath } from '../lib/slug'
import { applyHead, listingHead } from '../seo'
import { useApp, useLoad } from '../state'
import { Face, Field, Pic, Sheet, patchVar, photoLabel } from '../ui/bits'
import { Intercom } from '../ui/Intercom'
import { Icon } from '../ui/icons'
import { ListingCard } from '../ui/ListingCard'
import { YearCostChart } from '../ui/YearCost'
import { shortUrl } from '../lib/short'
import { Loading, Missing, SmallBabi, Trouble } from './Misc'

export function ListingPage() {
  const { slug = '' } = useParams()
  const code = codeFrom(slug)
  const nav = useNavigate()
  const { data: l, loading, error, reload } = useLoad(() => one(code), [code])
  useEffect(() => { if (l) { applyHead(listingHead(l)); if (slug !== listingSlug(l)) void nav(listingUrl(l), { replace: true }); api.seen(l.id) } }, [l?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <div className="wrap band"><Trouble onRetry={reload} /></div>
  if (loading && !l) return <div className="wrap band"><Loading /></div>
  if (!l) return <Missing />
  return <View l={l} reload={reload} />
}

function Gallery({ l }: { l: Listing }) {
  const ref = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const go = (i: number) => { const el = ref.current; if (el) el.scrollTo({ left: el.clientWidth * i, behavior: 'smooth' }) }
  const k = l.photos.length
  return (
    <div className="gallery" style={{ '--wall': patchVar(l.owner.patch) } as CSSProperties}>
      <div className="gal-main">
        <div className="gal-scroll" ref={ref} tabIndex={0} aria-label="Снимки" onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))} onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(Math.min(k - 1, at + 1)) } if (e.key === 'ArrowLeft') { e.preventDefault(); go(Math.max(0, at - 1)) } }}>
          {l.photos.map((p, i) => <Pic key={p.id} photo={p} eager={i === 0} alt={p.art ? undefined : `Снимка ${i + 1} от ${k}`} />)}
        </div>
        {k > 1 && <><button type="button" className="gal-btn prev" aria-label="Предишна" disabled={at === 0} onClick={() => go(at - 1)}><Icon name="left" /></button><button type="button" className="gal-btn next" aria-label="Следваща" disabled={at >= k - 1} onClick={() => go(at + 1)}><Icon name="right" /></button></>}
        <span className="gal-count num">{at + 1}/{k}{photoLabel(l.photos[at] ?? l.photos[0]!) ? ` ${photoLabel(l.photos[at] ?? l.photos[0]!)}` : ''}</span>
      </div>
      <div className="gal-thumbs">{l.photos.slice(0, 6).map((p, i) => <button key={p.id} type="button" aria-label={`Покажи снимка ${i + 1}`} aria-current={i === at} onClick={() => go(i)}><Pic photo={p} alt="" /></button>)}</div>
    </div>
  )
}

const Judge = lazy(() => import('../ui/Judge').then((m) => ({ default: m.Judge })))

/** Скритата обява я виждат само собственикът, хората, които вече са звънели, и домоуправителят. Тук пише защо. */
function Hidden({ l, reload }: { l: Listing; reload: () => void }) {
  const { me } = useApp()
  const own = me?.id === l.owner_id
  const fix = l.review === 'ok' && (l.status === 'paused' || l.status === 'draft') && l.flags.some((x) => FIX[x] || ASK[x])
  const why = l.review === 'blocked' ? 'Обявата е спряна.' : l.status === 'rented' ? 'Вече е отдадена.' : l.status === 'paused' ? (fix ? 'Обявата е скрита.' : 'Обявата спи, защото не е потвърдена.') : l.status === 'draft' ? 'Това е чернова.' : l.review === 'hold' ? 'Обявата чака преглед от човек.' : ''
  if (!why && !me?.admin) return null
  return (
    <div className="note stack hiddenote no-print" style={{ '--g': '12px' } as CSSProperties}>
      <p>{why ? <><b>{why}</b> {l.status === 'rented' && l.review === 'ok' ? 'Затова не се вижда от другите.' : 'Не се вижда от другите.'}</> : <><b>Свети.</b> Всички я виждат.</>}{(own || me?.admin) && l.review === 'blocked' && l.review_note ? ` Причина: ${l.review_note}` : ''}{(own || me?.admin) && (l.review === 'hold' || fix) && l.flags.length ? ` Причина: ${flagsText(l.flags)}.` : ''}{own && fix && <> <Link className="link" to="/az">Виж какво да поправиш</Link></>}</p>
      {me?.admin && <Suspense><Judge l={l} done={reload} /></Suspense>}
    </div>
  )
}

function View({ l, reload }: { l: Listing; reload: () => void }) {
  const { favs, toggleFav, me, toast } = useApp()
  const [tell, setTell] = useState(false)
  const slots = useLoad(() => api.slots(l.id), [l.id])
  const like = useLoad(async () => (await find({ city: l.city })).filter((x) => x.id !== l.id).sort((a, b) => Math.abs(a.price - l.price) - Math.abs(b.price - l.price)).slice(0, 4), [l.id])
  const m2 = l.price / l.area
  const cityM2 = CITY_M2[l.city]
  const verdict = cityM2 && l.kind !== 'room' ? m2Verdict(m2, cityM2) : null
  const c = cityByName(l.city)
  const at = districtOf(l.city, l.district)?.at
  const near = at ? PLACES.filter((p) => p.city === l.city).map((p) => ({ p, d: km(p.at, at) })).sort((a, b) => a.d - b.d).slice(0, 4) : []
  const on = favs.has(l.id)
  const share = async () => {
    const url = shortUrl(l.code)
    if (!url) return toast('В прегледа няма истински адрес. На сайта тук се копира линкът към обявата.')
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: `${KINDS[l.kind].one} в ${l.district}`, url }); else { await navigator.clipboard.writeText(url); toast('Копирахме линка.') } } catch { /* отказа се */ }
  }
  const open = (slots.data ?? []).filter((s) => !s.taken).slice(0, 6)
  return (
    <>
      <article className="wrap listing">
        <div className="l-main">
          <Hidden l={l} reload={reload} />
          <Gallery l={l} />
          <header className="l-head">
            <div><h1 className="h2">{KINDS[l.kind].one}, {l.district}</h1><p className="lead">{l.title ? `${l.title}. ` : ''}{l.city}</p></div>
            <div className="l-price"><b className="x num">{eur(l.price)}</b><span>на месец, без комисион</span></div>
          </header>
          {(l.flags.includes('too_cheap') || verdict?.key === 'odd') && <p className="note"><b>Цената е много под обичайната за града.</b> Може да е истинска, но така изглеждат и измамите. Не давай пари, преди да видиш жилището и документ на собственика. <Link to="/saveti/izmami-s-kvartiri">Как да познаеш</Link></p>}
          <div className="row l-acts">
            <button type="button" className="btn quiet sm" aria-pressed={on} onClick={() => toggleFav(l.id)}><Icon name="heart" fill={on} />{on ? 'Запазена' : 'Запази'}</button>
            <button type="button" className="btn quiet sm" onClick={share}><Icon name="share" />Прати</button>
            {me?.id === l.owner_id && <Link className="btn quiet sm" to={`/afish/${l.code}`}><Icon name="print" />Афиш за блока</Link>}
            {l.example && <span className="tag">Пример, не е истинска обява</span>}
          </div>

          <dl className="facts">
            {([['Площ', `${num(l.area)} м²`], ['Етаж', l.floor == null ? null : floorText(l.floor, l.floors)!.replace('Етаж ', '')], ['Строителство', l.build && BUILDS[l.build]], ['Отопление', l.heating && HEATING[l.heating]], ['Обзавеждане', FURNISHED[l.furnished]], ['Свободна', freeFrom(l.free_from).replace('Свободна ', '')], ['Най-малко за', months(l.min_months)], ['Депозит', l.deposit ? eur(l.deposit) : 'Няма'], ['Енергиен сертификат', energyText(l)]] as [string, string | null][]).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>

          {l.about && <section className="l-about"><Face person={l.owner} size={52} /><div><p>{l.about}</p><p className="soft small">{l.owner.name}, собственик</p></div></section>}

          <section className="stack"><h2 className="h3">Истинската цена</h2>
            <div className="truecost"><YearCostChart l={l} />
              <div className="stack" style={{ '--g': '14px' } as CSSProperties}>
                <div className="sum"><span>Първия ден даваш</span><b className="x num">{eur(firstDay(l))}</b><p className="small">Наем {eur(l.price)}{l.deposit ? ` и депозит ${eur(l.deposit)}` : ', депозит няма'}. Комисион няма.</p></div>
                {verdict && <div className="sum"><span>На квадрат</span><b className="x num">{m2.toFixed(1).replace('.', ',')} €</b><p className="small">{verdict.text}: там е {String(cityM2).replace('.', ',')} €. {CITY_M2_NOTE}.</p></div>}
              </div></div></section>

          <section className="stack"><h2 className="h3">Правилата вкъщи</h2>
            <ul className="rules">
              <li className={l.pets === 'no' ? 'no' : ''}><Icon name="paw" /><span><b>Домашни любимци</b>{PETS[l.pets]}</span></li>
              <li className={l.registration ? '' : 'no'}><Icon name="pin" /><span><b>Адресна регистрация</b>{l.registration ? 'Собственикът дава съгласие' : 'Собственикът не дава съгласие'}</span></li>
              <li className={l.students ? '' : 'no'}><Icon name="doc" /><span><b>Студенти</b>{l.students ? 'Добре дошли са' : 'Предпочита работещи'}</span></li>
              <li className={l.smoking ? '' : 'no'}><Icon name="lamp" /><span><b>Пушене вътре</b>{l.smoking ? 'Може' : 'Не'}</span></li>
              {l.max_people && <li><Icon name="user" /><span><b>Най-много</b>{peopleText(l.max_people)}</span></li>}
            </ul></section>

          {l.perks.length > 0 && <section className="stack"><h2 className="h3">Какво има</h2><ul className="row perks">{l.perks.map((p) => <li className="chip" key={p}>{PERKS[p]}</li>)}</ul></section>}

          <section className="stack"><h2 className="h3">Къде е</h2>
            <p>Кв. {l.district}, {l.city}. Точният адрес се вижда, след като ти отворят.</p>
            {near.length > 0 && <ul className="near">{near.map(({ p, d }) => <li key={p.name}><span>{p.name}</span><b className="num">{d < 1 ? `${Math.max(1, Math.round(d * 10)) * 100} м` : `${d.toFixed(1).replace('.', ',')} км`}</b></li>)}</ul>}
            {near.length > 0 && <p className="soft small">По права линия от средата на квартала.</p>}</section>

          <section className="stack"><h2 className="h3">Огледи</h2>
            {open.length ? <><ul className="row">{open.map((s) => <li className="chip num" key={s.id}><Icon name="calendar" />{dayShort(new Date(s.starts_at))}, {time(new Date(s.starts_at))}</li>)}</ul><p className="soft small">Час се записва, след като {l.owner.name} ти отвори.</p></> : <p className="soft">Още няма обявени часове. Уговаряте се на домофона.</p>}</section>

          <Checks l={l} onTell={() => setTell(true)} odd={verdict?.key === 'odd'} />
        </div>
        <aside className="l-side"><Intercom l={l} /></aside>
        {me?.id !== l.owner_id && <div className="callbar no-print"><span><b className="x num">{eur(l.price)}</b> без комисион</span><button type="button" className="btn" onClick={() => { const b = document.querySelector<HTMLButtonElement>('.ringbtn'); if (b && !b.disabled) b.click(); else document.querySelector('.domofon')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}><Icon name="intercom" />Звънни</button></div>}
      </article>
      {(like.data?.length ?? 0) > 0 && <section className="band wrap stack" style={{ '--g': '24px' } as CSSProperties}><div className="row between"><h2>Още {c?.prep} {l.city}</h2><Link className="link" to={queryPath({ city: l.city })}>Виж всички</Link></div><div className="cards">{like.data!.map((x) => <ListingCard key={x.id} l={x} />)}</div></section>}
      {tell && <Tell l={l} onClose={() => setTell(false)} />}
    </>
  )
}

function Checks({ l, onTell, odd }: { l: Listing; onTell: () => void; odd?: boolean }) {
  const items: [boolean, string, string][] = [
    [!!(l.owner.owner_checked_at || l.owner.met_owner), 'Собственик', l.owner.owner_checked_at ? 'Показал е документ за имота.' : l.owner.met_owner ? `Потвърден от ${pl(l.owner.met_owner, 'наемател', 'наематели')} след оглед.` : 'Още никой не го е потвърдил. На огледа поискай документ за имота.'],
    ...(l.flags.includes('reported') ? [[false, 'Сигнали', 'Няколко души са съобщили за нея. Собственикът потвърди, че е истинска, а ти гледай внимателно.'] as [boolean, string, string]] : []),
    ...(l.flags.includes('same_address') ? [[false, 'Адрес', 'Стои и в обява на друг човек. Питай кой е собственикът.'] as [boolean, string, string]] : []),
    [!l.flags.includes('photo_twin'), 'Снимки', l.flags.includes('photo_twin') ? 'Поне една се повтаря в обява на друг човек.' : 'Не се повтарят в обява на друг човек.'],
    [!l.flags.includes('copy_text'), 'Текст', l.flags.includes('copy_text') ? 'Същият стои и в обява на друг човек. Питай кой е собственикът.' : 'Не се иска комисион, такса за оглед или пари предварително.'],
    [!odd, 'Цена', odd ? 'Подозрително ниска за града. Не давай пари преди оглед.' : 'Не е подозрително ниска за града.'],
    [true, 'Свежест', `Собственикът потвърди, че е свободна, ${ago(l.confirmed_at)}.`],
  ]
  return (
    <section className="checks"><SmallBabi /><div className="stack" style={{ '--g': '14px' } as CSSProperties}><h2 className="h3">Проверка на обявата</h2>
      <ul>{items.map(([ok, t, d]) => <li key={t} className={ok ? 'ok' : 'hm'}><Icon name={ok ? 'check' : 'eye'} /><span><b>{t}.</b> {d}</span></li>)}</ul>
      <button type="button" className="btn quiet sm" onClick={onTell} style={{ justifySelf: 'start' }}><Icon name="flag" />Кажи на бабите</button></div></section>
  )
}

/** Без профил се приема само сигнал за нещо незаконно: чете го човек. Останалите се броят сами, затова искат профил. */
const BY_HAND: Reason[] = ['scam', 'other']
function Tell({ l, onClose }: { l: Listing; onClose: () => void }) {
  const { me, toast, oops, needMe } = useApp()
  const [r, setR] = useState<Reason>('broker')
  const [f, setF] = useState({ name: '', email: '', note: '' })
  const [busy, setBusy] = useState(false)
  const hand = BY_HAND.includes(r)
  const report = () => api.report(l.id, r, f.note).then(() => { toast('Приехме сигнала. Щом се съберат няколко, обявата слиза сама и ти казваме.'); onClose() }, (x) => { setBusy(false); oops(x) })
  const send = async (e: FormEvent) => {
    e.preventDefault()
    // формата за вход излиза върху тази. Щом човекът влезе, сигналът тръгва с неговия профил.
    if (!me && !hand) { needMe('Влез, за да се брои сигналът ти. Собственикът няма да разбере кой е казал.', () => void report()); return }
    setBusy(true)
    if (me) return void report()
    try {
      await api.write({ topic: 'illegal', name: f.name, email: f.email, body: `${REASONS[r]}. ${f.note}`.trim(), page: `/o/${l.code}` })
      toast('Приехме сигнала. Потвърждението е в пощата ти.'); onClose()
    } catch (x) { setBusy(false); oops(x) }
  }
  return (
    <Sheet title="Кажи на бабите" onClose={onClose} foot={<button type="submit" form="tell" className="btn lg wide" disabled={busy}>{me || hand ? 'Изпрати' : 'Влез и изпрати'}</button>}>
      <form id="tell" className="stack" onSubmit={send}><p>Какво не е наред с тази обява? Собственикът няма да разбере кой е казал.</p>
        <div className="radio-list" role="radiogroup" aria-label="Какво не е наред">{(Object.keys(REASONS) as Reason[]).map((k) => <label key={k}><input type="radio" name="reason" checked={r === k} onChange={() => setR(k)} /><span>{REASONS[k]}</span></label>)}</div>
        <Field id="tell-note" label="Подробности"><textarea id="tell-note" className="in" maxLength={500} required={r === 'other'} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder={r === 'other' ? 'Какво видя' : 'По желание'} /></Field>
        {!me && hand && <div className="cols2"><Field id="tell-name" label="Как се казваш"><input id="tell-name" className="in" required minLength={2} maxLength={60} autoComplete="given-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field id="tell-email" label="Имейл за отговор"><input id="tell-email" type="email" className="in" required maxLength={120} autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>}
        <p className="small soft">С изпращането потвърждаваш, че го пишеш добросъвестно и че е вярно.</p></form>
    </Sheet>
  )
}
