import { useState } from 'react'
import type { Listing } from '../api/types'
import { MONTHS, eur } from '../lib/format'
import { yearCost } from '../lib/cost'

const H = 158
const SHORT = ['Я', 'Ф', 'М', 'А', 'М', 'Ю', 'Ю', 'А', 'С', 'О', 'Н', 'Д']

/** Наемът е половината истина. Това е другата половина. */
export function YearCostChart({ l }: { l: Listing }) {
  const c = yearCost(l)
  const [at, setAt] = useState<number | null>(null)
  if (!c.known) return <p className="note">Собственикът не е казал какви са сметките. Питай го на домофона.</p>
  const m = at == null ? null : c.months[at]!
  const max = c.top
  return (
    <figure className="yearcost">
      <figcaption>
        <b className="x num">{eur(m ? m.total : c.avg)}</b>
        <span>{m ? <>през {MONTHS[at!]}: {eur(m.rent)} наем{l.fee > 0 ? ' и такса вход' : ''}, {eur(m.bills)} сметки</> : <>средно на месец с всички сметки</>}</span>
      </figcaption>
      <div className="yc-bars" onMouseLeave={() => setAt(null)}>
        {c.months.map((x, i) => (
          <button type="button" key={i} className={at === i ? 'on' : ''} aria-label={`${MONTHS[i]}: ${eur(x.total)}, от тях ${eur(x.bills)} сметки`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)}>
            <span className="yc-top num">{at == null && (i === c.topAt || i === c.lowAt) ? eur(x.total) : ''}</span>
            <span className="yc-bills" style={{ height: Math.max(3, Math.round((x.bills / max) * H)) }} />
            <span className="yc-rent" style={{ height: Math.round((x.rent / max) * H) }} />
            <span className="yc-m">{SHORT[i]}</span>
          </button>
        ))}
      </div>
      <ul className="yc-key small">
        <li><i className="k-rent" />Наем{l.fee > 0 ? ` и такса вход (${eur(l.fee)})` : ''}</li>
        <li><i className="k-bills" />Ток, вода, отопление, по думите на собственика</li>
      </ul>
    </figure>
  )
}
