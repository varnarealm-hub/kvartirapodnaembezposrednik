import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import type { Listing } from '../api/types'
import { KINDS } from '../data/dict'
import { eur, floorText, freeFrom, num } from '../lib/format'
import { distance } from '../lib/match'
import type { Query } from '../lib/parse'
import { listingUrl } from '../lib/slug'
import { useApp } from '../state'
import { Pic, patchVar } from './bits'
import { Icon } from './icons'

export { listingUrl }
export const listingName = (l: Pick<Listing, 'kind' | 'district'>) => `${KINDS[l.kind].one}, ${l.district}`

/** Всяка обява е кръпка от фасадата, в цвета на своя собственик */
export function ListingCard({ l, q, eager, still }: { l: Listing; q?: Query; eager?: boolean; /** Още не е пусната: само показва как ще изглежда */ still?: boolean }) {
  const { favs, toggleFav } = useApp()
  const on = favs.has(l.id)
  const d = q ? distance(l, q) : undefined
  const inside = (
    <>
      <span className="card-pic">
        <Pic photo={l.photos[0]} eager={eager} alt="" />
        <span className="card-tags">
          {l.example && <span className="tag white">Пример</span>}
          {l.owner.owner_checked_at && <span className="tag">Проверен собственик</span>}
        </span>
      </span>
      <span className="card-top"><b className="x card-price num">{l.price ? eur(l.price) : '\u00a0'}</b><span className="num">{num(l.area)} м²</span></span>
      {still ? <b className="card-name">{listingName(l)}</b> : <h3>{listingName(l)}</h3>}
      <span className="card-more">
        {q?.city ? null : `${l.city}. `}
        {[floorText(l.floor, l.floors), freeFrom(l.free_from).toLowerCase()].filter(Boolean).join(', ')}
        {d !== undefined && q?.near ? `. На ${d < 1 ? `${Math.max(1, Math.round(d * 10)) * 100} м` : `${d.toFixed(1).replace('.', ',')} км`} от ${q.near}` : ''}
      </span>
    </>
  )
  return (
    <article className="card" style={{ '--wall': patchVar(l.owner.patch) } as CSSProperties}>
      {still ? <div className="card-link">{inside}</div> : <Link to={listingUrl(l)} className="card-link">{inside}</Link>}
      {still ? <span className="fav" aria-hidden="true"><Icon name="heart" /></span> : <button type="button" className={'fav' + (on ? ' on' : '')} aria-pressed={on} aria-label={on ? `Махни ${listingName(l)} от любими` : `Запази ${listingName(l)}`} onClick={() => toggleFav(l.id)}><Icon name="heart" fill={on} /></button>}
    </article>
  )
}

export function ListingRow({ l, children }: { l: Listing; children?: React.ReactNode }) {
  return (
    <div className="lrow">
      <Link to={listingUrl(l)} className="lrow-pic" style={{ background: patchVar(l.owner.patch) }}><Pic photo={l.photos[0]} alt="" /></Link>
      <div className="grow">
        <Link to={listingUrl(l)} className="lrow-name"><b>{listingName(l)}</b></Link>
        <span className="soft small">{eur(l.price)}, {num(l.area)} м², {l.city}</span>
        {children}
      </div>
    </div>
  )
}
