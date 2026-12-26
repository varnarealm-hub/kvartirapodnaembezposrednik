/** Докъде е стигнал човекът, когато сме го спрели за профил. Копчето в писмото го връща там, а не на празно място. */
const KEY = 'vhodb-natam'
export const keepWay = (to: string) => { try { localStorage.setItem(KEY, JSON.stringify({ to, at: Date.now() })) } catch { /* без памет */ } }
export const dropWay = () => { try { localStorage.removeItem(KEY) } catch { /* без памет */ } }
export function takeWay(now = Date.now()): string | null {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { to?: unknown; at?: unknown } | null
    dropWay()
    return x && typeof x.to === 'string' && /^\/(?!\/)/.test(x.to) && typeof x.at === 'number' && now - x.at < 2 * 86400000 ? x.to : null
  } catch { return null }
}
