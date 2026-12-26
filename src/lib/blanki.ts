import { contractWord, dealFrom } from './contract'
import { DOCS, docWord } from './docs'
import type { WordDoc } from './word'

/** Празните бланки в /blanki: в Word и PDF, за хората, които пишат на ръка, и за онези, които търсят направо файла. */
export type Blanka = { file: string; name: string; to: string; doc: () => WordDoc }
export const BLANKI: Blanka[] = [
  { file: 'dogovor-za-naem', name: 'Договор за наем на жилище, с протокол', to: '/dogovor', doc: () => contractWord({ ...dealFrom(null), blank: true }) },
  ...DOCS.flatMap((d) => d.blanks.map((b) => ({ file: b.file, name: b.name, to: `/dokumenti/${d.slug}`, doc: () => docWord(d, { ...b.v, prazna: '1' }) }))),
]
export const blankUrl = (file: string, ext: 'docx' | 'pdf') => `/blanki/${file}.${ext}`
