import { useEffect, useId, useRef, useState } from 'react'
import { useHref, useNavigate } from 'react-router'
import { one } from '../api/source'
import { asCode, parse, queryLabel, type Query } from '../lib/parse'
import { listingUrl, queryPath } from '../lib/slug'
import { Icon } from './icons'

export function SearchBox({ start = '', prefer, onQuery, big }: { start?: string; prefer?: string; onQuery?: (q: Query, left: string[]) => void; big?: boolean }) {
  const [v, setV] = useState(start)
  const id = useId()
  const nav = useNavigate()
  // адресът и името на полето са за случая, в който човекът натисне „Търси“, преди приложението да е тук
  const action = useHref('/tarsi')
  const was = useRef(start)
  useEffect(() => { if (was.current !== start) { was.current = start; setV(start) } }, [start])
  const go = async (text: string) => {
    // код от листче на вратата води право при обявата
    const code = asCode(text)
    if (code) { const l = await one(code).catch(() => null); if (l) return nav(listingUrl(l)) }
    const { query, left } = parse(text, new Date(), prefer)
    if (onQuery) onQuery(query, left)
    else nav(queryPath(query), { state: { left } })
  }
  const live = v.trim() ? parse(v, new Date(), prefer) : null
  const label = live && Object.keys(live.query).length ? queryLabel(live.query) : ''
  return (
    <form className={'searchbox' + (big ? ' big' : '')} role="search" action={action} onSubmit={(e) => { e.preventDefault(); void go(v) }}>
      <label htmlFor={id} className="vh">Какво търсиш</label>
      <Icon name="search" />
      <input id={id} name="kazano" value={v} onChange={(e) => setV(e.target.value)} placeholder="двустаен в Чайка до 550, с куче" autoComplete="off" autoCapitalize="none" enterKeyHint="search" spellCheck={false} />
      {v && <button type="button" className="icon-btn" aria-label="Изчисти" onClick={() => { setV(''); if (onQuery) onQuery({}, []) }}><Icon name="close" /></button>}
      <button className="btn" type="submit">Търси</button>
      {big && label && <p className="understood" aria-live="polite">Разбрах: {label}</p>}
    </form>
  )
}
