import { createDemo } from './demo'
import { createLive } from './live'
import type { Api } from './types'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY
export const DEMO = import.meta.env.VITE_DEMO === '1' || !url || !key
export const demo = DEMO ? createDemo() : null
export const api: Api = DEMO ? demo! : createLive(url!, key!)
