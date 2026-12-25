/** Малки помощници за рисуване на SVG като текст. Един и същ seed дава една и съща картинка. */
export type Rng = () => number

export function rng(seed: number): Rng {
  let a = (seed >>> 0) || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export const pick = <T,>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length)] as T
export const n = (v: number) => (Math.round(v * 10) / 10).toString()

export const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}" ${extra}/>`
export const path = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`
export const line = (d: string, stroke: string, w = 2, extra = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" ${extra}/>`
export const circ = (x: number, y: number, r: number, fill: string, extra = '') =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" ${extra}/>`

/** Осемте мазилки на фасадата. Всеки собственик си има своя. */
export const PATCHES = ['roza', 'nebe', 'limon', 'kaisia', 'lila', 'shamfastak', 'beton', 'tuhla'] as const
export type Patch = (typeof PATCHES)[number]
export const patchOf = (key: string): Patch => PATCHES[hash(key) % PATCHES.length] as Patch
