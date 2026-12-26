import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import type { Notice, Ring, Says } from '../api/types'
import { KINDS, flagsText } from '../data/dict'
import { logWhy } from '../desk/words'
import { ago, dayNamed, dayShort, eur, peopleText, time } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Face, Sheet, buzz } from '../ui/bits'
import { CardFacts } from '../ui/CardForm'
import { AuthForm } from '../ui/AuthSheet'
import { Icon } from '../ui/icons'
import { ListingRow, listingName } from '../ui/ListingCard'
import { Loading, SmallBabi, Trouble } from './Misc'

const WORD: Record<Ring['status'], string> = { ringing: 'Звъни', open: 'Отворено', declined: 'Не отвориха', cancelled: 'Отказано', expired: 'Без отговор', closed: 'Затворено' }
const other = (r: Ring, me: string) => (r.owner_id === me ? r.tenant : r.owner)

export function NeedMe({ title, note, start = 'up' }: { title: string; note?: string; start?: 'in' | 'up' }) {
  return <section className="band"><div className="wrap needme"><SmallBabi /><div className="stack"><h1 className="h2">{title}</h1>{note && <p className="note lampy" role="status">{note}</p>}<AuthForm start={start} /></div></div></section>
}

export function Domofon() {
  const { ringId } = useParams()
  const { me, ready, tick, notices, refresh } = useApp()
  const rings = useLoad(async () => (me ? await api.rings() : []), [me?.id, tick.rings, tick.messages])
  const views = useLoad(async () => (me ? await api.viewings() : []), [me?.id, tick.rings])
  const loose = notices.filter((n) => !n.read_at && !n.ring_id)
  useEffect(() => { if (loose.length) { const t = setTimeout(() => void api.readNotices(loose.map((n) => n.id)).then(() => refresh('notices')), 4000); return () => clearTimeout(t) } }, [loose.length]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!ready) return <div className="wrap band"><Loading /></div>
  if (!me) return <NeedMe title="Кой е?" />
  const list = rings.data ?? []
  const waiting = list.filter((r) => r.status === 'ringing' && r.owner_id === me.id)
  const rest = list.filter((r) => !waiting.includes(r))
  // на широк екран първият разговор се отваря сам
  const first = !ringId && matchMedia('(min-width: 901px)').matches ? list.find((r) => r.status === 'open') : undefined
  const open = ringId ? list.find((r) => r.id === ringId) : first
  return (
    <section className={'domo' + (ringId ? ' has-thread' : '')}><div className="wrap domo-in">
      <div className="domo-list">
        <h1 className="h2">Домофон</h1>
        {rings.error ? <Trouble onRetry={rings.reload} /> : rings.loading && !rings.data ? <Loading /> : (
          <>
            {loose.length > 0 && <ul className="stack" style={{ '--g': '8px' } as CSSProperties}>{loose.map((n) => <NoticeRow key={n.id} n={n} />)}</ul>}
            {(views.data?.length ?? 0) > 0 && <section className="stack" style={{ '--g': '10px' } as CSSProperties}><h2 className="label">Предстоящи огледи</h2>{views.data!.map((v) => { const r = list.find((x) => x.id === v.ring_id); const d = new Date(v.starts_at); return <Link key={v.slot_id} to={`/domofon/${v.ring_id}`} className="viewing"><b className="x num">{time(d)}</b><span><b>{dayNamed(d)}</b>{v.as_owner ? `${v.with_name} идва да види${r ? ' ' : ' квартирата'}` : `При ${v.with_name}${r ? ', ' : ''}`}{r ? `${KINDS[r.listing.kind].one.toLowerCase()}, ${r.listing.district}` : ''}</span></Link> })}</section>}
            {waiting.length > 0 && <section className="stack" style={{ '--g': '14px' } as CSSProperties}><h2 className="label">{waiting.length === 1 ? 'На звънеца чака един човек' : `На звънеца чакат ${peopleText(waiting.length)}`}</h2>{waiting.map((r) => <Waiting key={r.id} r={r} />)}</section>}
            {rest.length > 0 && <section className="stack" style={{ '--g': '4px' } as CSSProperties}><h2 className="label">Разговори</h2><ul>{rest.map((r) => { const p = other(r, me.id); return <li key={r.id}><Link to={`/domofon/${r.id}`} className={'ringrow' + (r.id === open?.id ? ' on' : '')}><Face person={p} size={50} /><span className="grow"><span className="row between"><b>{p.name}</b><time className="soft small">{ago(r.last_at)}</time></span><span className="soft small one">{listingName(r.listing)}, {eur(r.listing.price)}</span><span className={'one' + (r.unread ? ' strong' : ' soft')}>{r.status === 'open' && r.last ? `${r.last.sender_id === me.id ? 'Ти: ' : ''}${r.last.body}` : `${WORD[r.status]}${r.status === 'ringing' ? '…' : ''}`}</span></span>{r.unread > 0 && <i className="dot num">{r.unread}</i>}</Link></li> })}</ul></section>}
            {!list.length && <div className="empty"><SmallBabi /><h2 className="h3">Тук още никой не е звънял</h2><p>Звънни на някоя квартира или пусни своята.</p><div className="row"><Link className="btn" to="/tarsi">Търси</Link><Link className="btn quiet" to="/pusni">Пусни обява</Link></div></div>}
          </>
        )}
      </div>
      <div className="domo-thread">{ringId || first ? (open ? <Thread key={open.id} r={open} me={me.id} reload={rings.reload} /> : rings.loading ? <Loading /> : <div className="empty"><h2 className="h3">Този разговор го няма</h2></div>) : <div className="empty hide-s"><Icon name="intercom" width={64} height={64} /><p className="soft">Избери разговор отляво.</p></div>}</div>
    </div></section>
  )
}

