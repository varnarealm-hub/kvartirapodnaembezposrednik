import { useState } from 'react'
import { Icon } from '../ui/icons'

/** Полето за търсене в пулта. Търси при Enter или с лупата, не на всяка буква. */
export function Finder({ id, label, placeholder, onFind, start = '' }: { id: string; label: string; placeholder: string; onFind: (q: string) => void; start?: string }) {
  const [v, setV] = useState(start)
  return (
    <form className="finder" role="search" onSubmit={(e) => { e.preventDefault(); onFind(v.trim()) }}>
      <label className="vh" htmlFor={id}>{label}</label><input id={id} className="in" type="search" value={v} placeholder={placeholder} maxLength={80} autoComplete="off" onChange={(e) => { setV(e.target.value); if (!e.target.value) onFind('') }} />
      <button className="btn quiet" aria-label="Търси"><Icon name="search" /></button>
    </form>
  )
}
