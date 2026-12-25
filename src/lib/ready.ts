import { lazy, useEffect, useState, type ComponentType, type ReactElement } from 'react'
import { createElement } from 'react'

/**
 * Страниците излизат готови от сървъра. За да не мигне нищо, докато приложението поема,
 * нужните парчета се зареждат преди първото рисуване и се четат веднага.
 */
const cache = new Map<string, unknown>()
/**
 * Излезе ли нова версия, докато страницата е отворена, старите парчета вече ги няма на сървъра.
 * Презареждаме веднъж и човекът не разбира. Не помогне ли, казваме честно, че токът е спрял.
 */
const again = (e: unknown): Promise<never> => {
  if (typeof sessionStorage !== 'undefined' && navigator.onLine !== false) try {
    if (Date.now() - Number(sessionStorage.getItem('vhodb-pak') ?? 0) > 60_000) { sessionStorage.setItem('vhodb-pak', String(Date.now())); location.reload(); return new Promise(() => {}) }
  } catch { /* без памет не рискуваме да се въртим */ }
  return Promise.reject(e)
}
export const keep = async <T,>(key: string, fn: () => Promise<T>): Promise<T> => { if (cache.has(key)) return cache.get(key) as T; const v = await fn().catch(again); cache.set(key, v); return v }
export function useReady<T>(key: string, fn: () => Promise<T>): { data: T | undefined; error: boolean } {
  const [s, set] = useState<{ key: string; data?: T; error: boolean }>(() => ({ key, data: cache.get(key) as T | undefined, error: false }))
  useEffect(() => {
    let live = true
    keep(key, fn).then((data) => live && set({ key, data, error: false }), () => live && set({ key, error: true }))
    return () => { live = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return s.key === key ? { data: s.data, error: s.error } : { data: cache.get(key) as T | undefined, error: false }
}

type Later<P> = ((p: P) => ReactElement) & { load: () => Promise<void> }
/** Страница, която се тегли при нужда, но ако вече е тук, се рисува веднага */
export function later<P extends object>(load: () => Promise<ComponentType<P>>): Later<P> {
  let here: ComponentType<P> | undefined
  const get = () => load().then((x) => { here = x; return x }, again)
  const Lazy = lazy(() => get().then((x) => ({ default: x })))
  const Page = ((p: P) => { const [C] = useState<ComponentType<P>>(() => here ?? (Lazy as unknown as ComponentType<P>)); return createElement(C, p) }) as Later<P>
  Page.load = () => get().then(() => {})
  return Page
}
