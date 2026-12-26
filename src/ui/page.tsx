import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import { predmet } from '../art/predmeti'
import { tipBySlug } from '../data/saveti'
import { CATEGORIES, type Source, type Tip, type Tool } from '../lib/front'
import type { WordDoc } from '../lib/word'
import { SITE_URL } from '../adres'
import { useApp } from '../state'
import { Icon } from './icons'

export const Art = ({ name, className }: { name: string; className?: string }) => <svg className={className} viewBox="0 0 200 160" aria-hidden="true" dangerouslySetInnerHTML={{ __html: predmet(name) }} />

export type Crumb = readonly [name: string, to: string]
export const Crumbs = ({ list }: { list: readonly Crumb[] }) => (
  <nav className="crumbs" aria-label="Къде съм"><ol><li><Link to="/">Начало</Link></li>{list.map(([name, to]) => <li key={to}><Link to={to}>{name}</Link></li>)}</ol></nav>
)

/** Главата на страницата е парче стена, а предметът стои на корниза */
export function PageHead({ patch, art, title, lead, crumbs = [], children }: { patch: string; art?: string; title: ReactNode; lead?: ReactNode; crumbs?: readonly Crumb[]; children?: ReactNode }) {
  return (
    <header className="phead" style={{ '--wall': `var(--p-${patch})` } as CSSProperties}>
      <div className="wrap phead-in">
        <div className="phead-text"><Crumbs list={crumbs} /><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}{children}</div>
        {art && <Art name={art} className="phead-art" />}
      </div>
    </header>
  )
}

const PIC: Record<string, string> = { '/pusni': 'afish', '/kalkulatori/danak-naem': 'kalkulator', '/kalkulatori/naem': 'moneti', '/faq': 'chaynik', '/dokumenti/priemo-predavatelen-protokol': 'pero', '/dokumenti/predizvestie': 'kalendar', '/dokumenti/razpiska': 'razpiska', '/dokumenti/saglasie-adresna-registratsia': 'kutiya' }
const picOf = (to: string) => PIC[to] ?? tipBySlug(to.split('/saveti/')[1])?.art ?? 'dogovor'
export const ToolCard = ({ tool }: { tool: Tool }) => (
  <Link to={tool.to} className="toolcard"><span className="toolcard-pic"><Art name={picOf(tool.to)} /></span><span><b>{tool.title}</b>{tool.text && <span>{tool.text}</span>}</span><Icon name="right" /></Link>
)

export const TipCard = ({ t, big }: { t: Tip; big?: boolean }) => (
  <article className={'tipc' + (big ? ' big' : '')} style={{ '--wall': `var(--p-${CATEGORIES[t.category].patch})` } as CSSProperties}>
    <Link to={`/saveti/${t.slug}`}><span className="tipc-pic"><Art name={t.art} /></span><h3>{t.title}</h3><p>{t.description}</p></Link>
  </article>
)

export const Sources = ({ list }: { list: Source[] }) => (list.length ? <section className="sources"><h2 className="label">Източници</h2><ul>{list.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener">{s.name}</a></li>)}</ul></section> : null)

export const Answers = ({ list }: { list: readonly (readonly [string, ReactNode])[] }) => <div>{list.map(([q, a]) => <details className="q" key={q}><summary>{q}</summary><div>{typeof a === 'string' ? <p>{a}</p> : a}</div></details>)}</div>

/** Празната бланка като файл: за писане на ръка и за хората, които търсят направо файла */
const blank = (file: string, ext: 'docx' | 'pdf') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/blanki/${file}.${ext}`
const inPreview = () => typeof window !== 'undefined' && window.self !== window.top
const NO_FILES = 'В прегледа файлове не се свалят. На истинския сайт работи.'
export function BlankLinks({ file, name }: { file: string; name: string }) {
  const { toast } = useApp()
  const stop = (e: MouseEvent) => { if (inPreview()) { e.preventDefault(); toast(NO_FILES) } }
  return <span className="blank-links"><a href={blank(file, 'docx')} download onClick={stop} aria-label={`${name}, празна бланка в Word`}>Word</a><a href={blank(file, 'pdf')} download onClick={stop} aria-label={`${name}, празна бланка в PDF`}>PDF</a></span>
}

/** Печат, Word и копиране: едни и същи копчета под договора и под всеки документ */
export function PaperButtons({ word, text, file, blank: b }: { word: () => WordDoc; text: () => string; file: string; blank: { file: string; name: string } }) {
  const { toast } = useApp()
  const print = () => (inPreview() ? toast('В прегледа печатът е изключен. Копирай текста или отвори истинския сайт.') : window.print())
  const save = () => inPreview() ? toast(NO_FILES) : void import('../lib/word').then((m) => toast(m.saveWord(word(), SITE_URL.replace(/^https?:\/\//, '') + window.location.pathname, file)), () => toast('Файлът не се получи. Опитай пак.', { bad: true }))
  const copy = () => navigator.clipboard.writeText(text()).then(() => toast('Текстът е копиран.'), () => toast('Браузърът не позволи копиране.', { bad: true }))
  return (
    <div className="stack" style={{ '--g': '12px' } as CSSProperties}>
      <div className="row"><button type="button" className="btn" onClick={print}><Icon name="print" />Отпечатай или запази PDF</button><button type="button" className="btn quiet" onClick={save}><Icon name="down" />Свали в Word</button><button type="button" className="btn quiet" onClick={() => void copy()}><Icon name="copy" />Копирай</button></div>
      <p className="blank-row"><span>Или празна бланка:</span><BlankLinks {...b} /></p>
    </div>
  )
}
