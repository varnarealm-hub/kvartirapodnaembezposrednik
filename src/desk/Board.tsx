import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import type { Overview } from '../api/types'
import { day, fromYmd, num, pl } from '../lib/format'
import { useLoad } from '../state'
import { SmallBabi } from '../pages/Misc'
import { LogLine } from './Log'

type Key = 'people' | 'listings' | 'rings'
/** Последните 30 дни на стълбчета. Пръст върху стълбче показва деня. */
function Trend({ label, n, days, k }: { label: string; n: number; days: Overview['days']; k: Key }) {
  const [at, setAt] = useState<number | null>(null)
  const max = Math.max(1, ...days.map((d) => d[k]))
  const d = at === null ? null : days[at]
  return (
    <div className="trend">
      <div><span>{label}</span><b className="x num">{num(d ? d[k] : n)}</b><span className="soft small">{d ? day(fromYmd(d.d)) : 'за 7 дни'}</span></div>
      <div className="bars" role="img" aria-label={`${label}: ${num(n)} за последните 7 дни, ${num(days.reduce((s, x) => s + x[k], 0))} за 30 дни`} onPointerLeave={() => setAt(null)}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.min(days.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * days.length)))) }}
        onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.min(days.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * days.length)))) }}>
        {days.map((x, i) => <i key={x.d} className={(i >= days.length - 7 ? 'week' : '') + (i === at ? ' on' : '')} style={{ height: `${x[k] ? Math.max(6, (x[k] / max) * 100) : 2}%` }} />)}
      </div>
    </div>
  )
}

export function Board({ o, onPerson, onDone }: { o: Overview; onPerson: (id: string) => void; onDone: () => void }) {
  const log = useLoad(() => api.log('auto'), [])
  const last = (log.data ?? []).slice(0, 5)
  const did = [o.refused_week && `не пусна ${pl(o.refused_week, 'обява', 'обяви')}`, o.stopped_week && `спря ${pl(o.stopped_week, 'обява или профил', 'обяви и профили')}`].filter(Boolean).join(' и ')
  return (
    <div className="board">
      <section className="stack"><h2 className="h3">Последните дни</h2>
        <div className="trends"><Trend label="Нови хора" n={o.people_week} days={o.days} k="people" /><Trend label="Нови обяви" n={o.live_week} days={o.days} k="listings" /><Trend label="Звънения" n={o.rings_week} days={o.days} k="rings" /></div>
        <dl className="deskfacts">
          <div><dt>Обяви, които светят сега</dt><dd className="num">{num(o.live)}</dd></div><div><dt>Отдадени от началото</dt><dd className="num">{num(o.rented)}</dd></div>
          <div><dt>Хора общо</dt><dd className="num">{num(o.people)}</dd></div><div><dt>Отворена врата след звънене</dt><dd className="num">{o.rings_week ? `${Math.round((o.opened_week / o.rings_week) * 100)}%` : 'няма още'}</dd></div>
          <div><dt>Огледи тази седмица</dt><dd className="num">{num(o.seen_week)}</dd></div><div><dt>Спрени профили</dt><dd className="num">{num(o.banned)}</dd></div>
        </dl>
        {api.mode === 'demo' && <p className="soft small">Числата тук са измислени за прегледа.</p>}</section>
      <section className="stack"><h2 className="h3">Какво реши сайтът</h2>
        <p className="soft">{did ? `Тази седмица ${did}. Останалото мина само.` : 'Тази седмица не се наложи да спира нищо.'}</p>
        {last.length ? <ul className="desklist">{last.map((g) => <LogLine key={g.id} g={g} onPerson={onPerson} onDone={() => { log.reload(); onDone() }} />)}</ul> : <p className="soft row"><SmallBabi />Дневникът е празен.</p>}
        {last.length > 0 && <p><Link className="link" to="/domoupravitel?t=dnevnik">Целият дневник</Link></p>}</section>
    </div>
  )
}
