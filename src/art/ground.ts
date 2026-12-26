import { circ, line, path, rect } from './util'

const INK = 'var(--ink-art)'
const SH = 'var(--art-shade)'
const WHITE = 'var(--art-white)'
const SKIN = 'var(--art-skin)'

/** Знакът: „Б“ с козирка и светнала врата. Кутията му е 99 x 120. */
export const MARK_LETTER = 'M0 0H90V24H34V46H62A37 37 0 0 1 62 120H0Z'
export const MARK_DOOR = 'M34 70H62V120H34Z'

/** Порталът на входа е самото лого, с петно светлина на плочките. (0,0) е долният ляв ъгъл на буквата. */
export function portal(scale = 1.5) {
  const s = scale
  return (
    `<g transform="scale(${s})">` +
    path('M34 -1H62V0L104 34H40L34 0Z', 'var(--lamp)', 'class="spill"') +
    `<g transform="translate(0 -120)">` +
    path(MARK_LETTER, INK) +
    rect(34, 70, 28, 50, 'var(--lamp)') +
    circ(55.5, 97, 2.4, INK) +
    '</g></g>'
  )
}

/** Домофонното табло до вратата */
export function panelSmall(x: number, y: number) {
  let s = rect(x, y, 34, 62, WHITE, 'rx="3"') + rect(x + 4, y + 5, 26, 11, SH, 'rx="1.5"')
  for (let i = 0; i < 6; i++) s += rect(x + 5 + (i % 2) * 13, y + 21 + Math.floor(i / 2) * 12, 11, 8, i === 3 ? 'var(--lamp)' : SH, 'rx="1.5"')
  return s
}

type Granny = {
  x: number
  scarf?: string
  hair?: string
  bun?: boolean
  glasses?: boolean
  top: string
  skirt: string
  shoes: string
  prop?: 'seeds' | 'cane' | 'phone' | 'knit' | 'cat'
}

function eyes(cx: number, cy: number) {
  const e = (x: number) => circ(x, cy, 3.6, 'var(--art-eye)') + `<g class="pupil">${circ(x, cy, 1.9, INK)}</g>`
  return e(cx - 5.4) + e(cx + 5.4)
}

