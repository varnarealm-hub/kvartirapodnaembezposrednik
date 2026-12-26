import { useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router'
import { DOCS, blankOf, docBySlug, docText, docWord, numOnly, type DocSpec, type FieldSpec, type V } from '../lib/docs'
import { tipBySlug } from '../data/saveti'
import { docHead, docsHead } from '../seo'
import { Field, Pick, PickMany } from '../ui/bits'
import { useHead } from '../ui/head'
import { Answers, Art, BlankLinks, Crumbs, PageHead, PaperButtons, TipCard } from '../ui/page'
import { Missing } from './Misc'

const CARDS = [
  { to: '/dogovor', art: 'dogovor', title: 'Договор за наем', text: 'С протокола за ключовете и показанията.', patch: 'lila' },
  ...DOCS.map((d, i) => ({ to: `/dokumenti/${d.slug}`, art: d.art, title: d.title, text: d.lead, patch: ['nebe', 'kaisia', 'roza', 'limon', 'shamfastak', 'lila'][i]! })),
]
const BLANKS = [{ file: 'dogovor-za-naem', name: 'Договор за наем на жилище, с протокол' }, ...DOCS.flatMap((d) => d.blanks)]
const SUMS = [
  { to: '/kalkulatori/danak-naem', art: 'kalkulator', title: 'Данък върху наема', text: 'Колко се внася и до коя дата, по тримесечия.', patch: 'shamfastak' },
  { to: '/kalkulatori/naem', art: 'moneti', title: 'Колко струва наемът', text: 'Обичайната цена за твоя град и площ.', patch: 'limon' },
  { to: '/naemi', art: 'blok', title: 'Средни наеми по градове', text: 'Числата за 26 града, едно до друго.', patch: 'roza' },
]
const Card = ({ c }: { c: (typeof CARDS)[number] }) => <Link to={c.to} className="doccard" style={{ '--wall': `var(--p-${c.patch})` } as CSSProperties}><span className="doccard-pic"><Art name={c.art} /></span><b>{c.title}</b><span>{c.text}</span></Link>

export function DocsIndex() {
  useHead(docsHead())
  return (
    <>
      <PageHead patch="lila" art="dogovor" title="Документи и бланки за наем" lead="Попълваш, сваляш в Word или PDF и подписвате. Без регистрация и без пари. Каквото напишеш, остава в твоя браузър." />
      <section className="wrap band tight stack" style={{ '--g': '26px' } as CSSProperties}>
        <div className="docgrid">{CARDS.map((c) => <Card key={c.to} c={c} />)}<a href="#blanki" className="doccard toblanks"><span className="doccard-pic"><Art name="tablo" /></span><b>Празни бланки в Word и PDF</b><span>Сваляш, печаташ и пишеш на ръка. {BLANKS.length} бланки, една под друга.</span></a></div>
        <div className="blanki" id="blanki"><div className="stack" style={{ '--g': '10px' } as CSSProperties}><h2>Празни бланки в Word и PDF</h2><p className="soft">За писане на ръка или за дооправяне на компютъра. Сваляш файла и е твой.</p></div>
          <ul>{BLANKS.map((b) => <li key={b.file}><span>{b.name}</span><BlankLinks file={b.file} name={b.name} /></li>)}</ul></div>
        <h2>Калкулатори</h2><div className="docgrid">{SUMS.map((c) => <Card key={c.to} c={c} />)}</div>
      </section>
    </>
  )
}

export function DocPage() {
  const { slug } = useParams()
  const d = docBySlug(slug)
  return d ? <Doc key={d.slug} d={d} /> : <Missing />
}

function Input({ s, v, set }: { s: FieldSpec; v: V; set: (k: string, x: string) => void }) {
  const id = 'd-' + s.k
  const x = v[s.k] ?? ''
  if (s.type === 'pick') return <fieldset className="field"><legend className="label">{s.label}</legend><Pick name={id} label={s.label} options={s.options!} value={x} onChange={(y) => set(s.k, y)} /></fieldset>
  if (s.type === 'many') return <fieldset className="field"><legend className="label">{s.label}</legend><PickMany label={s.label} options={s.options!} value={x.split('|').filter(Boolean)} onChange={(y) => set(s.k, y.join('|'))} /></fieldset>
  return (
    <Field id={id} label={s.label} hint={s.hint}>
      {s.type === 'area' ? <textarea id={id} className="in" value={x} placeholder={s.ph} onChange={(e) => set(s.k, e.target.value)} />
        : s.type === 'date' ? <input id={id} type="date" className="in" value={x} onChange={(e) => set(s.k, e.target.value)} />
          : s.type === 'num' ? <div className="unit"><input id={id} className="in" inputMode="numeric" value={x} placeholder={s.ph} onChange={(e) => { const y = numOnly(e.target.value); set(s.k, y ? String(y) : '') }} /><span>{s.unit}</span></div>
            : <input id={id} className="in" value={x} placeholder={s.ph} autoComplete="off" onChange={(e) => set(s.k, e.target.value)} />}
    </Field>
  )
}

/** Лист, който се печата */
export function PaperView({ d, v }: { d: DocSpec; v: V }) {
  return (
    <article className="paper protocol doc"><h2>{d.heading(v)}</h2>
      {d.paper(v).map((b, i) => 'p' in b ? <p key={i}>{b.p}</p> : 'h' in b ? <h3 key={i}>{b.h}</h3> : 'sign' in b ? <div className="signs" key={i}>{b.sign.map((s) => <span key={s}>{s}</span>)}</div>
        : <table key={i}><thead><tr>{b.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{b.table.rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{c || '\u00a0'}</td>)}</tr>)}</tbody></table>)}
    </article>
  )
}

