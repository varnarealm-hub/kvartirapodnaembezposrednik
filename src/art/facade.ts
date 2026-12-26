import { lookout } from './ground'
import { circ, line, path, pick, rect, rng, type Rng } from './util'

/**
 * Фасадата на блока. Всеки собственик е закърпил своето парче стена в свой цвят,
 * а светнал прозорец значи свободна квартира.
 */
export const CELL_W = 132
export const CELL_H = 124
const INK = 'var(--ink-art)'
const SH = 'var(--art-shade)'
const WHITE = 'var(--art-white)'

export type Slot = { i: number; col: number; row: number; x: number; y: number }
export type FacadeOptions = {
  cols: number
  floors: number
  seed?: number
  /** индекс на клетка -> id на обява (свети) */
  lit?: Record<number, string>
  /** клетки, които светят просто така, без обява */
  glow?: number[]
  /** на кой прозорец стои бабата и накъде гледа. Трябва да е прозорец, не тераса: първата колона винаги е */
  baba?: { i: number; look: [number, number] }
}

const wallColors = ['roza', 'nebe', 'limon', 'kaisia', 'lila', 'shamfastak', 'tuhla', 'beton', 'beton'] as const

function glassPane(x: number, y: number, w: number, h: number) {
  return (
    rect(x, y, w, h, 'var(--art-glass)') +
    path(`M${x + w * 0.55} ${y}h${w * 0.3}l${-w * 0.7} ${h}h${-w * 0.15}v${-h * 0.2}z`, 'var(--art-glint)')
  )
}

function insideLit(r: Rng, x: number, y: number, w: number, h: number) {
  const kind = Math.floor(r() * 6)
  const D = 'var(--art-lit-dark)'
  const b = y + h
  let s = rect(x, y, w, h, 'var(--lamp)')
  if (kind === 0) s += line(`M${x + w * 0.7} ${y}v${h * 0.3}`, D, 1.6) + path(`M${x + w * 0.7 - 9} ${y + h * 0.3 + 9}a9 9 0 0 1 18 0z`, D)
  if (kind === 1)
    // котка на перваза
    s +=
      path(
        `M${x + 14} ${b}c-2-13 1-21 7-22l1-6 4 4h4l4-4 1 7c4 3 3 9-1 11 3 3 4 7 3 10z`,
        INK,
      ) + line(`M${x + 34} ${b - 1}c8 1 9-6 6-11`, INK, 3, 'stroke-linecap="round"')
  if (kind === 2) s += rect(x + 5, b - 9, 12, 9, 'var(--p-tuhla)') + path(`M${x + 11} ${b - 9}c-9-4-9-15-7-19 5 3 7 8 7 12 1-7 5-12 9-13 1 9-2 17-9 20z`, 'var(--art-leaf)')
  if (kind === 3) s += circ(x + w * 0.64, b - 21, 6.5, INK) + path(`M${x + w * 0.64 - 13} ${b}c0-10 5-14 13-14s13 4 13 14z`, INK)
  if (kind === 4) s += rect(x + 4, y + 8, w * 0.42, 3, D) + rect(x + 7, y + 1, 4, 7, D) + rect(x + 12, y - 1, 3, 9, D) + rect(x + 17, y + 2, 5, 6, D)
  return s
}

function curtains(r: Rng, x: number, y: number, w: number, h: number) {
  const k = Math.floor(r() * 5)
  const c = 'var(--art-curtain)'
  if (k === 0) return path(`M${x} ${y}h${w * 0.34}c-1 ${h * 0.4}-6 ${h * 0.7}-${w * 0.24} ${h}h${-w * 0.1}z`, c) + path(`M${x + w} ${y}h${-w * 0.34}c1 ${h * 0.4} 6 ${h * 0.7} ${w * 0.24} ${h}h${w * 0.1}z`, c)
  if (k === 1) return rect(x, y, w, h * 0.42, c) + line(`M${x} ${y + h * 0.14}h${w}M${x} ${y + h * 0.28}h${w}`, SH, 1)
  if (k === 2) {
    let d = `M${x} ${y}h${w}v${h * 0.3}`
    const k2 = 6
    for (let i = 0; i < k2; i++) d += `q${-w / k2 / 2} ${h * 0.14} ${-w / k2} 0`
    return path(d + 'z', c)
  }
  return ''
}

