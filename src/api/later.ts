import type { Api } from './types'

/**
 * Връзката с базата е една трета от теглото на сайта, а за четене на наръчника не трябва.
 * Затова се тегли при първото повикване. За останалия код нищо не се променя.
 */
export function laterApi(load: () => Promise<Api>): Api {
  let here: Api | undefined
  let going: Promise<Api> | undefined
  const get = () => (going ??= load().then((x) => (here = x), (e) => { going = undefined; throw e }))
  // линкът за нова парола идва с type=recovery; помним го, защото клиентът изчиства адреса
  const recovery = typeof location !== 'undefined' && /[#&?]type=recovery/.test(location.hash + location.search)
  const now: Partial<Api> = {
    mode: 'live',
    recovering: () => (here ? here.recovering() : recovery),
    seen: (id) => { void get().then((x) => x.seen(id)) },
    subscribe: (cb) => { let off: (() => void) | undefined; let gone = false; void get().then((x) => { if (!gone) off = x.subscribe(cb) }, () => {}); return () => { gone = true; off?.() } },
  }
  return new Proxy(now as Api, { get: (t, k: keyof Api) => t[k] ?? ((...a: unknown[]) => get().then((x) => (x[k] as (...b: unknown[]) => unknown)(...a))) })
}