function granny(g: Granny) {
  const { x } = g
  let s = `<g transform="translate(${x} 0)">`
  // крака
  s += rect(-14, -34, 9, 28, 'var(--art-stocking)', 'rx="4"') + rect(5, -34, 9, 28, 'var(--art-stocking)', 'rx="4"')
  s += path('M-21 0c0-6 4-9 10-9h6v9z', g.shoes) + path('M21 0c0-6-4-9-10-9H5v9z', g.shoes)
  // пола
  s += path('M-19 -62h38l5 36q-24 6-48 0z', g.skirt) + path('M-24 -29q24 6 48 0l.6 4q-24 6-49 0z', SH)
  // жилетка
  s += path('M-15 -104h30c7 2 10 9 11 18l2 28q-28 7-56 0l2-28c1-9 4-16 11-18z', g.top)
  s += path('M5 -104h10c7 2 10 9 11 18l2 28q-9 2.3-18 3z', SH)
  s += line('M0 -100v45', SH, 2) + circ(0, -90, 1.7, WHITE) + circ(0, -79, 1.7, WHITE) + circ(0, -68, 1.7, WHITE)
  // ръце и реквизит
  if (g.prop === 'cane') {
    s += line('M30 0V-64q0-10-10-10-8 0-8 7', 'var(--art-wood)', 4, 'stroke-linecap="round"')
    s += line('M-25 -88q-6 18 8 28', g.top, 11, 'stroke-linecap="round"') + line('M25 -88q9 14 4 25', g.top, 11, 'stroke-linecap="round"')
    s += circ(-15, -59, 5.4, SKIN) + circ(29, -62, 5.4, SKIN)
  } else if (g.prop === 'seeds') {
    s += line('M-25 -88q-6 20 14 28', g.top, 11, 'stroke-linecap="round"') + line('M25 -88q8 10-9 5', g.top, 11, 'stroke-linecap="round"')
    s += path('M-18 -74l20-3-7 25z', WHITE) + circ(-12, -76, 2.2, INK) + circ(-7, -78, 2.2, INK) + circ(-2, -77.5, 2.2, INK) + circ(-8, -59, 5.4, SKIN) + circ(13, -92, 5.2, SKIN)
  } else if (g.prop === 'phone') {
    s += line('M-25 -88q-6 20 14 26', g.top, 11, 'stroke-linecap="round"') + line('M25 -88q6 20-13 26', g.top, 11, 'stroke-linecap="round"')
    s += rect(-7, -78, 14, 22, INK, 'rx="2.5"') + rect(-5, -75.5, 10, 15.5, 'var(--p-nebe)') + circ(-8, -60, 5.2, SKIN) + circ(8, -60, 5.2, SKIN)
  } else if (g.prop === 'cat') {
    s += line('M-25 -88q-6 20 12 30', g.top, 11, 'stroke-linecap="round"') + line('M25 -88q6 20-10 30', g.top, 11, 'stroke-linecap="round"')
    s += path('M-20 -50c-2-12 7-17 18-16 11-1 20 3 20 14 0 7-6 8-19 8s-18 0-19-6z', INK) + path('M8 -58l0-13 6 4h5l6-4v12c0 6-4 9-8.5 9S8 -52 8 -58z', INK) + circ(13.5, -60, 1.3, 'var(--lamp)') + circ(20, -60, 1.3, 'var(--lamp)') + line('M-19 -50c-8 2-12-5-7-11', INK, 4, 'stroke-linecap="round"') + circ(-10, -56, 5, SKIN)
  }
  // глава
  if (g.hair) {
    if (g.bun) s += circ(0, -141, 8, g.hair)
    s += path('M-18 -118c-2-20 7-27 18-27s20 7 18 27c-1 5-4 7-6 5v-6h-24v6c-2 2-5 0-6-5z', g.hair)
  }
  s += circ(0, -120, 15, SKIN)
  if (g.hair) s += path('M-16 -120c-1-13 6-19 16-19s17 6 16 19c-3-7-7-10-10-11-7 3-15 2-19 1-1 3-2 6-3 10z', g.hair)
  if (g.scarf)
    s +=
      path('M0 -141c13 0 20 9 19 22-1 10-7 17-13 20l4 13-10-8-10 8 4-13c-6-3-12-10-13-20-1-13 6-22 19-22zm0 10c-9 0-13 6-13 13s5 13 13 13 13-6 13-13-4-13-13-13z', g.scarf, 'fill-rule="evenodd"') +
      circ(-12, -133, 1.6, WHITE) + circ(0, -137, 1.6, WHITE) + circ(12, -133, 1.6, WHITE) + circ(-16, -120, 1.6, WHITE) + circ(16, -120, 1.6, WHITE)
  s += eyes(0, -121)
  if (g.glasses) s += `<g fill="none" stroke="${INK}" stroke-width="1.8"><circle cx="-5.6" cy="-121" r="5.4"/><circle cx="5.6" cy="-121" r="5.4"/></g>`
  s += circ(-8.5, -114, 2.6, 'var(--art-cheek)') + circ(8.5, -114, 2.6, 'var(--art-cheek)') + line('M-3.2 -111.5q3.2-1.6 6.4 0', INK, 1.7, 'stroke-linecap="round"')
  return s + '</g>'
}

/**
 * Баба на прозореца, подпряна на перваза. (0,0) е средата на перваза, look е накъде гледа.
 * Хората поглеждат натам, накъдето гледа едно лице, затова тя гледа към търсачката, а не към човека.
 */
export function lookout(look: [number, number]) {
  const t = 'var(--art-white)'
  const eye = (x: number) => circ(x, -37, 3.7, '#fff') + circ(x + look[0], -37 + look[1], 2, 'var(--baba-ink)')
  return (
    '<g class="baba">' +
    path('M-27 0c0-12 5-19 13-21h28c8 2 13 9 13 21z', t) +
    circ(0, -36, 15, SKIN) +
    path('M0 -57c13 0 20 9 19 22-1 10-7 17-13 20l4 13-10-8-10 8 4-13c-6-3-12-10-13-20-1-13 6-22 19-22zm0 10c-9 0-13 6-13 13s5 13 13 13 13-6 13-13-4-13-13-13z', 'var(--baba-scarf)', 'fill-rule="evenodd"') +
    [[-12, -49], [0, -53], [12, -49], [-16, -36], [16, -36]].map(([x, y]) => circ(x!, y!, 1.6, t)).join('') +
    eye(-5.2) + eye(5.2) +
    circ(-8.5, -30, 2.4, 'var(--art-cheek)') + circ(8.5, -30, 2.4, 'var(--art-cheek)') + line('M-3.4 -28q3.4 2.6 6.8 0', 'var(--baba-ink)', 1.7, 'stroke-linecap="round"') +
    line('M-22 -5h30', t, 10, 'stroke-linecap="round"') + circ(11, -5, 5, SKIN) +
    '</g>'
  )
}