const TEXT: Record<string, string> = { still_free: 'Още ли е свободна? Потвърди, за да остане на сайта.', slept: 'Обявата заспа, защото не беше потвърдена. Събуди я с едно натискане.', review_ok: 'Прегледахме обявата. Всичко е наред, свети.', review_no: 'Обявата ти е спряна.', held: 'Скрихме обявата ти. Поправи я и я пусни пак, светва веднага.', edited: 'Домоуправителят поправи нещо в обявата ти.', removed: 'Обявата ти е изтрита.', digest: 'Седмичният отчет е готов.', auto_stop: 'Сайтът спря обява. Виж защо.', banned: 'Профилът ти е спрян.', unbanned: 'Профилът ти пак е отворен, заедно с обявите.', report_yes: 'Сигналът ти помогна: обявата вече не се вижда.', report_no: 'Прегледахме обявата от сигнала ти и я оставяме.', proof_ok: 'Документът е проверен. Вече си „Проверен собственик“.', proof_no: 'Документът не стигна за проверката. Опитай с друг.', rented: 'Квартирата, на която звъня, вече е отдадена.', report: 'Има нов сигнал за обява.', hold: 'Обява чака преглед.', proof: 'Документ за собственост чака проверка.', letter: 'Ново писмо от „Контакти“.' }
const DESK = ['report', 'hold', 'proof', 'letter', 'digest', 'doubt', 'auto_stop', 'doubt_man']
/** Известията на домоуправителя водят право при решението */
const deskPath = (n: Notice) => (n.listing_id && ['doubt', 'auto_stop', 'report'].includes(n.kind) ? `/domoupravitel?reshi=${n.listing_id}` : n.kind === 'doubt_man' ? `/domoupravitel?t=hora&chovek=${n.body?.split(';')[0] ?? ''}` : '/domoupravitel' + (n.kind === 'digest' ? '' : '?t=pisma'))
function NoticeRow({ n }: { n: Notice }) {
  const text = n.kind === 'match' ? `Светна нова квартира по търсенето „${n.body}“.` : n.kind === 'held' && n.body ? `Скрихме обявата ти: ${flagsText(n.body.split(','))}. Поправи я и я пусни пак, светва веднага.` : n.kind === 'doubt' ? `Виж тази обява. ${logWhy({ what: 'doubt', note: n.body })}` : n.kind === 'doubt_man' ? `Съмнение за ${n.body?.split(';')[1] ?? 'човек'}. Виж и реши.` : TEXT[n.kind] ?? n.body ?? 'Ново известие'
  return <li><Link className="note lampy noticerow" to={DESK.includes(n.kind) ? deskPath(n) : n.kind === 'match' ? '/lyubimi' : '/az'}><span>{text}{['proof_no', 'review_no', 'removed', 'banned'].includes(n.kind) && n.body ? ` ${n.body}` : ''}</span></Link></li>
}

