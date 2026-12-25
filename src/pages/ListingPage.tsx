import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { find, one } from '../api/source'
import type { Listing } from '../api/types'
import { PLACES, cityByName, districtOf, km } from '../data/cities'
import { BUILDS, FURNISHED, HEATING, KINDS, PERKS, PETS, REASONS, type Reason } from '../data/dict'
import { CITY_M2, CITY_M2_NOTE, firstDay, m2Verdict } from '../lib/cost'
import { ago, dayShort, eur, floorText, freeFrom, months, num, peopleText, time } from '../lib/format'
import { codeFrom, listingSlug, listingUrl, queryPath } from '../lib/slug'
import { applyHead, listingHead } from '../seo'
import { useApp, useLoad } from '../state'
import { Face, Pic, Sheet, patchVar, photoLabel } from '../ui/bits'
import { Intercom } from '../ui/Intercom'
import { Icon } from '../ui/icons'
import { ListingCard } from '../ui/ListingCard'
import { YearCostChart } from '../ui/YearCost'
import { shortUrl } from './Flyer'
import { Loading, Missing, SmallBabi, Trouble } from './Misc'

export function ListingPage() {
  const { slug = '' } = useParams()
  const code = codeFrom(slug)
  const nav = useNavigate()
  const { data: l, loading, error, reload } = useLoad(() => one(code), [code])
  useEffect(() => { if (l) { applyHead(listingHead(l)); if (slug !== listingSlug(l)) void nav(listingUrl(l), { replace: true }); if (!l.example || api.mode === 'demo') api.seen(l.id) } }, [l?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <div className="wrap band"><Trouble onRetry={reload} /></div>
  if (loading && !l) return <div className="wrap band"><Loading /></div>
  if (!l) return <Missing />
  return <View l={l} />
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

function View({ l }: { l: Listing }) {
  const { favs, toggleFav, me, toast } = useApp()
  const [tell, setTell] = useState(false)
  const slots = useLoad(() => (l.example && api.mode === 'live' ? Promise.resolve([]) : api.slots(l.id)), [l.id])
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
          <Gallery l={l} />
          <header className="l-head">
            <div><h1 className="h2">{KINDS[l.kind].one}, {l.district}</h1><p className="lead">{l.title ? `${l.title}. ` : ''}{l.city}</p></div>
            <div className="l-price"><b className="x num">{eur(l.price)}</b><span>на месец, без комисион</span></div>
          </header>
          <div className="row l-acts">
            <button type="button" className="btn quiet sm" aria-pressed={on} onClick={() => toggleFav(l.id)}><Icon name="heart" fill={on} />{on ? 'Запазена' : 'Запази'}</button>
            <button type="button" className="btn quiet sm" onClick={share}><Icon name="share" />Прати</button>
            {me?.id === l.owner_id && <Link className="btn quiet sm" to={`/afish/${l.code}`}><Icon name="print" />Афиш за блока</Link>}
            {l.example && <span className="tag lamp">Пример, не е истинска обява</span>}
          </div>

          <dl className="facts">
            {([['Площ', `${num(l.area)} м²`], ['Етаж', l.floor == null ? null : floorText(l.floor, l.floors)!.replace('Етаж ', '')], ['Строителство', l.build && BUILDS[l.build]], ['Отопление', l.heating && HEATING[l.heating]], ['Обзавеждане', FURNISHED[l.furnished]], ['Свободна', freeFrom(l.free_from).replace('Свободна ', '')], ['Най-малко за', months(l.min_months)], ['Депозит', l.deposit ? eur(l.deposit) : 'Няма']] as [string, string | null][]).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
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
    [!!l.owner.owner_checked_at, 'Собственик', l.owner.owner_checked_at ? 'Показал е документ за имота.' : 'Не е показал документ. Поискай го на огледа.'],
    [true, 'Снимки', 'Не се повтарят в обява на друг човек.'],
    [true, 'Текст', 'Няма думи за комисион, агенция или платен оглед.'],
    [!odd, 'Цена', odd ? 'Подозрително ниска за града. Не давай пари преди оглед.' : 'Не е подозрително ниска за града.'],
    [true, 'Свежест', `Собственикът потвърди, че е свободна, ${ago(l.confirmed_at)}.`],
  ]
  return (
    <section className="checks"><SmallBabi /><div className="stack" style={{ '--g': '14px' } as CSSProperties}><h2 className="h3">Проверка на обявата</h2>
      <ul>{items.map(([ok, t, d]) => <li key={t} className={ok ? 'ok' : 'hm'}><Icon name={ok ? 'check' : 'eye'} /><span><b>{t}.</b> {d}</span></li>)}</ul>
      <button type="button" className="btn quiet sm" onClick={onTell} style={{ justifySelf: 'start' }}><Icon name="flag" />Кажи на бабите</button></div></section>
  )
}

function Tell({ l, onClose }: { l: Listing; onClose: () => void }) {
  const { needMe, toast, oops } = useApp()
  const [r, setR] = useState<Reason>('broker')
  const [note, setNote] = useState('')
  const send = async () => {
    if (l.example && api.mode === 'live') { toast('Това е примерна обява.'); return onClose() }
    if (!needMe('За да сигнализираш, ти трябва профил.')) return onClose()
    try { await api.report(l.id, r, note); toast('Благодарим. Бабите ще погледнат.'); onClose() } catch (e) { oops(e) }
  }
  return (
    <Sheet title="Кажи на бабите" onClose={onClose} foot={<button type="button" className="btn lg wide" onClick={send}>Изпрати</button>}>
      <div className="stack"><p>Какво не е наред с тази обява? Собственикът няма да разбере кой е казал.</p>
        <div className="radio-list" role="radiogroup">{(Object.keys(REASONS) as Reason[]).map((k) => <label key={k}><input type="radio" name="reason" checked={r === k} onChange={() => setR(k)} /><span>{REASONS[k]}</span></label>)}</div>
        <div className="field"><label htmlFor="tell-note">Подробности</label><textarea id="tell-note" className="in" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="По желание" /></div></div>
    </Sheet>
  )
}
