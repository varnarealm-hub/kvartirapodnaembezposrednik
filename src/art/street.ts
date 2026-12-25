import { grannies, klekshop, panelSmall, portal, tree } from './ground'
import { rect } from './util'

/** Улицата пред блока: вход Б, пейката с бабите, клекшопът и липите. Височина 244, широчината е в пиксели. */
export const STREET_H = 244
export function street(w: number, portalX?: number) {
  const small = w < 720
  const px = portalX ?? (small ? 26 : w * 0.4)
  let s = rect(0, 0, w, 158, 'var(--p-beton)') + rect(0, 0, w, 5, 'var(--art-shade)')
  for (let x = 0; x < w; x += 264) s += rect(x, 0, 3, 158, 'var(--art-shade)')
  s += rect(0, 156, w, 90, 'var(--art-ground)') + rect(0, 156, w, 4, 'var(--art-shade)')
  s += `<g transform="translate(${px} 157)">${portal(small ? 1.12 : 1.24)}</g>` + panelSmall(px + (small ? 122 : 136), small ? 66 : 62)
  const k = small ? Math.min(0.9, (w - 192) / 296) : 1.06
  const bench = small ? 192 + (w - 192) / 2 : w * 0.735
  if (!small) s += `<g transform="translate(${w * 0.1} 157)">${klekshop(0)}</g><g transform="translate(${w * 0.305} 176)">${tree(0, 236)}</g><g transform="translate(${w * 0.955} 178)">${tree(0, 262)}</g>`
  if (!small && w > 1180) s += `<g transform="translate(${w * 0.028} 182)">${tree(0, 226)}</g>`
  // липата до пейката се маха, ако би закрила домофона
  const lime = !small && bench - 206 * k - 72 > px + 176
  s += `<g transform="translate(${bench} ${small ? 184 : 192}) scale(${k})" class="babi">${lime ? tree(-206, 226) : ''}${grannies()}</g>`
  return s
}
