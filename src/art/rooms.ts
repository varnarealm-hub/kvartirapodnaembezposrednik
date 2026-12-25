import { circ, line, n, path, pick, rect, rng, type Rng } from './util'

/** Рисувани стаи за примерните обяви. Платно 400 x 300. Не са снимки и не се представят за такива. */
export type RoomKind = 'living' | 'bedroom' | 'kitchen' | 'bath' | 'terrace' | 'studio'
export type ViewKind = 'sea' | 'blocks' | 'mountain' | 'roofs' | 'park' | 'hills'
export type RoomStyle = 'old' | 'fresh' | 'student'

const INK = '#2B0E22'
const SH = 'rgba(43,14,34,.14)'
const SH2 = 'rgba(43,14,34,.26)'
const HI = 'rgba(255,255,255,.35)'

type Pal = { wall: string; wall2: string; floor: string; floor2: string; a: string; b: string; c: string }
const PALS: Pal[] = [
  { wall: '#FBD3D3', wall2: '#F6B9BE', floor: '#C98B5E', floor2: '#B97A4F', a: '#F0431E', b: '#8FCBEA', c: '#FFE27A' },
  { wall: '#D9EEF8', wall2: '#BFE0F1', floor: '#D9B48C', floor2: '#CBA379', a: '#FFB07A', b: '#2F5D8C', c: '#FBA9B8' },
  { wall: '#FFEDB5', wall2: '#FFE08A', floor: '#A9694A', floor2: '#985B3E', a: '#8E2A5B', b: '#C9DB86', c: '#F27A5E' },
  { wall: '#E6DAF6', wall2: '#D2BFEF', floor: '#C79C73', floor2: '#B88C63', a: '#FFD62E', b: '#8E2A5B', c: '#8FCBEA' },
  { wall: '#F4F1EC', wall2: '#E3DED6', floor: '#BE8F68', floor2: '#AE7F59', a: '#F27A5E', b: '#4E8F4C', c: '#FFD62E' },
  { wall: '#E7EDC4', wall2: '#D3DE9C', floor: '#9E6B4C', floor2: '#8D5C3F', a: '#F0431E', b: '#CDB7EE', c: '#FFE27A' },
  { wall: '#FFD9BD', wall2: '#FFC398', floor: '#8A5A44', floor2: '#7A4D39', a: '#2F5D8C', b: '#FBA9B8', c: '#FFE27A' },
]

let uid = 0

