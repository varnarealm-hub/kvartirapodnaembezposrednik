import type { Tip } from '../lib/front'
import list from './saveti.json'

/** Списъкът и текстовете се правят от content/saveti/*.md с „npm run gotovi“ */
export const TIPS = list as Tip[]
export const tipBySlug = (s?: string) => TIPS.find((t) => t.slug === s)
const files = import.meta.glob<string>('./statii/*.json', { import: 'text' })
export const tipBody = (s: string): Promise<string> => files[`./statii/${s}.json`]?.() ?? Promise.reject(new Error('няма такава статия'))
