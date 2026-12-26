import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api'
import type { LogRow, LogWhat } from '../api/types'
import { KINDS } from '../data/dict'
import { ago, eur } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Pick } from '../ui/bits'
import { Icon, type IconName } from '../ui/icons'
import { Loading, SmallBabi } from '../pages/Misc'
import { WHAT, isLit, logWhy, undoLabel } from './words'

const ICON: Record<string, IconName> = { doubt: 'eye', sworn: 'home', refused: 'eye', ring_refused: 'intercom', paused: 'eye', stopped: 'close', banned: 'close', second_chance: 'check', let: 'check', unbanned: 'check', edited: 'pencil', status: 'lamp', rules: 'filter', block: 'flag', unblock: 'flag', person: 'user', person_deleted: 'trash', listing_deleted: 'trash' }

/** Ред от дневника: какво, за кого, защо и „Върни“, ако може */
export function LogLine({ g, onPerson, onDone }: { g: LogRow; onPerson?: (id: string) => void; onDone: () => void }) {
  const { oops, toast } = useApp()
  const [busy, setBusy] = useState(false)
  const undo = undoLabel(g)
  const why = logWhy(g)
  const lit = !g.undone_at && !!g.home && ['refused', 'paused', 'stopped'].includes(g.what) && isLit(g.home)
  const back = () => { setBusy(true); api.undo(g.id).then(() => { toast(g.what === 'banned' ? 'Профилът е върнат, заедно с обявите.' : 'Обявата свети.'); onDone() }, (e) => { setBusy(false); oops(e) }) }
  return (
    <li className={'logline' + (g.undone_at ? ' undone' : '')}>
      <Icon name={ICON[g.what] ?? 'list'} />
      <div>
        <p className="row between"><b>{WHAT[g.what] ?? g.what}</b><time className="soft small">{ago(g.at)}</time></p>
        {(g.home || g.user) && <p className="small">{g.home && <Link className="link" to={`/o/${g.home.code}`}>{KINDS[g.home.kind].one}, {g.home.district}, {eur(g.home.price)}</Link>}{g.home && g.user ? ', ' : ''}{g.user && (g.user_id && onPerson ? <button type="button" className="link" onClick={() => onPerson(g.user_id!)}>{g.user}</button> : g.user)}</p>}
        {why && <p className="small soft">{why}</p>}
        {g.what === 'doubt' && g.listing_id && g.home && isLit(g.home) && <p className="row small"><Link className="btn sm quiet" to={`/domoupravitel?reshi=${g.listing_id}`}>Виж и реши</Link></p>}
        {(undo || lit || g.undone_at || !g.auto) && <p className="row small">{lit && <span className="soft">Сега свети</span>}{undo && <button type="button" className="btn sm quiet" disabled={busy} onClick={back}>{undo}</button>}{g.undone_at && <span className="soft">Върнато {ago(g.undone_at)}</span>}{!g.auto && <span className="soft">{g.by ? `Реши ${g.by}` : 'Реши домоуправител'}</span>}</p>}
      </div>
    </li>
  )
}

export function Log({ onPerson }: { onPerson: (id: string) => void }) {
  const { oops } = useApp()
  const [params] = useSearchParams()
  const [what, setWhat] = useState<LogWhat>(params.get('vid') === 'asked' ? 'asked' : 'all')
  const { data, loading, reload } = useLoad(() => api.log(what), [what])
  const [more, setMore] = useState<LogRow[]>([])
  useEffect(() => setMore([]), [data])
  const rows = [...(data ?? []), ...more]
  const next = () => api.log(what, rows[rows.length - 1]!.id).then((x) => setMore((m) => [...m, ...x]), oops)
  const W: [LogWhat, string][] = [['all', 'Всичко'], ['auto', 'Реши сайтът'], ['mine', 'Реших аз'], ['stops', 'Спрени'], ['asked', 'Съмнения'], ['refused', 'Непуснати']]
  return (
    <section className="stack">
      <p className="soft">Всяко решение остава тук една година. Което не ти харесва, връщаш го с едно копче и сайтът не го взема пак за същото.</p>
      <Pick name="log" label="Какво показваме" options={W} value={what} onChange={setWhat} />
      {loading && !data ? <Loading /> : rows.length ? <ul className="desklist">{rows.map((g) => <LogLine key={g.id} g={g} onPerson={onPerson} onDone={reload} />)}</ul> : <p className="soft row"><SmallBabi />Още няма нищо.</p>}
      {rows.length > 0 && rows.length % 40 === 0 && <button type="button" className="btn quiet" style={{ justifySelf: 'start' }} onClick={() => void next()}>Покажи по-стари</button>}
    </section>
  )
}
