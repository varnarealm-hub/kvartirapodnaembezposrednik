import { useEffect, useState } from 'react'
import { api } from '../api'
import type { Human, HumanSet, HumanWhat, Says } from '../api/types'
import { ago, day, pl } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Face, Field, Pick, Sheet, Switch } from '../ui/bits'
import { Icon } from '../ui/icons'
import { StopSheet } from '../ui/Judge'
import { Loading, SmallBabi, Trouble } from '../pages/Misc'
import { Finder } from './Finder'
import { HomeCase } from './Homes'
import { LogLine } from './Log'

function Tags({ h }: { h: Human }) {
  return <>{h.banned_at && <span className="tag brick">Спрян</span>}{h.admin && <span className="tag">Домоуправител</span>}{h.checked && <span className="tag">Проверен</span>}{!h.checked && h.met_owner > 0 && <span className="tag">Потвърден</span>}{h.broker_votes > 0 && !h.banned_at && <span className="tag soft">Казаха, че е брокер: {h.broker_votes}</span>}{h.twins > 0 && <span className="tag soft">Още {pl(h.twins, 'профил', 'профила')} на този телефон</span>}</>
}

export function People({ onPerson, tick }: { onPerson: (id: string) => void; tick: number }) {
  const { oops } = useApp()
  const [q, setQ] = useState('')
  const [what, setWhat] = useState<HumanWhat>('all')
  const { data, loading } = useLoad(() => api.people(q, what, 0), [q, what, tick])
  const [more, setMore] = useState<Human[]>([])
  useEffect(() => setMore([]), [data])
  const rows = [...(data?.rows ?? []), ...more]
  const W: [HumanWhat, string][] = [['all', 'Всички'], ['owners', 'Собственици'], ['tenants', 'Наематели'], ['brokers', 'Приличат на брокери'], ['banned', 'Спрени'], ['admins', 'Домоуправители']]
  return (
    <section className="stack">
      <Finder id="d-people" label="Търси човек" placeholder="Име, имейл, телефон или код на обява" onFind={setQ} />
      <Pick name="people" label="Кои хора" options={W} value={what} onChange={setWhat} />
      {loading && !data ? <Loading /> : <p className="soft small">{pl(data?.total ?? 0, 'човек', 'души')}</p>}
      {rows.length ? <ul className="desklist">{rows.map((h) => (
        <li key={h.id}><button type="button" className="hrow" onClick={() => onPerson(h.id)}><Face person={h} size={48} /><span className="grow"><b>{h.name}</b><span className="soft small one">{h.email}</span><span className="small">{[h.listings && pl(h.listings, 'обява', 'обяви'), h.rings && pl(h.rings, 'звънене', 'звънения')].filter(Boolean).join(', ') || 'Само разглежда'}</span><span className="row caseline"><Tags h={h} /></span></span><Icon name="right" /></button></li>
      ))}</ul> : data && <p className="soft row"><SmallBabi />Няма такъв човек.</p>}
      {rows.length < (data?.total ?? 0) && <button type="button" className="btn quiet" style={{ justifySelf: 'start' }} onClick={() => void api.people(q, what, rows.length).then((x) => setMore((m) => [...m, ...x.rows]), oops)}>Покажи още</button>}
    </section>
  )
}

const SAYS: Record<Says, string> = { owner: 'собственик е', broker: 'брокер е', nobody: 'никой не е дошъл на огледа' }

