import type { Tip } from '../lib/front'
import list from './saveti.json'

/** Списъкът се прави от главите на content/saveti/*.md с „npm run gotovi“ */
export const TIPS = list as Tip[]
export const tipBySlug = (s?: string) => TIPS.find((t) => t.slug === s)
const files = import.meta.glob<string>('/content/saveti/*.md', { query: '?raw', import: 'default' })
export const tipBody = (s: string): Promise<string> => files[`/content/saveti/${s}.md`]?.() ?? Promise.reject(new Error('няма такава статия'))