function Doc({ d }: { d: DocSpec }) {
  useHead(docHead(d))
  const [v, setV] = useState<V>(d.start)
  const set = (k: string, x: string) => setV((y) => ({ ...y, [k]: x }))
  const show = d.fields.filter((s) => !s.when || s.when(v))
  // съседните къси полета застават две по две
  const rows: FieldSpec[][] = []
  for (const s of show) { const last = rows[rows.length - 1]; if (s.half && last?.length === 1 && last[0]!.half) last.push(s); else rows.push([s]) }
  const tips = d.tips.map((t) => tipBySlug(t)).filter((t) => !!t)
  return (
    <>
      <section className="contract"><div className="wrap contract-in">
        <div className="stack no-print" style={{ '--g': '20px' } as CSSProperties}>
          <Crumbs list={[['Документи', '/dokumenti']]} />
          <h1 className="h2">{d.title}</h1><p className="lead">{d.lead}</p>
          <PaperButtons word={() => docWord(d, v)} text={() => docText(d, v)} file={blankOf(d, v).file} blank={blankOf(d, v)} />
          {rows.map((r) => (r.length > 1 ? <div className="cols2" key={r[0]!.k}>{r.map((s) => <Input key={s.k} s={s} v={v} set={set} />)}</div> : <Input key={r[0]!.k} s={r[0]!} v={v} set={set} />))}
          <p className="hint">Нищо от това не се изпраща при нас. ЕГН и номер на лична карта пишете на ръка върху листа.</p>
          <p className="note">{d.note}</p>
        </div>
        <div className="papers follow"><PaperView d={d} v={v} /></div>
      </div></section>
      <section className="band tight no-print docs-more"><div className="wrap faq-in">
        <div className="stack" style={{ '--g': '18px' } as CSSProperties}><h2>Как се прави</h2><ol className="howlist plain">{d.how.map((s) => <li key={s.t}><h3>{s.t}</h3><p>{s.d}</p></li>)}</ol></div>
        <div><h2 className="h3">Питат ни за това</h2><Answers list={d.faq} /></div>
      </div></section>
      {tips.length > 0 && <section className="wrap band tight no-print stack" style={{ '--g': '22px' } as CSSProperties}><h2>Прочети и това</h2><div className="tipgrid three">{tips.map((t) => <TipCard key={t.slug} t={t} />)}</div></section>}
    </>
  )
}
