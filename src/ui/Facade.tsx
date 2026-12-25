import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { CELL_H, CELL_W, facade, roof } from '../art/facade'
import { STREET_H, street } from '../art/street'
import { hash, rng } from '../art/util'
import type { Listing } from '../api/types'
import { KINDS } from '../data/dict'
import { eur } from '../lib/format'
import { listingUrl } from '../lib/slug'
import { Pic } from './bits'

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const set = () => setBox((b) => { const w = Math.round(el.clientWidth); const h = Math.round(el.clientHeight); return b.w === w && b.h === h ? b : { w, h } })
    set()
    const o = new ResizeObserver(set)
    o.observe(el)
    return () => o.disconnect()
  }, [])
  return [ref, box] as const
}

/** Фасадата: всеки светнал прозорец е истинска обява от списъка. */
export function Facade({ listings, seed = 11, minFloors = 2, invite = false }: { listings: Listing[]; seed?: number; minFloors?: number; invite?: boolean }) {
  const [ref, { w, h }] = useWidth<HTMLDivElement>()
  const nav = useNavigate()
  const [tip, setTip] = useState<{ l: Listing; x: number; y: number; below: boolean } | null>(null)
  const byId = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings])

  const art = useMemo(() => {
    if (!w) return null
    const cell = w < 520 ? w / Math.max(3, Math.round(w / 128)) : w / Math.max(4, Math.round(w / 138))
    const cols = Math.round(w / cell)
    const floors = Math.max(minFloors, Math.ceil(h / ((cell * CELL_H) / CELL_W)))
    const total = cols * floors
    // обявите се настаняват разбъркано, но всеки път по един и същ начин
    const r = rng(seed + total)
    const order = Array.from({ length: total }, (_, i) => i).sort((a, b) => hash(`${a}:${seed}`) - hash(`${b}:${seed}`))
    const lit: Record<number, string> = {}
    listings.slice(0, Math.floor(total * 0.42)).forEach((l, i) => { lit[order[i]!] = l.id })
    void r
    // няма обяви: един прозорец свети и кани първия
    if (invite) lit[order.find((i) => i >= cols && i < total - cols) ?? order[0]!] = '+'
    return { ...facade({ cols, floors, seed, lit }), cell }
  }, [w, h, listings, seed, minFloors, invite])

  const over = (t: EventTarget) => (t as Element).closest?.('[data-l]')
  const show = (g: Element | null | undefined) => {
    const l = g && byId.get(g.getAttribute('data-l') ?? '')
    if (!g || !l || !ref.current) return setTip(null)
    const a = g.getBoundingClientRect(); const b = ref.current.getBoundingClientRect()
    const x = Math.min(Math.max(a.left - b.left + a.width / 2, 112), b.width - 112)
    const below = a.top - b.top < 190
    setTip({ l, x, y: below ? a.bottom - b.top - 14 : a.top - b.top + 14, below })
  }
  return (
    <div className="facade" ref={ref} onMouseLeave={() => setTip(null)}>
      {art && (
        <svg viewBox={`0 0 ${art.w} ${art.h}`} preserveAspectRatio="xMidYMin slice" aria-hidden="true"
          onPointerMove={(e) => { if (e.pointerType === 'mouse') show(over(e.target)) }}
          onClick={(e) => { const g = over(e.target); if (g?.getAttribute('data-l') === '+') return void nav('/pusni'); const l = g && byId.get(g.getAttribute('data-l')!); if (!l) return setTip(null); if (matchMedia('(hover: hover)').matches || tip?.l.id === l.id) nav(listingUrl(l)); else show(g) }}
          dangerouslySetInnerHTML={{ __html: art.svg }} />
      )}
      {tip && (
        <button type="button" className={'tipcard' + (tip.below ? ' below' : '')} style={{ left: tip.x, top: tip.y }} onClick={() => nav(listingUrl(tip.l))} tabIndex={-1}>
          <Pic photo={tip.l.photos[0]} />
          <span><b className="x num">{eur(tip.l.price)}</b> {KINDS[tip.l.kind].one}, {tip.l.district}</span>
        </button>
      )}
    </div>
  )
}

export function Roof({ seed = 5 }: { seed?: number }) {
  const [ref, { w }] = useWidth<HTMLDivElement>()
  const html = useMemo(() => (w ? { __html: roof(w, seed) } : undefined), [w, seed])
  return <div className="roof" ref={ref} aria-hidden="true">{html && <svg viewBox={`0 -76 ${w} 84`} width={w} height={84} dangerouslySetInnerHTML={html} />}</div>
}

/** Бабите следят с поглед всеки, който минава. Така е от край време. */
export function useWatchfulEyes(ref: React.RefObject<HTMLElement | SVGSVGElement | null>, on: unknown) {
  useEffect(() => {
    if (!ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        ref.current?.querySelectorAll<SVGGElement>('.pupil').forEach((p) => {
          const b = p.getBoundingClientRect()
          const a = Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2))
          p.setAttribute('transform', `translate(${(Math.cos(a) * 1.7).toFixed(2)} ${(Math.sin(a) * 1.5).toFixed(2)})`)
        })
      })
    }
    addEventListener('pointermove', move, { passive: true })
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
  }, [ref, on])
}

export function Street({ portalX }: { portalX?: number }) {
  const [ref, { w }] = useWidth<HTMLDivElement>()
  const html = useMemo(() => (w ? { __html: street(w, portalX) } : undefined), [w, portalX])
  useWatchfulEyes(ref, w)
  return <div className="street" ref={ref} aria-hidden="true">{html && <svg viewBox={`0 0 ${w} ${STREET_H}`} width={w} height={STREET_H} dangerouslySetInnerHTML={html} />}</div>
}
