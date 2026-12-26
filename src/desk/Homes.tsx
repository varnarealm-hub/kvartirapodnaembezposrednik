import { useEffect, useState } from 'react'
import { api } from '../api'
import type { HomeWhat, Listing } from '../api/types'
import { flagsText } from '../data/dict'
import { pl } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Pick } from '../ui/bits'
import { Judge } from '../ui/Judge'
import { ListingRow } from '../ui/ListingCard'
import { Loading, SmallBabi } from '../pages/Misc'
import { Finder } from './Finder'

export const homeState = (l: Listing): [string, string] => l.review === 'blocked' ? ['Спряна', 'brick'] : l.review === 'hold' ? ['Чака преглед', 'brick']
  : l.status === 'active' ? ['Свети', 'lamp'] : l.status === 'rented' ? ['Отдадена', 'soft'] : l.status === 'draft' ? [l.flags.length ? 'Непусната' : 'Чернова', 'soft'] : ['Скрита', '']

export function HomeCase({ l, onPerson, onDone }: { l: Listing; onPerson?: (id: string) => void; onDone: () => void }) {
  const [word, cls] = homeState(l)
  const why = l.review === 'blocked' ? l.review_note : l.flags.length ? `${flagsText(l.flags).replace(/^./, (c) => c.toUpperCase())}.` : null
  return (
    <li className="case">
      <ListingRow l={l}><span className="row caseline"><span className={'tag ' + cls}>{word}</span>{onPerson && <button type="button" className="link small" onClick={() => onPerson(l.owner_id)}>{l.owner.name}</button>}<span className="soft small num">{l.code}</span></span></ListingRow>
      {why && <p className="small soft">{why}</p>}
      <Judge l={l} done={onDone} />
    </li>
  )
}

export function Homes({ onPerson, onDone, hold }: { onPerson: (id: string) => void; onDone: () => void; hold: number }) {
  const { oops } = useApp()
  const [q, setQ] = useState('')
  const [what, setWhat] = useState<HomeWhat>(hold ? 'hold' : 'all')
  const { data, loading, reload } = useLoad(() => api.homes({ what, q }), [what, q])
  const [more, setMore] = useState<Listing[]>([])
  useEffect(() => setMore([]), [data])
  const rows = [...(data?.rows ?? []), ...more]
  const W: [HomeWhat, string][] = [['all', 'Всички'], ...(hold ? [['hold', 'Чакат преглед'] as [HomeWhat, string]] : []), ['live', 'Светят'], ['paused', 'Скрити'], ['draft', 'Непуснати'], ['blocked', 'Спрени'], ['rented', 'Отдадени']]
  return (
    <section className="stack">
      <Finder id="d-homes" label="Търси обява" placeholder="Код, град, квартал или заглавие" onFind={setQ} />
      <Pick name="homes" label="Кои обяви" options={W} value={what} onChange={setWhat} />
      {loading && !data ? <Loading /> : <p className="soft small">{pl(data?.total ?? 0, 'обява', 'обяви')}</p>}
      {rows.length ? <ul>{rows.map((l) => <HomeCase key={l.id} l={l} onPerson={onPerson} onDone={() => { reload(); onDone() }} />)}</ul> : data && <p className="soft row"><SmallBabi />Няма такива.</p>}
      {rows.length < (data?.total ?? 0) && <button type="button" className="btn quiet" style={{ justifySelf: 'start' }} onClick={() => void api.homes({ what, q, from: rows.length }).then((x) => setMore((m) => [...m, ...x.rows]), oops)}>Покажи още</button>}
    </section>
  )
}