function outside(kind: ViewKind, x: number, y: number, w: number, h: number, r: Rng) {
  const id = `v${++uid}`
  let s = `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})">`
  s += rect(x, y, w, h, '#BDE3F7')
  const bx = x + w * 0.2
  s += `<g fill="#fff"><ellipse cx="${n(bx)}" cy="${n(y + h * 0.2)}" rx="${n(w * 0.13)}" ry="${n(h * 0.045)}"/><ellipse cx="${n(bx + w * 0.07)}" cy="${n(y + h * 0.17)}" rx="${n(w * 0.08)}" ry="${n(h * 0.055)}"/></g>`
  if (kind === 'sea') {
    s += circ(x + w * 0.74, y + h * 0.3, h * 0.1, '#FFD62E') + rect(x, y + h * 0.56, w, h * 0.5, '#3C8FC2') + rect(x, y + h * 0.56, w, h * 0.08, '#6FB6DC')
    s += path(`M${x + w * 0.66} ${y + h * 0.64}h${w * 0.18}l${-w * 0.05} ${h * 0.06}h${-w * 0.1}z`, INK) + path(`M${x + w * 0.74} ${y + h * 0.62}v${-h * 0.16}l${w * 0.08} ${h * 0.16}z`, '#fff')
    s += line(`M${x + w * 0.1} ${y + h * 0.75}h${w * 0.2}M${x + w * 0.4} ${y + h * 0.84}h${w * 0.24}`, '#9CD2EC', 2)
    s += path(`M${x} ${y + h}v${-h * 0.12}q${w * 0.3} ${-h * 0.1} ${w * 0.55} ${h * 0.02}t${w * 0.5} 0v${h * 0.12}z`, '#4E8F4C')
  } else if (kind === 'mountain') {
    s += path(`M${x - 4} ${y + h * 0.72}l${w * 0.2} ${-h * 0.2} ${w * 0.16} ${-h * 0.1} ${w * 0.14} ${-h * 0.12} ${w * 0.17} ${h * 0.1} ${w * 0.18} ${h * 0.08} ${w * 0.24} ${h * 0.22}v${h * 0.4}h${-w * 1.1}z`, '#7D86B8')
    s += path(`M${x + w * 0.36} ${y + h * 0.42}l${w * 0.12} ${-h * 0.12} ${w * 0.17} ${h * 0.1}-${w * 0.09} ${h * 0.05}-${w * 0.06}-${h * 0.03}-${w * 0.07} ${h * 0.05}z`, '#fff')
    s += blocksRow(x, y + h * 0.72, w, h * 0.3, r)
  } else if (kind === 'hills') {
    s += path(`M${x - 4} ${y + h * 0.75}q${w * 0.18} ${-h * 0.34} ${w * 0.36} ${-h * 0.02}q${w * 0.16} ${-h * 0.42} ${w * 0.4} 0q${w * 0.14} ${-h * 0.2} ${w * 0.36} ${h * 0.06}v${h * 0.4}h${-w * 1.2}z`, '#6BA35E')
    s += rect(x + w * 0.56, y + h * 0.3, w * 0.02, h * 0.18, '#fff')
    s += roofs(x, y + h * 0.72, w, h * 0.3, r)
  } else if (kind === 'roofs') s += roofs(x, y + h * 0.5, w, h * 0.5, r)
  else if (kind === 'park') {
    s += rect(x, y + h * 0.8, w, h * 0.2, '#8FBF6B')
    for (let i = 0; i < 5; i++) s += circ(x + w * (0.08 + i * 0.22), y + h * (0.66 + (i % 2) * 0.06), h * 0.19, i % 2 ? '#4E8F4C' : '#63A45C') + rect(x + w * (0.08 + i * 0.22) - 2, y + h * 0.78, 4, h * 0.12, '#7A4D39')
  } else s += blocksRow(x, y + h * 0.42, w, h * 0.6, r) + `<g>${circ(x + w * 0.1, y + h * 0.96, h * 0.12, '#4E8F4C')}${circ(x + w * 0.9, y + h * 0.98, h * 0.14, '#63A45C')}</g>`
  return s + '</g>'
}

function blocksRow(x: number, y: number, w: number, h: number, r: Rng) {
  let s = ''
  const cs = ['#FBA9B8', '#FFE27A', '#DAD6D0', '#CDB7EE', '#FFB07A', '#8FCBEA']
  let bx = x - 4
  while (bx < x + w) {
    const bw = w * (0.2 + r() * 0.14)
    const top = y + h * r() * 0.35
    s += rect(bx, top, bw, h * 1.4, pick(r, cs))
    const cols = Math.max(3, Math.round(bw / 11))
    for (let i = 0; i < cols; i++) for (let j = 0; j < 7; j++) {
      const wx = bx + 4 + (i * (bw - 6)) / cols
      const wy = top + 6 + j * 11
      if (wy < y + h) s += rect(wx, wy, 5.5, 6, r() < 0.2 ? '#FFD62E' : 'rgba(43,14,34,.42)')
    }
    bx += bw + 2
  }
  return s
}

function roofs(x: number, y: number, w: number, h: number, r: Rng) {
  let s = ''
  for (let row = 0; row < 3; row++) {
    let bx = x - w * 0.1 + row * 9
    const yy = y + row * h * 0.3
    while (bx < x + w) {
      const bw = w * (0.26 + r() * 0.12)
      s += rect(bx, yy + h * 0.16, bw, h, ['#FFEDB5', '#fff', '#FBD3D3'][Math.floor(r() * 3)] as string)
      s += path(`M${n(bx - 4)} ${n(yy + h * 0.2)}l${n(bw * 0.2)} ${n(-h * 0.2)}h${n(bw * 0.66)}l${n(bw * 0.2)} ${n(h * 0.2)}z`, row % 2 ? '#D9532F' : '#C2452A')
      s += rect(bx + bw * 0.6, yy - h * 0.08, 7, h * 0.12, '#B06A4A') + rect(bx + bw * 0.24, yy + h * 0.3, 8, 10, 'rgba(43,14,34,.5)')
      bx += bw + 3
    }
  }
  return s
}

