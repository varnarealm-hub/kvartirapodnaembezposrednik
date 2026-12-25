import { useMemo } from 'react'
import { CITIES, type City } from '../data/cities'
import type { Listing } from '../api/types'
import { useWidth } from './Facade'

type P = [lat: number, lng: number]
type Shape = { kind: 'sea' | 'hill' | 'river'; pts: P[]; label?: [P, string] }
/** Груби очертания, колкото да си познаеш града. Не е карта за ходене. */
const SHAPES: Record<string, Shape[]> = {
  Варна: [
    { kind: 'sea', label: [[43.199, 27.965], 'Черно море'], pts: [[43.3, 28.055], [43.262, 28.036], [43.243, 28.021], [43.231, 28.013], [43.2185, 27.999], [43.2125, 27.974], [43.2105, 27.953], [43.2045, 27.9385], [43.1975, 27.9275], [43.192, 27.921], [43.1905, 27.912], [43.186, 27.9105], [43.178, 27.918], [43.1725, 27.934], [43.17, 27.95], [43.155, 27.95], [43.12, 27.93], [43.12, 28.2], [43.3, 28.2]] },
    { kind: 'sea', label: [[43.1935, 27.858], 'езеро'], pts: [[43.1905, 27.912], [43.1955, 27.902], [43.198, 27.885], [43.2005, 27.86], [43.202, 27.8], [43.186, 27.8], [43.1855, 27.86], [43.1865, 27.885], [43.189, 27.905], [43.188, 27.911]] },
  ],
  Бургас: [
    { kind: 'sea', label: [[42.482, 27.507], 'Черно море'], pts: [[42.6, 27.56], [42.566, 27.538], [42.556, 27.516], [42.54, 27.501], [42.525, 27.4915], [42.508, 27.4895], [42.494, 27.485], [42.4855, 27.476], [42.479, 27.461], [42.466, 27.4545], [42.457, 27.464], [42.4505, 27.482], [42.451, 27.503], [42.436, 27.512], [42.4, 27.53], [42.4, 27.7], [42.6, 27.7]] },
    { kind: 'sea', label: [[42.497, 27.409], 'Вая'], pts: [[42.512, 27.39], [42.513, 27.42], [42.504, 27.438], [42.493, 27.44], [42.484, 27.425], [42.482, 27.4], [42.488, 27.377], [42.501, 27.372]] },
    { kind: 'sea', pts: [[42.6, 27.455], [42.6, 27.485], [42.565, 27.4865], [42.541, 27.483], [42.535, 27.476], [42.555, 27.462]] },
  ],
  Пловдив: [
    { kind: 'river', label: [[42.1545, 24.707], 'Марица'], pts: [[42.151, 24.66], [42.1515, 24.7], [42.1545, 24.728], [42.1548, 24.75], [42.1535, 24.769], [42.151, 24.79], [42.148, 24.84]] },
    { kind: 'hill', pts: [[42.1475, 24.733], [42.1475, 24.7405], [42.1425, 24.741], [42.142, 24.7335]] },
    { kind: 'hill', pts: [[42.139, 24.7255], [42.139, 24.7325], [42.1345, 24.732], [42.1345, 24.7255]] },
  ],
  София: [{ kind: 'hill', label: [[42.6265, 23.285], 'Витоша'], pts: [[42.6, 23.16], [42.634, 23.205], [42.6405, 23.24], [42.636, 23.27], [42.6345, 23.3], [42.6285, 23.32], [42.62, 23.35], [42.6, 23.38]] }],
}
export const hasMap = (city?: string) => !!city && city in SHAPES

