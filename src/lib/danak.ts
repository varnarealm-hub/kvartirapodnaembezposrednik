/** Данък върху наема на физическо лице: 10% признати разходи, върху остатъка 10% (ЗДДФЛ, чл. 31 и чл. 44). */
export const TAX = 0.09
export type Quarter = { name: string; rent: number; tax: number; due: string }
const Q = [['януари до март', '30 април'], ['април до юни', '31 юли'], ['юли до септември', '31 октомври'], ['октомври до декември', '30 април']] as const
const cents = (v: number) => Math.round(v * 100) / 100

/** from е месецът, от който се получава наем (1 до 12). Последното тримесечие се доплаща с годишната декларация. */
export function rentTax(rent: number, from: number, to: number, firm = false) {
  const months = Array.from({ length: 12 }, (_, i) => (i + 1 >= from && i + 1 <= to ? rent : 0))
  const quarters: Quarter[] = Q.map(([name, due], i) => { const r = months.slice(i * 3, i * 3 + 3).reduce((a, b) => a + b, 0); return { name, rent: r, tax: cents(r * TAX), due: i === 3 ? `${due}, с годишната декларация` : due } })
  const total = quarters.reduce((a, q) => a + q.rent, 0)
  const tax = cents(total * TAX)
  const last = quarters[3]!.tax
  // 5% отстъпка върху доплащането, ако се подаде онлайн и се плати до 31 март; таванът е 255,65 €
  const discount = firm ? 0 : cents(Math.min(last * 0.05, 255.65))
  return { quarters, total, tax, net: cents(total - tax), last, discount }
}
export const euro2 = (v: number) => `${v.toFixed(2).replace(/\.00$/, '').replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}\u00a0€`
