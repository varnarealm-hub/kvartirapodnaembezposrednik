/** Глава на статия от content/saveti: „ключ: стойност“ между две черти. brief, source могат да се повтарят. */
export type Source = { name: string; url: string }
export type Tool = { to: string; title: string; text: string }
export type Tip = {
  slug: string
  title: string
  /** Заглавието за Google, ако е по-добре да е друго */
  seo: string
  description: string
  category: Category
  art: string
  brief: string[]
  sources: Source[]
  related: string[]
  tool?: Tool
  city?: string
  /** Кога е излязла и кога са проверени фактите */
  published: string
  checked: string
  minutes: number
}
export const CATEGORIES = {
  naemateli: { name: 'За наематели', patch: 'nebe' },
  hazyai: { name: 'За хазяи', patch: 'shamfastak' },
  pari: { name: 'Пари', patch: 'limon' },
  dokumenti: { name: 'Документи', patch: 'lila' },
  proverka: { name: 'Измами и брокери', patch: 'kaisia' },
  gradove: { name: 'Градове и квартали', patch: 'roza' },
} as const
export type Category = keyof typeof CATEGORIES

const DEFAULT_CHECKED = '2026-12-25'
export function split(raw: string): { head: string; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw)
  return m ? { head: m[1]!, body: raw.slice(m[0].length) } : { head: '', body: raw }
}
export function readTip(slug: string, raw: string): Tip {
  const { head, body } = split(raw)
  const all = (k: string) => head.split(/\r?\n/).filter((l) => l.startsWith(k + ':')).map((l) => l.slice(k.length + 1).trim())
  const one = (k: string) => all(k)[0]
  const need = (k: string) => { const v = one(k); if (!v) throw new Error(`${slug}: липсва „${k}“`); return v }
  const category = need('category') as Category
  if (!(category in CATEGORIES)) throw new Error(`${slug}: непозната категория „${category}“`)
  const bars = (s: string) => s.split('|').map((x) => x.trim())
  const [to, tTitle, tText] = bars(one('tool') ?? '')
  const words = body.split(/\s+/).filter(Boolean).length
  return {
    slug, title: need('title'), seo: one('seo') ?? need('title'), description: need('description'), category, art: need('art'),
    brief: all('brief'), sources: all('source').map((s) => { const [name, url] = bars(s); return { name: name!, url: url! } }),
    related: (one('related') ?? '').split(',').map((x) => x.trim()).filter(Boolean),
    ...(to ? { tool: { to, title: tTitle!, text: tText ?? '' } } : {}), ...(one('city') ? { city: one('city')! } : {}),
    published: one('published') ?? DEFAULT_CHECKED, checked: one('checked') ?? DEFAULT_CHECKED, minutes: Math.max(2, Math.round(words / 170)),
  }
}
