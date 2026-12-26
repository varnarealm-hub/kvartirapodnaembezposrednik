import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api, demo } from '../api'
import type { Card, Listing, Ring } from '../api/types'
import { ago, answerTime } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Mark } from '../brand/Logo'
import { Face, Sheet, buzz } from './bits'
import { CardFacts, CardForm, cardReady } from './CardForm'
import { Icon } from './icons'

/** Домофонът: звъниш, питат те „Кой е?“, отварят ти. */
export function Intercom({ l }: { l: Listing }) {
  const { me, needMe, gate, toast, oops, tick, favs, toggleFav } = useApp()
  const nav = useNavigate()
  const [step, setStep] = useState<null | 'card' | 'note'>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const rings = useLoad(async () => (me ? await api.rings() : []), [me?.id, tick.rings])
  const card = useLoad(async (): Promise<Card> => (me ? await api.card() : {}), [me?.id])
  const queue = useLoad(() => api.queue(l.id), [l.id, tick.rings])
  const ring: Ring | undefined = rings.data?.find((r) => r.listing_id === l.id && r.tenant_id === me?.id)
  const own = me?.id === l.owner_id
  const full = (queue.data ?? 0) >= 10
  const name = l.owner.name

  const was = useRef(ring?.status)
  useEffect(() => { if (was.current === 'ringing' && ring?.status === 'open') { buzz('open'); toast(`${name} ти отвори.`) } was.current = ring?.status }, [ring?.status, name, toast])

  // щом профилът е готов, тук или през писмото (?zvan), човекът продължава да звъни, без да натиска пак
  const { pathname, search } = useLocation()
  const back = /[?&]zvan/.test(search)
  const want = useRef(back)
  useEffect(() => { if (!gate && !me && !back) want.current = false }, [gate]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!want.current || !me) return
    want.current = false
    if (back) void nav(pathname, { replace: true, preventScrollReset: true })
    if (own) return
    void Promise.all([api.card(), api.rings()]).then(([c, r]) => { card.set(c); if (!r.some((x) => x.listing_id === l.id && x.tenant_id === me.id)) setStep(cardReady(c) ? 'note' : 'card') }, oops)
  }, [me?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const press = () => {
    if (!me) want.current = true
    if (!needMe('За да звъннеш, кажи кой си.', undefined, `${pathname}?zvan=1`)) return
    setStep(cardReady(card.data) ? 'note' : 'card')
  }
  const ringNow = async () => {
    setBusy(true)
    try { await api.ring(l.id, note); buzz('ring'); setStep(null); setNote(''); rings.reload(); queue.reload() } catch (e) { oops(e) } finally { setBusy(false) }
  }
  const st = ring?.status
  const got = l.owner.rings_got
  return (
    <section className={'domofon' + (st === 'ringing' ? ' is-ringing' : '') + (st === 'open' ? ' is-open' : '')} aria-label="Домофон">
      <div className="grille" aria-hidden="true" />
      <div className="nameplate"><span className="hand">{name}</span></div>
      {own ? (
        <><p>Това е твоята обява.</p><button type="button" className="btn wide" onClick={() => nav('/az')}>Към моите обяви</button></>
      ) : st === 'open' ? (
        <><p className="state"><Mark size={30} letter="var(--ink)" /> <span><b>Отвориха ти.</b> Пишете си и избери час за оглед.</span></p><button type="button" className="btn lg wide" onClick={() => nav(`/domofon/${ring!.id}`)}>Влез в разговора</button></>
      ) : st === 'ringing' ? (
        <><div className="bell on" aria-hidden="true"><i /><i /><Icon name="intercom" /></div><p className="state center"><b>Звъни при {name}…</b> <span>Ще ти кажем, щом отвори. Можеш да продължиш да търсиш.</span></p>
          {demo?.landlord === l.owner_id && <button type="button" className="btn wide" onClick={() => { demo!.setRole('owner'); nav('/domofon') }}>В прегледа {name} си и ти. Иди да отвориш</button>}
          <button type="button" className="link small" onClick={async () => { try { await api.leave(ring!.id); toast('Спря да звъни.'); rings.reload() } catch (e) { oops(e) } }}>Откажи звъненето</button></>
      ) : st === 'declined' || st === 'expired' || st === 'closed' || st === 'cancelled' ? (
        <p className="state"><span><b>{st === 'declined' ? 'Този път не отвориха.' : st === 'expired' ? 'Не отговориха за три дни.' : 'Разговорът е затворен.'}</b> Има и други светнали прозорци.</span></p>
      ) : (
        <>
          <button type="button" className="btn lg wide ringbtn" onClick={press} disabled={full}><Icon name="intercom" />{full ? 'Опашката е пълна' : `Звънни на ${name}`}</button>
          {full ? <p className="small center">Десет души чакат отговор. <button type="button" className="link" onClick={() => toggleFav(l.id)}>{favs.has(l.id) ? 'Запазена е в любими' : 'Запази я'}</button> и пробвай пак.</p>
            : <p className="small center">{queue.data ? `Пред теб ${queue.data === 1 ? 'чака един човек' : `чакат ${queue.data}`}. ` : ''}Телефонът ти остава скрит, докато не ти отворят.</p>}
        </>
      )}
      <ul className="domofon-facts small">
        {got >= 3 && <li><Icon name="check" />Отговаря на {l.owner.rings_answered} от {got} звънения{l.owner.answer_minutes != null ? `, обикновено ${answerTime(l.owner.answer_minutes)}` : ''}</li>}
        <li><Icon name="clock" />Потвърди, че е свободна, {ago(l.confirmed_at)}</li>
      </ul>

      {step && (
        <Sheet title={step === 'card' ? 'Кой е?' : `Звъниш на ${name}`} onClose={() => setStep(null)}
          foot={step === 'note' ? <button type="button" className="btn lg wide" disabled={busy} onClick={ringNow}><Icon name="intercom" />Звънни</button> : undefined}>
          {step === 'card' ? (
            <div className="stack" style={{ '--g': '18px' } as React.CSSProperties}>
              <p>Това чува всеки, който звънне. Попълваш го веднъж и важи за всички звънци.</p>
              <CardForm value={card.data ?? {}} submit="Готово, звъня" onSave={async (c) => { try { await api.saveCard(c); card.set(c); setStep('note') } catch (e) { oops(e) } }} />
            </div>
          ) : (
            <div className="stack" style={{ '--g': '18px' } as React.CSSProperties}>
              <div className="visitka"><div className="row"><Face person={me!} size={48} /><b className="h3">{me!.name}</b><button type="button" className="link small" style={{ marginLeft: 'auto' }} onClick={() => setStep('card')}>Промени</button></div>
                <CardFacts card={card.data ?? {}} />{card.data?.about && <p>{card.data.about}</p>}</div>
              <div className="field"><label htmlFor="ring-note">Кажи нещо и ти</label><textarea id="ring-note" className="in" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={`Здравей, ${name}! Хареса ми, защото…`} /><p className="hint">По желание. Едно човешко изречение помага повече от десет въпроса.</p></div>
            </div>
          )}
        </Sheet>
      )}
    </section>
  )
}