export function CityMap({ city, listings, selected, onToggle }: { city: City; listings: Listing[]; selected: string[]; onToggle: (d: string) => void }) {
  const [ref, { w }] = useWidth<HTMLDivElement>()
  const count = useMemo(() => { const m = new Map<string, number>(); for (const l of listings) if (l.city === city.name) m.set(l.district, (m.get(l.district) ?? 0) + 1); return m }, [listings, city])

  const plan = useMemo(() => {
    const ds = city.districts.filter((d) => d.at)
    if (!w || !ds.length) return null
    const lats = ds.map((d) => d.at![0]); const lngs = ds.map((d) => d.at![1])
    const [la0, la1, ln0, ln1] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
    const kx = Math.cos((city.at[0] * Math.PI) / 180)
    const small = w < 620
    const padX = small ? 46 : 92; const padY = 40
    const H = Math.round(small ? Math.max(540, ds.length * 27) : Math.min(660, Math.max(440, (w - 2 * padX) * ((la1 - la0) / ((ln1 - ln0) * kx)) + 2 * padY)))
    const X = (ln: number) => padX + ((ln - ln0) / (ln1 - ln0)) * (w - 2 * padX)
    const Y = (la: number) => padY + ((la1 - la) / (la1 - la0)) * (H - 2 * padY)
    const f = small ? 13 : 15
    const nodes = ds.map((d) => ({ d, x: X(d.at![1]), y: Y(d.at![0]), w: d.name.length * f * 0.53 + 20 + (count.has(d.name) ? 20 : 0), h: small ? 28 : 32, ox: X(d.at![1]), oy: Y(d.at![0]) }))
    // табелките се разбутват, докато спрат да се застъпват
    for (let it = 0; it < 700; it++) {
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i]!; const b = nodes[j]!
        const ovx = (a.w + b.w) / 2 + 5 - Math.abs(a.x - b.x); const ovy = (a.h + b.h) / 2 + 5 - Math.abs(a.y - b.y)
        if (ovx > 0 && ovy > 0) { if (ovy < ovx * 0.9) { const s = (a.y < b.y ? -1 : 1) * ovy * 0.26; a.y += s; b.y -= s } else { const s = (a.x < b.x ? -1 : 1) * ovx * 0.26; a.x += s; b.x -= s } }
      }
      for (const n of nodes) { const pull = it < 420 ? 0.012 : 0; n.x += (n.ox - n.x) * pull; n.y += (n.oy - n.y) * pull; n.x = Math.min(w - n.w / 2 - 6, Math.max(n.w / 2 + 6, n.x)); n.y = Math.min(H - n.h / 2 - 6, Math.max(n.h / 2 + 6, n.y)) }
    }
    // заоблени брегове: кривата минава през средите между точките
    const path = (pts: P[], open?: boolean) => {
      const q = pts.map(([la, ln]) => [X(ln), Y(la)] as const)
      const mid = (a: readonly [number, number], b: readonly [number, number]) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`
      const at = (i: number) => q[(i + q.length) % q.length]!
      if (open) return `M${at(0)[0]} ${at(0)[1]}` + q.slice(1, -1).map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, at(i + 2))}`).join('') + `L${at(-1)[0]} ${at(-1)[1]}`
      return `M${mid(at(-1), at(0))}` + q.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, at(i + 1))}`).join('') + 'Z'
    }
    return { nodes, H, X, Y, path, f }
  }, [w, city, count])

  return (
    <div className="citymap" ref={ref} style={{ height: plan?.H ?? 480 }} role="group" aria-label={`Схема на кварталите: ${city.name}`}>
      {plan && (
        <>
          <svg width={w} height={plan.H} aria-hidden="true">
            {(SHAPES[city.name] ?? []).map((s, i) => (
              <g key={i}>
                <path d={plan.path(s.pts, s.kind === 'river')} className={'m-' + s.kind} />
                {s.label && <text x={plan.X(s.label[0][1])} y={plan.Y(s.label[0][0])} className="m-label">{s.label[1]}</text>}
              </g>
            ))}
          </svg>
          {plan.nodes.map(({ d, x, y, w: nw, h }) => {
            const c = count.get(d.name) ?? 0
            return (
              <button key={d.name} type="button" className={'plate' + (c ? ' lit' : '')} aria-pressed={selected.includes(d.name)} onClick={() => onToggle(d.name)} style={{ left: x, top: y, width: nw, height: h, fontSize: plan.f }}>
                {d.name}{c > 0 && <i className="num">{c}</i>}
              </button>
            )
          })}
        </>
      )}
    </div>
  )
}
export const mapCities = CITIES.filter((c) => c.name in SHAPES)