/** Трите баби на пейката. (0,0) е земята в средата на пейката. */
export function grannies() {
  let s = ''
  // пейка
  s += rect(-138, -86, 276, 11, 'var(--art-wood)', 'rx="2"') + rect(-138, -70, 276, 11, 'var(--art-wood)', 'rx="2"')
  s += rect(-116, -90, 9, 60, 'var(--art-iron)') + rect(107, -90, 9, 60, 'var(--art-iron)')
  s += rect(-144, -42, 288, 11, 'var(--art-wood)', 'rx="2"') + rect(-144, -33, 288, 3, SH)
  s += path('M-126 -31h26l4 31h-34z', 'var(--p-beton)') + path('M100 -31h26l4 31h-34z', 'var(--p-beton)')
  s += granny({ x: -78, scarf: 'var(--brick)', top: 'var(--p-nebe)', skirt: INK, shoes: 'var(--p-roza)', prop: 'seeds' })
  s += granny({ x: 0, hair: 'var(--art-dyed)', glasses: true, top: 'var(--p-limon)', skirt: 'var(--p-tuhla)', shoes: INK, prop: 'cat' })
  s += granny({ x: 78, hair: 'var(--art-grey)', bun: true, top: 'var(--p-lila)', skirt: 'var(--p-shamfastak)', shoes: 'var(--brick)', prop: 'cane' })
  return s
}

export function tree(x: number, h = 210, seed = 1) {
  const w = h * 0.52
  const y = -h
  return (
    rect(x - 6, -h * 0.4, 12, h * 0.4, 'var(--art-wood)') +
    path(`M${x - w * 0.5} ${y + h * 0.42}c${-w * 0.16} ${-h * 0.18} ${w * 0.05} ${-h * 0.3} ${w * 0.2} ${-h * 0.29}c${w * 0.04} ${-h * 0.15} ${w * 0.42} ${-h * 0.18} ${w * 0.5} ${h * 0.01}c${w * 0.22} ${h * 0.0} ${w * 0.4} ${h * 0.16} ${w * 0.26} ${h * 0.3}c${w * 0.06} ${h * 0.16} ${-w * 0.14} ${h * 0.24} ${-w * 0.3} ${h * 0.21}c${-w * 0.16} ${h * 0.09} ${-w * 0.4} ${h * 0.06} ${-w * 0.46} ${-h * 0.02}c${-w * 0.2} ${h * 0.03} ${-w * 0.32} ${-h * 0.1} ${-w * 0.2} ${-h * 0.21}z`, 'var(--art-leaf)') +
    path(`M${x + w * 0.02} ${y + h * 0.66}c${w * 0.3} ${h * 0.02} ${w * 0.5} ${-h * 0.16} ${w * 0.42} ${-h * 0.36}c${w * 0.16} ${h * 0.1} ${w * 0.16} ${h * 0.2} ${w * 0.08} ${h * 0.28}c${w * 0.04} ${h * 0.12} ${-w * 0.2} ${h * 0.16} ${-w * 0.5} ${h * 0.08}z`, SH) +
    (seed ? '' : '')
  )
}

/** Клекшоп: магазинът в мазето, за който се кляка */
export function klekshop(x: number) {
  let s = rect(x - 6, -70, 132, 18, 'var(--brick)', 'rx="2"')
  s += `<text x="${x + 60}" y="-56.5" text-anchor="middle" font-family="'Sofia Sans Extra Condensed Variable',sans-serif" font-weight="900" font-size="17" fill="var(--art-paper)" letter-spacing=".6">КЛЕКШОП</text>`
  s += rect(x, -50, 120, 42, WHITE) + rect(x + 4, -46, 112, 34, 'var(--lamp)')
  const cs = ['var(--p-tuhla)', 'var(--p-nebe)', INK, 'var(--art-leaf)', 'var(--p-roza)', 'var(--brick)', 'var(--p-lila)', WHITE]
  for (let i = 0; i < 8; i++) s += rect(x + 8 + i * 13.4, -12 - (i % 3 === 0 ? 22 : i % 3 === 1 ? 15 : 18), 9, i % 3 === 0 ? 22 : i % 3 === 1 ? 15 : 18, cs[i] as string, 'rx="1.5"')
  s += rect(x + 58, -50, 4, 42, WHITE) + rect(x - 4, -8, 128, 5, 'var(--p-beton)')
  return s
}