function win(x: number, y: number, w: number, h: number, view: ViewKind, r: Rng, old: boolean, curtain?: string) {
  const f = old ? '#A8623D' : '#fff'
  let s = rect(x - 7, y - 7, w + 14, h + 14, f) + rect(x - 7, y - 7, w + 14, h + 14, 'none', `stroke="${SH2}" stroke-width="1.5"`)
  s += outside(view, x, y, w, h, r)
  s += rect(x + w / 2 - 3, y, 6, h, f)
  if (old) s += rect(x, y + h * 0.3, w, 5, f)
  s += rect(x - 14, y + h + 7, w + 28, 7, '#fff') + rect(x - 14, y + h + 14, w + 28, 3, SH)
  if (curtain) {
    s += rect(x - 26, y - 20, w + 52, 4, INK, 'rx="2"')
    s += path(`M${x - 22} ${y - 17}h${w * 0.27}q-2 ${h * 0.6}-${w * 0.11} ${h + 40}h${-w * 0.2}z`, curtain) + path(`M${x + w + 22} ${y - 17}h${-w * 0.27}q2 ${h * 0.6} ${w * 0.11} ${h + 40}h${w * 0.2}z`, curtain)
    s += line(`M${x - 12} ${y - 14}q1 ${h * 0.5}-4 ${h + 34}M${x + w + 12} ${y - 14}q-1 ${h * 0.5} 4 ${h + 34}`, SH, 3)
  }
  return s
}

function radiator(x: number, y: number, k = 8) {
  let s = ''
  for (let i = 0; i < k; i++) s += rect(x + i * 11, y, 9, 40, '#fff', 'rx="4"') + rect(x + i * 11 + 6, y + 3, 2, 34, SH)
  return s + rect(x - 6, y + 6, k * 11 + 10, 3, SH) + rect(x - 6, y + 31, k * 11 + 10, 3, SH)
}

function floor(p: Pal, y: number, kind: 'parquet' | 'tiles' | 'plank') {
  let s = rect(0, y, 400, 300 - y, p.floor)
  if (kind === 'parquet') {
    let d = ''
    for (let i = -2; i < 22; i++) d += `M${i * 22} ${y}l22 22-22 22 22 22-22 22M${i * 22 + 11} ${y + 11}l11 11`
    s += line(d, p.floor2, 2)
  } else if (kind === 'plank') s += line(`M0 ${y + 18}h400M0 ${y + 40}h400M0 ${y + 66}h400M70 ${y}v18M230 ${y}v18M330 ${y + 18}v22M140 ${y + 18}v22M40 ${y + 40}v26M270 ${y + 40}v26`, p.floor2, 2)
  else {
    for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) s += rect(i * 36 - 8, y + j * 24, 36, 24, p.floor2)
  }
  return s + rect(0, y - 9, 400, 9, '#fff') + rect(0, y, 400, 3, SH)
}

/** Петното светлина от прозореца: същият жест като в логото */
const spill = (x: number, y: number, w: number) => path(`M${x} ${y}h${w}l${w * 0.5} ${300 - y}h${-w * 1.05}z`, 'rgba(255,224,90,.55)')

function plant(x: number, y: number, h = 70, pot = '#F27A5E') {
  const t = y - 26
  return (
    path(`M${x} ${t}c-6-${h * 0.3}-30-${h * 0.4}-34-${h * 0.36} 0 20 14 34 32 40-2-30 2-${h * 0.62} 6-${h * 0.86} 10 18 10 44 2 ${h * 0.7} 8-20 22-34 36-36 2 22-14 40-34 44z`, '#4E8F4C') +
    line(`M${x + 2} ${t}q2-${h * 0.4} 4-${h * 0.7}`, '#3C7440', 2) +
    path(`M${x - 17} ${t - 2}h38l-5 28h-28z`, pot) + rect(x - 20, t - 5, 44, 7, pot) + path(`M${x + 8} ${t + 2}h11l-4 24h-9z`, SH)
  )
}

function lampFloor(x: number, y: number, c: string) {
  return rect(x - 2, y - 128, 4, 126, INK) + path(`M${x - 16} ${y}h32v-4h-32z`, INK) + path(`M${x - 24} ${y - 124}l9-34h30l9 34z`, c) + path(`M${x + 4} ${y - 158}h11l9 34h-14z`, SH)
}

function pendant(x: number, len: number, c: string) {
  return line(`M${x} 0v${len}`, INK, 2) + path(`M${x - 26} ${len + 22}c0-14 11-22 26-22s26 8 26 22z`, c) + path(`M${x + 6} ${len + 1}c12 2 20 10 20 21h-14c0-9-2-16-6-21z`, SH) + rect(x - 9, len + 22, 18, 4, '#FFD62E', 'rx="2"')
}