const SAID: Record<Says, string> = { owner: 'Каза ни, че те посрещна собственикът.', broker: 'Каза ни, че те посрещна брокер.', nobody: 'Каза ни, че никой не е дошъл.' }
/** След огледа питаме кой е отворил. Двама различни души, които кажат „брокер“, спират профила без нас. */
function Met({ r, asked, said, done }: { r: Ring; asked: boolean; said?: Says; done: () => void }) {
  const { oops, toast } = useApp()
  const [open, setOpen] = useState(false)
  const vote = (x: Says) => api.vote(r.id, x).then(() => { setOpen(false); toast(x === 'owner' ? 'Благодарим. Така следващият ще знае, че е истински.' : x === 'broker' ? 'Благодарим. Още един като теб и профилът спира сам.' : 'Жалко. Записахме го.'); done() }, oops)
  if (said && !open) return <p className="soft small center">{SAID[said]} <button type="button" className="link" onClick={() => setOpen(true)}>Промени</button></p>
  if (!asked && !open) return <p className="soft small center">Не е собственикът? <button type="button" className="link" onClick={() => setOpen(true)}>Кажи ни</button></p>
  return (
    <div className="met"><b className="h3">Кой те посрещна на огледа?</b><p className="small">{r.owner.name} няма да види кой какво е казал.</p>
      <div className="row"><button type="button" className="btn sm quiet" onClick={() => void vote('owner')}>Собственикът</button><button type="button" className="btn sm quiet" onClick={() => void vote('broker')}>Брокер</button><button type="button" className="btn sm quiet" onClick={() => void vote('nobody')}>Никой не дойде</button></div></div>
  )
}

/** Звъни брокер: собственикът го казва с едно копче, звънецът се прибира веднага */
function BrokerRang({ r, done }: { r: Ring; done: () => void }) {
  const { oops, toast } = useApp()
  const [open, setOpen] = useState(false)
  return (
    <><button type="button" className="link small" onClick={() => setOpen(true)}>Брокер е</button>
      {open && <Sheet title={`${r.tenant.name} е брокер?`} onClose={() => setOpen(false)} foot={<button type="button" className="btn lg wide" onClick={() => api.vote(r.id, 'broker').then(() => { setOpen(false); toast('Прибрахме звънеца. Благодарим.'); done() }, oops)}>Да, брокер е</button>}><p>Звънецът ще се прибере веднага. Щом двама различни собственици кажат същото, профилът спира. Не казваме кой го е посочил.</p></Sheet>}</>
  )
}

function Waiting({ r }: { r: Ring }) {
  const { oops, toast, refresh } = useApp()
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  const act = async (open: boolean) => {
    setBusy(true)
    try { await api.answer(r.id, open, open ? `Здравей, ${r.tenant.name}! Отворих ти. Избери си час за оглед.` : undefined); if (open) { buzz('open'); nav(`/domofon/${r.id}`) } else toast(`${r.tenant.name} ще получи учтив отказ.`) } catch (e) { oops(e) } finally { setBusy(false) }
  }
  return (
    <article className="visitka ringing"><div className="row"><Face person={r.tenant} size={52} /><div className="grow"><b className="h3">{r.tenant.name}</b><p className="soft small">Звънна {ago(r.created_at)} за {listingName(r.listing)}</p></div></div>
      <CardFacts card={r.card} />{r.card.about && <p>{r.card.about}</p>}{r.note && <p className="hand quote">„{r.note}“</p>}
      <div className="row"><button type="button" className="btn grow" disabled={busy} onClick={() => act(true)}><Icon name="key" />Отвори</button><button type="button" className="btn quiet" disabled={busy} onClick={() => act(false)}>Не този път</button></div>
      <p className="soft small center">Не търси за себе си? <BrokerRang r={r} done={() => refresh('rings')} /></p></article>
  )
}

