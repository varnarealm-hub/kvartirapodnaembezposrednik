import { lazy, useEffect, useState, type ComponentType, type ReactElement } from 'react'
import { createElement } from 'react'

/**
 * Страниците излизат готови от сървъра. За да не мигне нищо, докато приложението поема,
 * нужните парчета се зареждат преди първото рисуване и се четат веднага.
 */
const cache = new Map<string, unknown>()
export const keep = async <T,>(key: string, fn: () => Promise<T>): Promise<T> => { if (cache.has(key)) return cache.get(key) as T; const v = await fn(); cache.set(key, v); return v }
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
  const get = () => load().then((x) => { here = x; return x })
  const Lazy = lazy(() => get().then((x) => ({ default: x })))
  const Page = ((p: P) => { const [C] = useState<ComponentType<P>>(() => here ?? (Lazy as unknown as ComponentType<P>)); return createElement(C, p) }) as Later<P>
  Page.load = () => get().then(() => {})
  return Page
}