function sofa(x: number, y: number, w: number, c: string, pil: string, pil2: string) {
  return (
    rect(x + 8, y - 62, w - 16, 44, c, 'rx="9"') + rect(x + 8, y - 62, w - 16, 10, HI, 'rx="5"') +
    rect(x, y - 44, 22, 38, c, 'rx="8"') + rect(x + w - 22, y - 44, 22, 38, c, 'rx="8"') + rect(x + w - 12, y - 42, 12, 34, SH, 'rx="6"') +
    rect(x + 18, y - 32, w - 36, 22, c, 'rx="5"') + rect(x + 18, y - 32, w - 36, 5, HI, 'rx="2.5"') + line(`M${x + w / 2} ${y - 60}v50`, SH, 2.5) + rect(x + 10, y - 12, w - 20, 5, SH2) +
    `<g transform="rotate(-9 ${x + 38} ${y - 44})">${rect(x + 24, y - 56, 28, 26, pil, 'rx="4"')}</g><g transform="rotate(8 ${x + w - 38} ${y - 44})">${rect(x + w - 54, y - 55, 28, 25, pil2, 'rx="4"')}</g>` +
    rect(x + 12, y - 7, 6, 8, INK) + rect(x + w - 18, y - 7, 6, 8, INK)
  )
}

/** Секцията. Всеки я знае. */
function sekcia(x: number, y: number, r: Rng) {
  const w = 176
  const h = 156
  const W1 = '#8A4B2F'
  const W2 = '#A8623D'
  let s = rect(x, y - h, w, h, W1) + rect(x + 4, y - h + 4, w - 8, h - 8, '#6E3A24')
  s += rect(x + 4, y - 46, 40, 42, W2) + rect(x + 47, y - 46, 40, 42, W2) + rect(x + 90, y - 46, 40, 42, W2) + rect(x + 133, y - 46, 39, 42, W2)
  s += circ(x + 40, y - 26, 1.8, '#FFD62E') + circ(x + 51, y - 26, 1.8, '#FFD62E') + circ(x + 126, y - 26, 1.8, '#FFD62E') + circ(x + 137, y - 26, 1.8, '#FFD62E')
  s += rect(x + 4, y - h + 4, 40, 102, W2) + circ(x + 39, y - 96, 1.8, '#FFD62E')
  // витрина с кристал
  s += rect(x + 133, y - h + 4, 39, 102, '#C7E2EE') + line(`M${x + 133} ${y - h + 38}h39M${x + 133} ${y - h + 70}h39`, W1, 3)
  for (let i = 0; i < 9; i++) s += path(`M${x + 138 + (i % 3) * 11} ${y - h + 36 + Math.floor(i / 3) * 32}v-11h7v11z`, '#fff', 'opacity=".9"')
  // книги и телевизор
  let bx = x + 50
  const cs = ['#F0431E', '#2F5D8C', '#FFE27A', '#4E8F4C', '#8E2A5B', '#F4F1EC', '#FFB07A']
  while (bx < x + 126) { const bw = 5 + r() * 4; const bh = 20 + r() * 8; s += rect(bx, y - h + 36 - bh, bw, bh, pick(r, cs)); bx += bw + 0.6 }
  s += rect(x + 46, y - h + 36, 85, 3, W1)
  s += rect(x + 54, y - 106, 68, 48, INK, 'rx="3"') + rect(x + 58, y - 102, 52, 40, '#4A6C86', 'rx="5"') + path(`M${x + 66} ${y - 102}h18l-22 40h-4v-26z`, HI) + circ(x + 116, y - 96, 2, '#F0431E') + circ(x + 116, y - 88, 2, '#fff')
  s += path(`M${x + 60} ${y - 106}h56l-10 9q-9 5-18 0t-18 0z`, '#fff')
  return s + rect(x, y - 4, w, 4, SH2)
}

function rug(x: number, y: number, w: number, a: string, b: string) {
  return path(`M${x + 16} ${y}h${w - 32}l22 38h${-w - 12}z`, a) + path(`M${x + 27} ${y + 6}h${w - 54}l14 26h${-w + 26}z`, b) + path(`M${x + 38} ${y + 12}h${w - 76}l7 14h${-w + 62}z`, a) + line(`M${x - 8} ${y + 40}h${w + 14}`, '#fff', 3, 'stroke-dasharray="2 4"')
}

