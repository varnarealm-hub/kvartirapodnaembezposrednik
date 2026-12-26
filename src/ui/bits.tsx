import { useEffect, useId, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { roomSvg } from '../art/rooms'
import type { Patch } from '../art/util'
import type { Person, Photo } from '../api/types'
import { Icon, type IconName } from './icons'

export const patchVar = (p: Patch) => `var(--p-${p})`

export function Face({ person, size = 44 }: { person: Pick<Person, 'name' | 'patch'>; size?: number }) {
  return <span className="face" style={{ '--z': `${size}px`, '--f': patchVar(person.patch) } as CSSProperties} aria-hidden="true">{person.name.trim()[0]?.toUpperCase()}</span>
}

const ROOM: Record<string, string> = { living: 'Хол', bedroom: 'Спалня', kitchen: 'Кухня', bath: 'Баня', terrace: 'Тераса', studio: 'Стая' }
export function Pic({ photo, alt, eager }: { photo?: Photo; alt?: string; eager?: boolean }) {
  const html = useMemo(() => (photo?.art ? { __html: roomSvg(photo.art.room, photo.art.seed, photo.art.style, photo.art.view) } : undefined), [photo])
  if (!photo) return <span className="pic none"><Icon name="camera" /></span>
  if (html) return <span className="pic" role="img" aria-label={alt ?? `Рисунка: ${ROOM[photo.art!.room]}`} dangerouslySetInnerHTML={html} />
  return <span className="pic"><img src={photo.url} alt={alt ?? ''} loading={eager ? 'eager' : 'lazy'} decoding="async" /></span>
}
export const photoLabel = (p: Photo) => (p.art ? ROOM[p.art.room] : undefined)

export function Sheet({ title, onClose, children, wide, foot }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; foot?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close() }, [])
  return (
    <dialog ref={ref} className={'sheet' + (wide ? ' wide' : '')} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="sheet-in">
        <header><h2 id={id} className="h3">{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Затвори"><Icon name="close" /></button></header>
        <div className="sheet-body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </dialog>
  )
}

/** zero: дума вместо нулата, когато нула значи „няма граница“ */
export function Stepper({ value, min, max, onChange, label, zero }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string; zero?: string }) {
  return (
    <div className="steps" role="group" aria-label={label}>
      <button type="button" aria-label="По-малко" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <output className={zero && !value ? 'word' : 'num'}>{zero && !value ? zero : value}</output>
      <button type="button" aria-label="Повече" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </div>
  )
}

export function Pick<T extends string>({ name, options, value, onChange, label }: { name: string; options: readonly (readonly [T, string])[]; value: T | undefined | null; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="pick" role="radiogroup" aria-label={label}>
      {options.map(([k, text]) => <label key={k}><input type="radio" name={name} checked={value === k} onChange={() => onChange(k)} /><span>{text}</span></label>)}
    </div>
  )
}
export function PickMany<T extends string>({ options, value, onChange, label }: { options: readonly (readonly [T, string])[]; value: readonly T[]; onChange: (v: T[]) => void; label?: string }) {
  return (
    <div className="pick" role="group" aria-label={label}>
      {options.map(([k, text]) => <label key={k}><input type="checkbox" checked={value.includes(k)} onChange={(e) => onChange(e.target.checked ? [...value, k] : value.filter((x) => x !== k))} /><span>{text}</span></label>)}
    </div>
  )
}
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return <label className="switch"><span>{children}</span><input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} /></label>
}
export function Field({ label, hint, error, children, id }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; id: string }) {
  return (
    <div className="field"><label htmlFor={id}>{label}</label>{children}{error ? <p className="err" id={id + '-e'}>{error}</p> : hint ? <p className="hint">{hint}</p> : null}</div>
  )
}

export function Empty({ title, children, art }: { title: string; children?: ReactNode; art?: ReactNode }) {
  return <div className="empty">{art}<h2 className="h3">{title}</h2>{children}</div>
}
export function Fact({ icon, children }: { icon: IconName; children: ReactNode }) {
  return <li className="fact"><Icon name={icon} /><span>{children}</span></li>
}

/** Кратък звук на звънец и бръмчене на вратата. Само след натискане от човека. */
let ac: AudioContext | null = null
export function buzz(kind: 'ring' | 'open') {
  try {
    if (localStorage.getItem('vhodb-zvuk') === 'off') return
  } catch { /* без памет */ }
  try {
    ac ??= new AudioContext()
    void ac.resume()
    const t = ac.currentTime
    const g = ac.createGain(); g.connect(ac.destination)
    const o = ac.createOscillator(); o.connect(g)
    if (kind === 'ring') {
      o.type = 'triangle'; o.frequency.setValueAtTime(760, t); o.frequency.setValueAtTime(610, t + 0.22)
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62)
      o.start(t); o.stop(t + 0.64)
    } else {
      o.type = 'sawtooth'; o.frequency.setValueAtTime(96, t)
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.03); g.gain.setValueAtTime(0.05, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6)
      o.start(t); o.stop(t + 0.62)
    }
  } catch { /* звукът е украса */ }
}