function windowUnit(r: Rng, x: number, y: number, on: boolean) {
  const w = 72
  const h = 66
  const gx = x + 5
  const gy = y + 5
  const gw = w - 10
  const gh = h - 10
  const old = r() < 0.25
  const frame = old ? 'var(--art-wood)' : WHITE
  let s = rect(x - 2, y - 2, w + 4, h + 4, SH) + rect(x, y, w, h, frame, 'rx="1.5"')
  s += `<g class="off">${glassPane(gx, gy, gw, gh)}</g>`
  s += `<g class="on">${insideLit(r, gx, gy, gw, gh)}</g>`
  s += curtains(r, gx, gy, gw, gh)
  s += rect(x + w * (old ? 0.48 : 0.62) - 2, y, 4, h, frame)
  if (old) s += rect(x, y + h * 0.3, w, 3.5, frame)
  s += rect(x - 7, y + h, w + 14, 6, WHITE) + rect(x - 7, y + h + 6, w + 14, 3, SH)
  void on
  return s
}

function acUnit(x: number, y: number) {
  return rect(x, y, 40, 26, WHITE, 'rx="2.5"') + circ(x + 15, y + 13, 9.5, SH) + circ(x + 15, y + 13, 3, WHITE) + rect(x + 29, y + 5, 7, 2, SH) + rect(x + 29, y + 9.5, 7, 2, SH) + rect(x + 29, y + 14, 7, 2, SH) + rect(x + 4, y + 26, 3, 5, SH) + rect(x + 33, y + 26, 3, 5, SH)
}

function dish(x: number, y: number, flip: boolean) {
  const f = flip ? -1 : 1
  return `<g transform="translate(${x} ${y}) scale(${f} 1)">${line('M0 14v-8', SH, 3)}<ellipse cx="0" cy="0" rx="13" ry="14" fill="${WHITE}" transform="rotate(-18)"/><ellipse cx="2" cy="1" rx="9.5" ry="11" fill="${SH}" transform="rotate(-18)"/>${line('M1 1l12-7', INK, 2)}${circ(13, -6, 2.6, INK)}</g>`
}

function laundry(r: Rng, x: number, y: number, w: number) {
  const cols = ['var(--p-roza)', 'var(--p-nebe)', 'var(--p-limon)', WHITE, 'var(--p-tuhla)', 'var(--p-lila)']
  let s = line(`M${x} ${y}q${w / 2} 5 ${w} 0`, INK, 1.4)
  let cx = x + 5
  while (cx < x + w - 14) {
    const c = pick(r, cols)
    const k = Math.floor(r() * 4)
    const yy = y + 2.5
    if (k === 0) { s += path(`M${cx} ${yy}h5q3 3 6 0h5l5 7-5 4-2-2v17h-12v-17l-2 2-5-4z`, c); cx += 24 }
    else if (k === 1) { s += path(`M${cx} ${yy}h13l1 25h-5l-2.5-15-2.5 15h-5z`, c); cx += 19 }
    else if (k === 2) { s += path(`M${cx} ${yy}h6v10l4 4-3 4-7-6z`, c) + path(`M${cx + 10} ${yy}h6v10l4 4-3 4-7-6z`, c); cx += 23 }
    else { s += rect(cx, yy, 21, 27, c) + rect(cx, yy + 19, 21, 2.5, SH); cx += 26 }
  }
  return s
}

function jars(r: Rng, x: number, y: number) {
  let s = rect(x - 3, y, 50, 3, 'var(--art-wood)')
  const cs = ['var(--brick)', 'var(--art-leaf)', 'var(--p-kaisia)', 'var(--brick)', 'var(--p-limon)']
  for (let i = 0; i < 4; i++) s += rect(x + i * 11.5, y - 12, 9.5, 12, pick(r, cs), 'rx="2"') + rect(x + i * 11.5 + 0.8, y - 14.5, 8, 3, WHITE, 'rx="1"')
  return s
}