function picture(x: number, y: number, w: number, h: number, c1: string, c2: string, k: number) {
  let s = rect(x, y, w, h, INK) + rect(x + 3, y + 3, w - 6, h - 6, '#fff') + rect(x + 7, y + 7, w - 14, h - 14, c1)
  if (k === 0) s += circ(x + w * 0.6, y + h * 0.45, Math.min(w, h) * 0.17, c2)
  if (k === 1) s += path(`M${x + 7} ${y + h - 7}l${w * 0.3} ${-h * 0.4} ${w * 0.18} ${h * 0.2} ${w * 0.16} ${-h * 0.14} ${w * 0.2} ${h * 0.34}z`, c2)
  if (k === 2) s += path(`M${x + w * 0.5 - 7} ${y + h - 9}h14l-3-12h-8zM${x + w * 0.5} ${y + h - 20}c-12-4-9-18-6-20 4 3 6 8 6 12 2-6 5-10 9-10 1 8-2 16-9 18z`, c2)
  return s
}

function ac(x: number, y: number) {
  return rect(x, y, 92, 27, '#fff', 'rx="5"') + rect(x + 6, y + 19, 80, 3, SH2) + rect(x, y + 25, 92, 3, SH, 'rx="1"') + rect(x + 72, y + 8, 12, 3, '#8FCBEA')
}

function bed(x: number, y: number, w: number, c: string, c2: string, head: string) {
  return (
    rect(x, y - 92, w, 88, head, 'rx="6"') + rect(x + 6, y - 86, w - 12, 34, HI, 'rx="4"') +
    rect(x + 6, y - 42, w - 12, 38, '#fff', 'rx="5"') +
    rect(x + 14, y - 62, w / 2 - 20, 24, '#fff', 'rx="8"') + rect(x + w / 2 + 6, y - 62, w / 2 - 20, 24, '#fff', 'rx="8"') + rect(x + 14, y - 45, w / 2 - 20, 7, SH, 'rx="3"') + rect(x + w / 2 + 6, y - 45, w / 2 - 20, 7, SH, 'rx="3"') +
    path(`M${x + 2} ${y - 34}q${w / 2}-9 ${w - 4} 0v30h${-w + 4}z`, c) + path(`M${x + 2} ${y - 34}q${w / 2}-9 ${w - 4} 0v9q${-w / 2}-9 ${-w + 4} 0z`, c2) + path(`M${x + w * 0.66} ${y - 28}q14 12 8 24h${w * 0.24}v-24z`, SH) +
    rect(x + 6, y - 4, 7, 9, INK) + rect(x + w - 13, y - 4, 7, 9, INK)
  )
}

function living(p: Pal, st: RoomStyle, view: ViewKind, r: Rng) {
  let s = rect(0, 0, 400, 218, p.wall)
  if (st === 'old') for (let i = 0; i < 14; i++) s += rect(i * 30 + 6, 0, 3, 210, p.wall2)
  s += floor(p, 218, st === 'old' ? 'parquet' : 'plank')
  if (st === 'old') {
    s += spill(262, 218, 96) + sekcia(20, 216, r) + win(262, 52, 96, 104, view, r, true, p.c) + radiator(266, 172, 8)
    s += rug(116, 248, 190, '#8E2A5B', '#FFB07A') + pendant(200, 24, p.a)
    s += path('M206 244h70l-5-7h-60z', '#A8623D') + rect(212, 244, 5, 26, '#8A4B2F') + rect(265, 244, 5, 26, '#8A4B2F') + path('M226 238l3-13h14l3 13z', '#fff') + circ(236, 219, 7, '#F0431E') + circ(228, 222, 5, '#FFD62E') + circ(243, 222, 5, '#FBA9B8')
  } else {
    s += spill(40, 218, 116) + win(40, 46, 116, 112, view, r, false, st === 'fresh' ? '#fff' : undefined)
    s += picture(214, 50, 44, 56, p.c, p.a, 0) + picture(268, 62, 56, 44, p.b, '#fff', 1)
    s += rug(150, 256, 220, p.b, p.wall) + sofa(192, 262, 178, p.a, p.c, '#fff')
    s += lampFloor(178, 258, p.c) + plant(34, 266, 76, p.c)
    if (st === 'fresh') s += ac(230, 16)
  }
  return s
}