/** Досието на един човек: всичко, което сайтът знае за него, и всичко, което може да се направи. Без чуждите разговори. */
export function PersonSheet({ id, onClose, onPerson, onDone }: { id: string; onClose: () => void; onPerson: (id: string) => void; onDone: () => void }) {
  const { me, oops, toast } = useApp()
  const { data: h, error, reload } = useLoad(() => api.person(id), [id])
  const homes = useLoad(() => api.homes({ owner: id }), [id])
  const [stop, setStop] = useState(false)
  const [sure, setSure] = useState(false)
  const all = () => { reload(); homes.reload(); onDone() }
  const run = (p: Promise<unknown>, t: string) => p.then(() => { toast(t); all() }, oops)
  const set = (s: HumanSet, t = 'Запазено.') => run(api.setPerson(id, s), t)
  const self = me?.id === id
  return (
    <Sheet title={h?.name ?? 'Човек'} wide onClose={onClose}>
      {error ? <Trouble onRetry={reload} /> : !h ? <Loading /> : (
        <div className="stack person">
          <p className="row"><Tags h={h} /></p>
          <dl className="deskfacts">
            <div><dt>Имейл</dt><dd><a href={`mailto:${h.email}`}>{h.email}</a>{!h.confirmed && ' (не е потвърден)'}</dd></div>
            <div><dt>Телефон</dt><dd>{h.phone ? <a href={`tel:${h.phone.replace(/\s/g, '')}`}>{h.phone}</a> : 'Не е дал'}</dd></div>
            <div><dt>Работа</dt><dd>{h.work ?? 'Не е казал'}</dd></div>
            <div><dt>Тук е от</dt><dd>{day(new Date(h.created_at))}</dd></div>
            <div><dt>Последно влизане</dt><dd>{h.seen_at ? ago(h.seen_at) : 'Още не е'}</dd></div>
            <div><dt>Звънял на</dt><dd>{pl(h.rings, 'квартира', 'квартири')}</dd></div>
          </dl>
          {h.banned_at && <p className="note"><b>Спрян {ago(h.banned_at)}.</b> {h.ban_note}</p>}
          {h.twins_list.length > 0 && <p>Със същия телефон: {h.twins_list.map((t, i) => <span key={t.id}>{i ? ', ' : ''}<button type="button" className="link" onClick={() => onPerson(t.id)}>{t.name}</button>{t.banned ? ' (спрян)' : ''}</span>)}</p>}
          <div className="row">
            {h.banned_at ? <button type="button" className="btn sm" onClick={() => void run(api.ban(id, false), `Профилът на ${h.name} е върнат.`)}><Icon name="check" />Върни профила</button>
              : !h.admin && <button type="button" className="btn sm quiet" onClick={() => setStop(true)}>Спри профила</button>}
            <a className="btn sm quiet" href={`mailto:${h.email}?subject=${encodeURIComponent('Вход Б')}`}><Icon name="send" />Прати имейл</a>
          </div>

          <section className="stack"><h3>Обяви</h3>{homes.data?.rows.length ? <ul>{homes.data.rows.map((l) => <HomeCase key={l.id} l={l} onDone={all} />)}</ul> : <p className="soft">Няма.</p>}</section>

          <section className="stack"><h3>Права</h3>
            <Switch checked={h.checked} onChange={(v) => void set({ checked: v }, v ? 'Табелката „Проверен собственик“ е сложена.' : 'Табелката е махната.')}><b>Проверен собственик</b><span className="soft small" style={{ display: 'block' }}>Включи го само след като ти е показан документ за имота</span></Switch>
            {!self && <Switch checked={h.admin} onChange={(v) => void set({ admin: v }, v ? `${h.name} вече влиза в този пулт.` : 'Достъпът до пулта е спрян.')}><b>Домоуправител</b><span className="soft small" style={{ display: 'block' }}>Вижда и променя всичко тук, освен кой е домоуправител</span></Switch>}
            <Limits key={`${h.max_live}-${h.max_year}`} h={h} onSave={set} /></section>

          {h.votes.length > 0 && <section className="stack"><h3>Какво казаха другите</h3><ul className="desklist">{h.votes.map((v, i) => <li key={i} className="small"><b>{v.by}</b> ({v.as_owner ? 'собственик' : 'наемател'}): {SAYS[v.says]}, {ago(v.at)}</li>)}</ul></section>}
          {h.log.length > 0 && <section className="stack"><h3>Дневник</h3><ul className="desklist">{h.log.map((g) => <LogLine key={g.id} g={{ ...g, user: null }} onDone={all} />)}</ul></section>}

          {!h.admin && <section className="stack"><h3>Изтриване</h3><p className="soft">Само ако човекът те е помолил. Изчезват профилът, обявите, снимките и разговорите му, без връщане. За нарушител ползвай „Спри профила“: той остава с причината и не се връща с нов.</p>
            <Switch checked={sure} onChange={setSure}><b>Да, помоли ме за това</b></Switch>
            <div><button type="button" className="btn brick sm" disabled={!sure} onClick={() => api.dropPerson(id).then(() => { toast('Профилът е изтрит.'); onDone(); onClose() }, oops)}>Изтрий профила завинаги</button></div></section>}
          {stop && <StopSheet title={`Спиране на профила на ${h.name}`} button="Спри профила" onClose={() => setStop(false)} onStop={(why) => { setStop(false); void run(api.ban(id, true, why), `Профилът на ${h.name} е спрян.`) }} />}
        </div>
      )}
    </Sheet>
  )
}

/** Празно поле значи „по общото правило“ */
function Limits({ h, onSave }: { h: Human; onSave: (s: HumanSet) => void }) {
  const [live, setLive] = useState(h.max_live === null ? '' : String(h.max_live))
  const [year, setYear] = useState(h.max_year === null ? '' : String(h.max_year))
  const n = (v: string) => (v.trim() === '' ? null : Number(v.replace(/\D/g, '')))
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); onSave({ max_live: n(live), max_year: n(year) }) }}>
      <div className="cols2"><Field id="h-live" label="Обяви наведнъж"><input id="h-live" className="in" inputMode="numeric" value={live} placeholder="По общото правило" onChange={(e) => setLive(e.target.value)} /></Field>
        <Field id="h-year" label="Жилища за година"><input id="h-year" className="in" inputMode="numeric" value={year} placeholder="По общото правило" onChange={(e) => setYear(e.target.value)} /></Field></div>
      <button className="btn sm quiet" style={{ justifySelf: 'start' }}>Запази границите</button>
    </form>
  )
}