function plants(r: Rng, x: number, y: number, w: number) {
  let s = ''
  for (let px = x + 4; px < x + w - 14; px += 21) {
    if (r() < 0.22) continue
    s += path(`M${px} ${y - 8}h16l-2 9h-12z`, 'var(--p-tuhla)')
    s += path(`M${px + 8} ${y - 8}c-10-1-11-10-8-13 3 0 5 2 6 5-1-6 1-10 4-11 3 3 3 7 2 11 2-4 4-5 7-4 1 6-3 12-11 12z`, 'var(--art-leaf)')
    if (r() < 0.6) s += circ(px + 3, y - 19, 3, 'var(--brick)') + circ(px + 11, y - 23, 3.2, 'var(--brick)') + circ(px + 16, y - 17, 2.6, 'var(--p-roza)')
  }
  return s
}

function balcony(r: Rng, x: number, y: number, wall: string) {
  // отвор 112 x 100, парапет отдолу
  const ox = x + 10
  const oy = y + 12
  const ow = CELL_W - 20
  const oh = 92
  const kind = pick(r, ['open', 'open', 'glazed', 'glazed', 'iron', 'open'] as const)
  let s = rect(ox, oy, ow, oh, `var(--p-${wall})`) + rect(ox, oy, ow, oh, 'var(--art-recess)')
  // врата и прозорец навътре
  const door = rect(ox + 10, oy + 14, 30, 78, WHITE) + `<g class="off">${glassPane(ox + 14, oy + 18, 22, 74)}</g><g class="on">${rect(ox + 14, oy + 18, 22, 74, 'var(--lamp)')}</g>`
  const win = rect(ox + 44, oy + 14, 56, 48, WHITE) + `<g class="off">${glassPane(ox + 48, oy + 18, 48, 40)}</g><g class="on">${insideLit(r, ox + 48, oy + 18, 48, 40)}</g>` + rect(ox + 70, oy + 14, 3.5, 48, WHITE)
  s += door + win
  s += rect(ox, oy, ow, 7, SH)
  const py = oy + 54
  const ph = oh - 54
  if (kind === 'open') {
    const what = Math.floor(r() * 4)
    if (what === 0) s += laundry(r, ox + 3, oy + 12, ow - 6)
    if (what === 1) s += jars(r, ox + ow - 52, oy + 45)
    const par = pick(r, ['bars', 'solid', 'glass'] as const)
    if (par === 'bars') {
      s += rect(ox - 3, py, ow + 6, 4.5, INK)
      let d = ''
      for (let bx = ox + 2; bx < ox + ow; bx += 8.4) d += `M${bx.toFixed(1)} ${py + 4}v${ph - 4}`
      s += line(d, INK, 2)
    } else if (par === 'solid') {
      const c = pick(r, ['nebe', 'limon', 'tuhla', 'lila', 'beton', 'roza'])
      s += rect(ox - 3, py, ow + 6, ph, `var(--p-${c})`) + line(`M${ox + ow / 3} ${py}v${ph}M${ox + (2 * ow) / 3} ${py}v${ph}`, SH, 2) + rect(ox - 3, py, ow + 6, 4, WHITE)
    } else {
      s += rect(ox - 3, py, ow + 6, ph, 'var(--art-milk)') + line(`M${ox + ow / 2} ${py}v${ph}`, WHITE, 3) + rect(ox - 3, py, ow + 6, 4, WHITE)
    }
    if (what === 2) s += plants(r, ox, py, ow)
    if (what === 3) s += dish(ox + ow - 14, py - 12, r() < 0.5)
  } else if (kind === 'glazed') {
    const panes = 4
    const pw = ow / panes
    for (let i = 0; i < panes; i++) {
      const gx = ox + i * pw
      s += rect(gx, oy, pw, 54, WHITE) + `<g class="off">${glassPane(gx + 3, oy + 4, pw - 6, 46)}</g><g class="on">${i % 3 === 1 ? insideLit(r, gx + 3, oy + 4, pw - 6, 46) : rect(gx + 3, oy + 4, pw - 6, 46, 'var(--lamp)')}</g>`
    }
    if (r() < 0.5) s += rect(ox + 3, oy + 4, ow - 6, 17, 'var(--art-curtain)')
    const c = pick(r, [wall, 'beton', 'nebe', 'kaisia', 'limon'])
    s += rect(ox - 3, py, ow + 6, ph, `var(--p-${c})`) + rect(ox - 3, py, ow + 6, 3, SH)
  } else {
    // старо остъкляване с винкел
    const pw = ow / 6
    s += rect(ox, oy, ow, 54, 'var(--art-iron)')
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
      const gx = ox + i * pw + 2
      const gy = oy + 2 + j * 26
      s += `<g class="off">${rect(gx, gy, pw - 4, 24, r() < 0.18 ? 'var(--p-limon)' : 'var(--art-glass)')}</g><g class="on">${rect(gx, gy, pw - 4, 24, 'var(--lamp)')}</g>`
    }
    s += rect(ox - 3, py, ow + 6, ph, 'var(--p-beton)') + line(`M${ox - 3} ${py + ph / 2}h${ow + 6}`, SH, 2)
    if (r() < 0.5) s += plants(r, ox, py, ow)
  }
  s += rect(ox - 6, oy + oh, ow + 12, 7, WHITE) + rect(ox - 6, oy + oh + 7, ow + 12, 4, SH)
  return s
}