function Thread({ r, me, reload }: { r: Ring; me: string; reload: () => void }) {
  const { tick, oops, toast, notices } = useApp()
  const own = r.owner_id === me
  const p = other(r, me)
  const msgs = useLoad(() => api.messages(r.id), [r.id, tick.messages])
  const contact = useLoad(() => (r.status === 'open' ? api.contact(r.id) : Promise.resolve(null)), [r.id, r.status])
  const slots = useLoad(() => (r.status === 'open' ? api.slots(r.listing_id) : Promise.resolve([])), [r.id, r.status, tick.rings])
  const views = useLoad(() => api.viewings(), [r.id, tick.rings])
  const votes = useLoad(() => api.votes(), [r.id, tick.rings])
  const met = !!r.answered_at && (r.status === 'open' || r.status === 'closed')
  const mine = views.data?.find((v) => v.ring_id === r.id)
  const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (r.unread) void api.markRead(r.id).then(reload) }, [r.id, r.unread]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = end.current?.parentElement; if (el) el.scrollTop = el.scrollHeight }, [msgs.data?.length, !!votes.data])
  const send = async () => { const b = text.trim(); if (!b) return; setText(''); try { await api.send(r.id, b); msgs.reload() } catch (e) { setText(b); oops(e) } }
  const book = async (id: string) => { try { await api.bookSlot(id); toast('Записан си за оглед.'); views.reload(); slots.reload() } catch (e) { oops(e); slots.reload() } }
  const free = (slots.data ?? []).filter((s) => !s.taken)
  return (
    <div className="thread">
      <header><Link to="/domofon" className="icon-btn back" aria-label="Назад"><Icon name="left" /></Link><Face person={p} size={46} /><div className="grow"><b className="h3">{p.name}</b><span className="soft small">{own ? 'иска да наеме' : 'собственик'}, {WORD[r.status].toLowerCase()}</span></div>
        {(r.status === 'open' || r.status === 'ringing') && <button type="button" className="btn quiet sm" onClick={async () => { try { await api.leave(r.id); reload(); toast(r.status === 'open' ? 'Разговорът е затворен.' : 'Спря да звъни.') } catch (e) { oops(e) } }}>{r.status === 'open' ? 'Приключи' : 'Откажи'}</button>}</header>
      <div className="thread-body">
        <ListingRow l={r.listing} />
        {own && <div className="visitka flat"><CardFacts card={r.card} />{r.card.about && <p>{r.card.about}</p>}</div>}
        {r.note && <div className={'msg ' + (own ? 'in' : 'out')}><p>{r.note}</p></div>}
        {r.status === 'open' && contact.data && <div className="opened"><b>Отворено. Сега се виждате.</b><ul>{contact.data.phone && <li><Icon name="phone" /><a href={`tel:${contact.data.phone.replace(/\s/g, '')}`}>{contact.data.phone}</a></li>}{contact.data.address && <li><Icon name="pin" />{contact.data.address}</li>}{contact.data.bell && <li><Icon name="intercom" />На звънеца пише „{contact.data.bell}“</li>}{!own && <li><Icon name="shield" />Не давай пари преди оглед и подпис.</li>}</ul></div>}
        {r.status === 'open' && !own && !mine && free.length > 0 && <div className="slots"><b>Избери час за оглед</b><div className="row">{free.slice(0, 9).map((s) => <button type="button" key={s.id} className="hour num" onClick={() => void book(s.id)}>{dayShort(new Date(s.starts_at))}, {time(new Date(s.starts_at))}</button>)}</div></div>}
        {mine && <div className="slots booked"><span><Icon name="calendar" /><b>Оглед {dayNamed(new Date(mine.starts_at))} в {time(new Date(mine.starts_at))}</b></span><button type="button" className="link small" onClick={async () => { try { await api.cancelSlot(mine.slot_id); views.reload(); slots.reload(); toast('Огледът е отменен.') } catch (e) { oops(e) } }}>Отмени</button></div>}
        {(msgs.data ?? []).map((m, i, all) => { const d = new Date(m.created_at); const fresh = i === 0 || dayNamed(new Date(all[i - 1]!.created_at)) !== dayNamed(d); return <Fragment key={m.id}>{fresh && <p className="msg-day">{dayNamed(d)}</p>}<div className={'msg ' + (m.sender_id === me ? 'out' : 'in')}><p>{m.body}</p><time>{time(d)}</time></div></Fragment> })}
        {r.status === 'ringing' && <p className="soft center">{own ? 'Чака да отвориш.' : `Звъни при ${p.name}. Щом отвори, ще можете да си пишете.`}</p>}
        {(r.status === 'declined' || r.status === 'expired' || r.status === 'closed' || r.status === 'cancelled') && <p className="soft center">{WORD[r.status]}. Тук вече не се пише.</p>}
        {!own && met && votes.data && !mine && <Met r={r} asked={notices.some((n) => n.kind === 'how_was' && n.ring_id === r.id)} said={votes.data[r.id]} done={() => { votes.reload(); reload() }} />}
        {own && met && r.status === 'open' && votes.data && !votes.data[r.id] && <p className="soft small center">Не търси за себе си? <BrokerRang r={r} done={reload} /></p>}
        <div ref={end} />
      </div>
      {r.status === 'open' ? <form className="composer" onSubmit={(e) => { e.preventDefault(); void send() }}><Link className="icon-btn" to={`/dogovor?obyava=${r.listing.code}`} aria-label="Направи договор" title="Направи договор"><Icon name="doc" /></Link><label className="vh" htmlFor="msg">Съобщение</label><input id="msg" className="in" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Напиши нещо" autoComplete="off" /><button className="btn" aria-label="Изпрати" disabled={!text.trim()}><Icon name="send" /></button></form>
        : own && r.status === 'ringing' ? <div className="composer"><Link className="btn wide" to="/domofon">Към звънеца</Link></div> : null}
    </div>
  )
}
export const kindName = (r: Ring) => KINDS[r.listing.kind].one
