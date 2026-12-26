import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { api } from './api'
import { errorText, type Me, type Notice, type Topic } from './api/types'
import { dropWay, keepWay } from './lib/natam'

type Toast = { id: number; text: string; bad?: boolean; action?: { label: string; run: () => void } }
type State = {
  me: Me | null
  ready: boolean
  favs: Set<string>
  toggleFav: (id: string) => void
  unread: number
  notices: Notice[]
  refresh: (what?: Topic) => void
  /** расте при всяка промяна на живо; страниците го слушат, за да презаредят */
  tick: Record<Topic, number>
  toast: (text: string, o?: { bad?: boolean; action?: Toast['action'] }) => void
  oops: (e: unknown) => void
  /** then продължава в същия прозорец, а to е страницата, на която се връща човекът, ако мине през писмото */
  needMe: (why: string, then?: () => void, to?: string) => boolean
  gate: { why: string } | null
  closeGate: () => void
  night: boolean
  setNight: (v: boolean) => void
}
const Ctx = createContext<State | null>(null)
export const useApp = () => useContext(Ctx)!

const readTheme = () => {
  const forced = document.documentElement.dataset.theme
  if (forced) return forced === 'dark'
  try { const s = localStorage.getItem('vhodb-lampa'); if (s) return s === 'night' } catch { /* без памет */ }
  return matchMedia('(prefers-color-scheme: dark)').matches
}

export function AppState({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [ready, setReady] = useState(false)
  const [favs, setFavs] = useState<Set<string>>(new Set())
  const [notices, setNotices] = useState<Notice[]>([])
  const [tick, setTick] = useState<Record<Topic, number>>({ rings: 0, messages: 0, notices: 0, session: 0 })
  const [toasts, setToasts] = useState<Toast[]>([])
  const [gate, setGate] = useState<{ why: string } | null>(null)
  // страницата идва нарисувана за през деня; какво е избрал човекът научаваме веднага след това
  const [chosen, setNightState] = useState<boolean | null>(null)
  const night = !!chosen
  const after = useRef<(() => void) | undefined>(undefined)
  const loc = useLocation()
  const here = useRef('/'); here.current = loc.pathname + loc.search

  const toast = useCallback<State['toast']>((text, o) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-2), { id, text, ...o }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), o?.action ? 7000 : 4200)
  }, [])
  const oops = useCallback((e: unknown) => { console.error(e); toast(errorText(e), { bad: true }) }, [toast])

  const loadMe = useCallback(async () => {
    try {
      const m = await api.me()
      setMe(m)
      setFavs(new Set(m ? await api.favorites() : []))
      setNotices(m ? await api.notices() : [])
      if (m) { setGate((g) => { if (g) dropWay(); return null }); const run = after.current; after.current = undefined; if (run) setTimeout(run, 60) }
    } catch (e) { console.error(e) } finally { setReady(true) }
  }, [])
  const refresh = useCallback((what: Topic = 'session') => {
    setTick((t) => ({ ...t, [what]: t[what] + 1 }))
    if (what === 'session') void loadMe()
    if (what === 'notices') api.notices().then(setNotices, () => {})
  }, [loadMe])

  useEffect(() => { void loadMe(); return api.subscribe(refresh) }, [loadMe, refresh])
  useEffect(() => {
    // прегледаният в чужда рамка документ сменя темата отвън
    const o = new MutationObserver(() => { const t = document.documentElement.dataset.theme; if (t) setNightState(t === 'dark') })
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => o.disconnect()
  }, [])
  useLayoutEffect(() => setNightState(readTheme()), [])
  useEffect(() => { if (chosen === null) return; document.documentElement.dataset.theme = night ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', night ? '#1d0817' : '#fba9b8') }, [chosen, night])

  const setNight = useCallback((v: boolean) => { setNightState(v); try { localStorage.setItem('vhodb-lampa', v ? 'night' : 'day') } catch { /* без памет */ } }, [])
  const needMe = useCallback((why: string, then?: () => void, to?: string) => { if (me) return true; after.current = then; keepWay(to ?? here.current); setGate({ why }); return false }, [me])
  const toggleFav = useCallback((id: string) => {
    if (!needMe('За да пазиш любими, ти трябва профил.', () => toggleFav(id))) return
    setFavs((s) => {
      const on = !s.has(id)
      api.setFavorite(id, on).catch(oops)
      const c = new Set(s)
      if (on) c.add(id); else c.delete(id)
      return c
    })
  }, [needMe, oops])

  const value = useMemo<State>(() => ({
    me, ready, favs, toggleFav, notices, unread: notices.filter((n) => !n.read_at).length, refresh, tick, toast, oops, needMe, gate, closeGate: () => { after.current = undefined; setGate(null) }, night, setNight,
  }), [me, ready, favs, toggleFav, notices, refresh, tick, toast, oops, needMe, gate, night, setNight])

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={'toast' + (t.bad ? ' bad' : '')}>
            <span>{t.text}</span>
            {t.action && <button type="button" className="link" onClick={() => { t.action!.run(); setToasts((x) => x.filter((y) => y.id !== t.id)) }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

/** Зарежда нещо и го презарежда, когато се промени някой от ключовете */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | undefined; error: unknown; loading: boolean; reload: () => void; set: (v: T) => void } {
  const [s, setS] = useState<{ data?: T; error?: unknown; loading: boolean }>({ loading: true })
  const [k, setK] = useState(0)
  const f = useRef(fn); f.current = fn
  useEffect(() => {
    let live = true
    setS((x) => ({ ...x, loading: true, error: undefined }))
    f.current().then((data) => live && setS({ data, loading: false }), (error) => { console.error(error); if (live) setS((x) => ({ ...x, error, loading: false })) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, k])
  return { data: s.data, error: s.error, loading: s.loading, reload: () => setK((x) => x + 1), set: (data) => setS({ data, loading: false }) }
}