function bedroom(p: Pal, st: RoomStyle, view: ViewKind, r: Rng) {
  let s = rect(0, 0, 400, 214, p.wall) + rect(0, 130, 400, 84, p.wall2)
  s += line('M0 130h400', '#fff', 3) + floor(p, 214, st === 'old' ? 'parquet' : 'plank')
  s += spill(262, 214, 92) + win(262, 44, 92, 100, view, r, st === 'old', p.b)
  s += bed(34, 262, 176, p.a, p.c, st === 'old' ? '#8A4B2F' : p.b)
  s += rect(218, 222, 38, 38, st === 'old' ? '#8A4B2F' : '#fff') + rect(218, 240, 38, 2, SH2) + circ(237, 231, 1.8, INK) + circ(237, 250, 1.8, INK)
  s += rect(235, 206, 4, 16, INK) + path('M223 208l6-22h16l6 22z', p.c)
  s += picture(92, 48, 60, 46, p.c, p.a, 2)
  if (st !== 'old') s += plant(372, 270, 70, p.a)
  else s += radiator(270, 162, 7)
  return s
}

function kitchen(p: Pal, st: RoomStyle, view: ViewKind, r: Rng) {
  const cab = st === 'old' ? '#FFE9C7' : p.b
  const cab2 = st === 'old' ? '#F2D6A8' : p.b
  let s = rect(0, 0, 400, 222, p.wall) + floor({ ...p, floor: '#F4F1EC', floor2: p.wall2 }, 222, 'tiles')
  // плочки над плота
  for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) s += rect(18 + i * 18, 112 + j * 15, 16.5, 13.5, (i * 7 + j * 3) % 5 === 0 ? p.c : '#fff')
  // горни шкафове
  s += rect(18, 34, 62, 66, cab) + rect(83, 34, 62, 66, cab) + circ(74, 90, 2, INK) + circ(89, 90, 2, INK) + rect(18, 96, 127, 4, SH)
  s += win(178, 40, 78, 62, view, r, st === 'old')
  // плот и долни шкафове
  s += rect(12, 158, 262, 9, INK) + rect(18, 167, 250, 64, cab2) + line('M80 167v64M142 167v64M206 167v64', SH2, 2)
  s += circ(72, 184, 2, INK) + circ(88, 184, 2, INK) + circ(198, 184, 2, INK)
  // мивка, чайник, джезве
  s += path('M196 158v-16q0-9 9-9h7v6h-6q-4 0-4 5v14z', '#B9BBC4') + rect(186, 158, 44, 4, '#B9BBC4')
  s += path('M32 158v-20q0-8 8-8h12q8 0 8 8v20z', p.a) + line('M60 138q10 0 8 12', p.a, 4) + rect(40, 125, 12, 5, INK)
  if (st === 'old') {
    // печка „Мечта“
    s += rect(96, 134, 56, 24, '#fff', 'rx="3"') + rect(100, 139, 34, 14, INK, 'rx="2"') + circ(143, 142, 2.6, INK) + circ(143, 150, 2.6, INK) + rect(104, 130, 17, 4, INK, 'rx="2"') + rect(127, 130, 17, 4, INK, 'rx="2"')
    s += path('M106 130v-9h13v9z', '#C98B5E') + line('M119 124l12-6', '#C98B5E', 3)
  } else {
    s += rect(92, 152, 60, 6, '#4A4350', 'rx="2"') + rect(94, 176, 56, 46, INK, 'rx="3"') + rect(100, 188, 44, 28, '#5B4A57', 'rx="2"') + rect(98, 180, 48, 3, '#fff')
    s += path('M104 152v-13h32v13z', '#C9CCD4') + rect(100, 139, 40, 3, INK)
  }
  // хладилник
  s += rect(292, 62, 78, 176, '#fff', 'rx="7"') + rect(292, 122, 78, 3, SH2) + rect(300, 88, 4, 24, '#B9BBC4') + rect(300, 134, 4, 34, '#B9BBC4') + rect(356, 66, 14, 168, SH, 'rx="6"')
  s += rect(322, 78, 13, 13, '#F0431E', 'rx="2"') + circ(346, 90, 6, '#FFD62E') + rect(326, 98, 16, 12, '#8FCBEA', 'rx="1"') + `<g transform="rotate(-6 332 146)">${rect(320, 136, 24, 30, '#FFE27A')}${line('M324 144h16M324 150h16M324 156h10', INK, 1.4)}</g>`
  s += pendant(330, 14, p.a).replace('M330 0', 'M330 0')
  // маса
  s += spill(178, 222, 70) + path('M96 262h138l14 16H82z', '#C98B5E') + rect(94, 278, 7, 22, '#A8623D') + rect(230, 278, 7, 22, '#A8623D') + path('M150 262c-8-8 0-15 8-15h16c9 0 16 7 8 15z', p.c) + circ(158, 247, 6, '#F0431E') + circ(168, 245, 6.5, '#F27A5E') + circ(177, 248, 5.5, '#F0431E')
  return s
}

