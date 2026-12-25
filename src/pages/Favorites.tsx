import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { find, one } from '../api/source'
import type { Listing } from '../api/types'
import { HEATING, PETS } from '../data/dict'
import { yearCost } from '../lib/cost'
import { eur, floorText, freeFrom, num, pl } from '../lib/format'
import { toParams } from '../lib/parse'
import { useApp, useLoad } from '../state'
import { Icon } from '../ui/icons'
import { ListingCard, listingName, listingUrl } from '../ui/ListingCard'
import { NeedMe } from './Domofon'
import { Loading, SmallBabi } from './Misc'

export function Favorites() {
  const { me, ready, favs, oops } = useApp()
  const key = [...favs].sort().join()
  const list = useLoad(async () => { if (!favs.size) return []; const all = await find({}); const hit = all.filter((l) => favs.has(l.id)); const rest = [...favs].filter((id) => !hit.some((l) => l.id === id)); const more = await Promise.all(rest.map((id) => one(id).catch(() => null))); return [...hit, ...more.filter((x): x is Listing => !!x)] }, [key])
  const saved = useLoad(() => (me ? api.searches() : Promise.resolve([])), [me?.id])
  const [cmp, setCmp] = useState(false)
  if (!ready) return <div className="wrap band"><Loading /></div>
  if (!me) return <NeedMe title="Любимите стоят в профила ти" />
  const rows = list.data ?? []
  return (
    <section className="band"><div className="wrap stack" style={{ '--g': '40px' } as React.CSSProperties}>
      {(saved.data?.length ?? 0) > 0 && <section className="stack"><h1 className="h2">Запазени търсения</h1><ul className="saved">{saved.data!.map((s) => <li key={s.id}><Link to={`/tarsi?${toParams(s.query)}`} onClick={() => void api.touchSearch(s.id)}><b>{s.label}</b><span className="soft small">{s.fresh ? `${pl(s.fresh, 'нова', 'нови')} от последния път` : 'Още нищо ново'}</span></Link>{!!s.fresh && <i className="dot num">{s.fresh}</i>}<button type="button" className="icon-btn" aria-label={`Изтрий търсенето ${s.label}`} onClick={() => api.removeSearch(s.id).then(saved.reload, oops)}><Icon name="trash" /></button></li>)}</ul></section>}
      <section className="stack" style={{ '--g': '22px' } as React.CSSProperties}>
        <div className="row between"><h2>Любими</h2>{rows.length > 1 && <div className="pick two"><label><input type="radio" name="cmp" checked={!cmp} onChange={() => setCmp(false)} /><span>Снимки</span></label><label><input type="radio" name="cmp" checked={cmp} onChange={() => setCmp(true)} /><span>Сравни</span></label></div>}</div>
        {list.loading && !list.data ? <Loading /> : !rows.length ? <div className="empty"><SmallBabi /><h3 className="h3">Още нищо не ти е харесало</h3><p>Натисни сърцето на някоя обява и тя идва тук, за да ги сравниш.</p><Link className="btn" to="/tarsi">Търси квартира</Link></div>
          : cmp ? <Compare rows={rows.slice(0, 6)} /> : <div className="cards">{rows.map((l) => <ListingCard key={l.id} l={l} />)}</div>}
      </section>
    </div></section>
  )
}

function Compare({ rows }: { rows: Listing[] }) {
  const best = (f: (l: Listing) => number, dir: 1 | -1) => { const v = rows.map(f); return dir === 1 ? Math.max(...v) : Math.min(...v) }
  const cost = (l: Listing) => { const c = yearCost(l); return c.known ? c.avg : l.price + l.fee }
  const R: [string, (l: Listing) => string, ((l: Listing) => boolean)?][] = [
    ['Наем', (l) => eur(l.price), (l) => l.price === best((x) => x.price, -1)],
    ['Средно със сметките', (l) => eur(cost(l)), (l) => cost(l) === best(cost, -1)],
    ['Първия ден', (l) => eur(l.price + l.deposit), (l) => l.price + l.deposit === best((x) => x.price + x.deposit, -1)],
    ['Площ', (l) => `${num(l.area)} м²`, (l) => l.area === best((x) => x.area, 1)],
    ['Етаж', (l) => floorText(l.floor, l.floors)?.replace('Етаж ', '') ?? 'не е казан'],
    ['Отопление', (l) => (l.heating ? HEATING[l.heating] : 'не е казано')],
    ['Любимец', (l) => PETS[l.pets].split(',')[0]!],
    ['Адресна регистрация', (l) => (l.registration ? 'Да' : 'Не')],
    ['Кога', (l) => freeFrom(l.free_from).replace('Свободна ', '')],
  ]
  return (
    <div className="scroll"><table className="compare"><thead><tr><th scope="col"><span className="vh">Показател</span></th>{rows.map((l) => <th key={l.id} scope="col"><Link to={listingUrl(l)}>{listingName(l)}</Link></th>)}</tr></thead>
      <tbody>{R.map(([t, f, w]) => <tr key={t}><th scope="row">{t}</th>{rows.map((l) => <td key={l.id} className={w?.(l) ? 'win num' : 'num'}>{f(l)}</td>)}</tr>)}</tbody></table></div>
  )
}