/** Отворен прозорец с баба на перваза */
function openWindow(x: number, y: number, look: [number, number]) {
  return rect(x - 2, y - 2, 76, 70, SH) + rect(x, y, 72, 66, WHITE, 'rx="1.5"') + rect(x + 5, y + 5, 62, 61, 'var(--art-glass)') + `<g transform="translate(${x + 36} ${y + 66})">${lookout(look)}</g>` + rect(x - 7, y + 66, 86, 6, WHITE) + rect(x - 7, y + 72, 86, 3, SH)
}

export function facade({ cols, floors, seed = 7, lit = {}, glow = [], baba }: FacadeOptions) {
  const r = rng(seed)
  const W = cols * CELL_W
  const H = floors * CELL_H
  let s = ''
  const slots: Slot[] = []
  const isGlow = new Set(glow)
  for (let row = 0; row < floors; row++) {
    for (let c = 0; c < cols; c += 2) {
      // един апартамент = прозорец + тераса, в общ цвят
      const wall = pick(r, wallColors)
      const flip = (c / 2) % 2 === 1
      for (let k = 0; k < 2 && c + k < cols; k++) {
        const col = c + k
        const x = col * CELL_W
        const y = row * CELL_H
        const i = row * cols + col
        const isBalcony = flip ? k === 0 : k === 1
        const on = i in lit || isGlow.has(i)
        slots.push({ i, col, row, x, y })
        s += `<g class="cell${on ? ' is-on' : ''}" data-i="${i}"${i in lit ? ` data-l="${lit[i]}"` : ''}>`
        s += rect(x, y, CELL_W + 0.6, CELL_H + 0.6, `var(--p-${wall})`)
        if (baba?.i === i && !isBalcony) s += openWindow(x + 30, y + 22, baba.look)
        else if (isBalcony) s += balcony(r, x, y, wall)
        else {
          s += windowUnit(r, x + 30, y + 22, on)
          const t = r()
          if (t < 0.24) s += acUnit(x + 8, y + CELL_H - 31)
          else if (t < 0.36) s += dish(x + 17, y + 84, r() < 0.5)
        }
        // фуги между панелите
        s += line(`M${x} ${y + CELL_H}h${CELL_W}`, SH, 3)
        if (k === 1 || col === cols - 1) s += line(`M${x + CELL_W} ${y}v${CELL_H}`, SH, 3)
        s += '</g>'
      }
    }
  }
  return { svg: s, w: W, h: H, slots }
}