function bath(p: Pal, st: RoomStyle, r: Rng) {
  const t = st === 'old' ? '#CFE6EF' : '#fff'
  let s = rect(0, 0, 400, 236, t)
  for (let i = 0; i < 17; i++) for (let j = 0; j < 10; j++) if (j > 4 || (i + j) % 7 === 0) s += rect(i * 24 + 1, j * 24 + 1, 22, 22, j === 5 ? p.a : j > 5 ? p.wall2 : p.wall)
  let d = ''
  for (let i = 1; i < 17; i++) d += `M${i * 24} 0v236`
  for (let j = 1; j < 10; j++) d += `M0 ${j * 24}h400`
  s += line(d, SH, 1) + floor({ ...p, floor: '#DAD6D0', floor2: '#C9C4BE' }, 236, 'tiles')
  // бойлер
  s += rect(294, 14, 62, 104, '#fff', 'rx="24"') + rect(338, 20, 18, 92, SH, 'rx="9"') + circ(325, 100, 5, '#F0431E') + line('M310 118v30M340 118v24', '#B9BBC4', 4) + rect(306, 40, 24, 5, p.b)
  // огледало и мивка
  s += circ(196, 84, 40, INK) + circ(196, 84, 36, '#BDE3F7') + path('M180 54l22-3-30 60-10-16z', 'rgba(255,255,255,.6)')
  s += rect(150, 152, 92, 12, '#fff', 'rx="5"') + path('M156 164h80l-10 24h-60z', '#fff') + path('M214 164h22l-10 24h-18z', SH) + rect(190, 188, 12, 48, '#fff') + path('M192 152v-14q0-6 7-6h8v5h-7q-2 0-2 3v12z', '#B9BBC4')
  s += rect(160, 140, 8, 12, p.a, 'rx="2"') + rect(170, 136, 5, 16, p.c, 'rx="2"') + line('M172 136l-3-12', '#fff', 3)
  // пералня
  s += rect(280, 160, 86, 88, '#fff', 'rx="5"') + rect(280, 160, 86, 18, SH) + circ(323, 212, 26, '#B9BBC4') + circ(323, 212, 20, '#4A6C86') + path('M306 206q9-7 17 0t17 0v12a18 18 0 0 1-34 0z', p.b) + circ(292, 169, 3, INK) + rect(334, 165, 24, 8, INK, 'rx="2"')
  // душ
  s += line('M40 236V40q0-12 14-12h26', '#B9BBC4', 5) + path('M66 28h34l6 12H60z', '#B9BBC4') + line('M68 48v12M78 48v18M88 48v12M98 48v16', '#8FCBEA', 3, 'stroke-linecap="round"')
  s += rect(110, 16, 5, 226, '#fff') + rect(10, 16, 100, 226, 'rgba(189,227,247,.32)') + path('M30 16h22L16 120V60z', 'rgba(255,255,255,.35)')
  // кърпа
  s += rect(246, 96, 34, 4, INK) + rect(250, 98, 26, 46, p.c) + rect(250, 132, 26, 4, '#fff') + rect(130, 254, 100, 26, p.a, 'rx="6"') + rect(138, 260, 84, 14, HI, 'rx="4"')
  void r
  return s
}

