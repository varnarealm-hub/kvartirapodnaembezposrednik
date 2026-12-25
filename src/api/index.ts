import { BAZA_KEY, BAZA_URL } from './baza'
import { createDemo } from './demo'
import { createLive } from './live'
import type { Api } from './types'

export const DEMO = import.meta.env.VITE_DEMO === '1'
export const demo = DEMO ? createDemo() : null
export const api: Api = DEMO ? demo! : createLive(BAZA_URL, BAZA_KEY)
