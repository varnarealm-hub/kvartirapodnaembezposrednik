import type { Listing } from '../api/types'

/** Дял на зимното отопление по месеци. 1 е най-студеният месец, 0 е лятото. */
const COLD = [1, 0.92, 0.68, 0.3, 0.06, 0, 0, 0, 0.05, 0.34, 0.7, 0.95]

export type YearCost = { months: { rent: number; bills: number; total: number }[]; avg: number; top: number; low: number; topAt: number; lowAt: number; known: boolean }

/** Истинската цена: наем + такса вход + сметки, месец по месец, по данните на собственика */
export function yearCost(l: Pick<Listing, 'price' | 'fee' | 'bills_summer' | 'bills_winter'>): YearCost {
  const known = l.bills_summer != null && l.bills_winter != null
  const s = l.bills_summer ?? 0
  const w = Math.max(l.bills_winter ?? s, s)
  const months = COLD.map((k) => { const bills = Math.round(s + (w - s) * k); return { rent: l.price + l.fee, bills, total: l.price + l.fee + bills } })
  const totals = months.map((m) => m.total)
  const top = Math.max(...totals)
  const low = Math.min(...totals)
  return { months, avg: Math.round(totals.reduce((a, b) => a + b, 0) / 12), top, low, topAt: totals.indexOf(top), lowAt: totals.indexOf(low), known }
}

/** Колко пари трябват на първия ден */
export const firstDay = (l: Pick<Listing, 'price' | 'deposit'>, commission = 0) => l.price + l.deposit + commission

export function m2Verdict(eurM2: number, cityM2: number) {
  const r = eurM2 / cityM2
  if (r < 0.4) return { key: 'odd' as const, text: 'Подозрително ниска' }
  if (r < 0.88) return { key: 'low' as const, text: 'Под средната за града' }
  if (r <= 1.18) return { key: 'mid' as const, text: 'Около средната за града' }
  return { key: 'high' as const, text: 'Над средната за града' }
}
export const CITY_M2: Record<string, number> = { София: 9.6, Варна: 8.8, Бургас: 8.3, Пловдив: 7.4, Русе: 6.3 }
export const CITY_M2_NOTE = 'Средни наеми по обявите в alo.bg към 23.10.2026'