function terrace(p: Pal, view: ViewKind, r: Rng) {
  let s = outside(view, 0, 0, 400, 232, r) + rect(0, 226, 400, 74, '#E9C9A8')
  let d = ''
  for (let i = -1; i < 12; i++) d += `M${i * 40} 226l-26 74`
  s += line(d + 'M0 246h400M0 272h400', '#D8B28D', 2)
  // парапет
  let b = ''
  for (let x = 6; x < 400; x += 14) b += `M${x} 156v72`
  s += line(b, INK, 3) + rect(0, 150, 400, 8, INK, 'rx="2"') + rect(0, 224, 400, 6, INK)
  // сандъчета с мушкато
  for (const x of [22, 236]) {
    s += path(`M${x} 158h108l-6 22h-96z`, p.a)
    for (let i = 0; i < 5; i++) s += circ(x + 12 + i * 21, 150 - (i % 2) * 5, 12, i % 2 ? '#4E8F4C' : '#63A45C') + circ(x + 9 + i * 21, 141 - (i % 2) * 5, 4.5, '#F0431E') + circ(x + 18 + i * 21, 146 - (i % 2) * 5, 4, '#FBA9B8')
  }
  // столче и масичка с кафе
  s += path('M80 214h64l6 8H74z', '#fff') + line('M86 222l-8 58M138 222l8 58', '#fff', 5) + path('M100 214v-13h16v13z', p.a) + line('M116 204q8 0 6 7', p.a, 3) + line('M104 194q-3-5 1-9M112 194q-3-5 1-9', '#fff', 2)
  s += rect(188, 172, 72, 50, p.c, 'rx="8"') + rect(194, 178, 60, 38, HI, 'rx="6"') + rect(182, 222, 84, 12, p.b, 'rx="5"') + line('M192 234l-8 48M256 234l8 48', INK, 5)
  s += plant(338, 288, 96, '#F27A5E')
  s += rect(0, 0, 400, 14, p.wall) + rect(0, 14, 400, 5, SH) + rect(0, 0, 18, 300, p.wall2) + rect(18, 0, 4, 300, SH)
  return s
}

function studio(p: Pal, st: RoomStyle, view: ViewKind, r: Rng) {
  let s = rect(0, 0, 400, 214, p.wall) + rect(244, 0, 156, 214, p.wall2) + floor(p, 214, 'plank')
  s += spill(118, 214, 86) + win(118, 42, 86, 98, view, r, st === 'old')
  // легло
  s += bed(8, 264, 120, p.b, p.c, p.a)
  // бюро
  s += rect(150, 176, 92, 7, '#A8623D') + rect(154, 183, 5, 62, '#8A4B2F') + rect(232, 183, 5, 62, '#8A4B2F')
  s += rect(172, 146, 46, 28, INK, 'rx="3"') + rect(175, 149, 40, 22, '#8FCBEA') + rect(166, 173, 58, 4, '#C9CCD4', 'rx="2"') + rect(226, 160, 10, 16, p.a, 'rx="2"')
  s += path('M176 214h38l4 8h-46z', p.a) + rect(192, 222, 6, 26, INK) + line('M180 254l15-8 15 8', INK, 4) + rect(178, 190, 34, 24, p.a, 'rx="6"')
  // кухненски бокс
  s += rect(262, 40, 126, 44, '#fff') + line('M304 40v44M346 40v44', SH2, 2) + rect(256, 146, 140, 8, INK) + rect(262, 154, 128, 74, '#fff') + line('M304 154v74M346 154v74', SH2, 2)
  for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) s += rect(262 + i * 18.4, 90 + j * 18, 17, 16.5, (i + j) % 3 === 0 ? p.c : p.wall)
  s += rect(268, 140, 32, 6, '#4A4350') + path('M274 140v-10h20v10z', p.a) + path('M352 146v-13q0-7 7-7h8v5h-7q-3 0-3 4v11z', '#B9BBC4')
  s += picture(30, 60, 60, 74, p.c, p.a, 0) + pendant(320, 0, p.a) + rug(180, 262, 150, p.a, p.c)
  return s
}

export function room(kind: RoomKind, seed: number, style: RoomStyle, view: ViewKind): string {
  const r = rng(seed * 97 + kind.length * 13)
  const p = PALS[seed % PALS.length] as Pal
  switch (kind) {
    case 'living': return living(p, style, view, r)
    case 'bedroom': return bedroom(p, style, view, r)
    case 'kitchen': return kitchen(p, style, view, r)
    case 'bath': return bath(p, style, r)
    case 'terrace': return terrace(p, view, r)
    case 'studio': return studio(p, style, view, r)
  }
}

export const roomSvg = (kind: RoomKind, seed: number, style: RoomStyle, view: ViewKind) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${room(kind, seed, style, view)}</svg>`
