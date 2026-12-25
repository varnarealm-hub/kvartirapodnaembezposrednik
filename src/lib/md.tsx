import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { slug } from './translit'

/** Малка част от Markdown, колкото ни трябва: заглавия, абзаци, списъци, таблици, бележки, връзки и удебелено. */
export type Block =
  | { t: 'h2' | 'h3'; x: string; id: string }
  | { t: 'p' | 'note'; x: string }
  | { t: 'ul' | 'ol'; x: string[] }
  | { t: 'table'; head: string[]; rows: string[][] }

export function blocks(md: string): Block[] {
  const out: Block[] = []
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
  for (const part of md.replace(/\r/g, '').split(/\n{2,}/)) {
    const ls = part.split('\n').filter((l) => l.trim())
    if (!ls.length) continue
    const first = ls[0]!
    const h = /^(#{2,3}) (.+)$/.exec(first)
    if (h) {
      out.push({ t: h[1]!.length === 2 ? 'h2' : 'h3', x: h[2]!, id: slug(h[2]!) })
      if (ls.length > 1) out.push(...blocks(ls.slice(1).join('\n')))
    } else if (ls.every((l) => l.startsWith('- '))) out.push({ t: 'ul', x: ls.map((l) => l.slice(2)) })
    else if (ls.every((l) => /^\d+\. /.test(l))) out.push({ t: 'ol', x: ls.map((l) => l.replace(/^\d+\. /, '')) })
    else if (first.startsWith('|')) out.push({ t: 'table', head: cells(first), rows: ls.slice(2).map(cells) })
    else if (first.startsWith('> ')) out.push({ t: 'note', x: ls.map((l) => l.replace(/^> ?/, '')).join(' ') })
    else out.push({ t: 'p', x: ls.join(' ') })
  }
  return out
}

/** Удебелено и връзки вътре в реда. Нашите страници се отварят на място, чуждите в нов прозорец. */
export function Inline({ x }: { x: string }) {
  const parts = x.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g)
  return <>{parts.map((p, i): ReactNode => {
    const b = /^\*\*([^*]+)\*\*$/.exec(p)
    if (b) return <strong key={i}>{b[1]}</strong>
    const a = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p)
    if (a) return a[2]!.startsWith('/') ? <Link key={i} to={a[2]!}>{a[1]}</Link> : <a key={i} href={a[2]} target="_blank" rel="noopener">{a[1]}</a>
    return <Fragment key={i}>{p}</Fragment>
  })}</>
}
export const plain = (x: string) => x.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')

export function Md({ list }: { list: Block[] }) {
  return <>{list.map((b, i) => {
    switch (b.t) {
      case 'h2': return <h2 key={i} id={b.id} className="h3">{b.x}</h2>
      case 'h3': return <h3 key={i} id={b.id}>{b.x}</h3>
      case 'p': return <p key={i}><Inline x={b.x} /></p>
      case 'note': return <blockquote key={i}><p><Inline x={b.x} /></p></blockquote>
      case 'ul': return <ul key={i}>{b.x.map((x, k) => <li key={k}><Inline x={x} /></li>)}</ul>
      case 'ol': return <ol key={i}>{b.x.map((x, k) => <li key={k}><Inline x={x} /></li>)}</ol>
      case 'table': return (
        <div className="tablewrap" key={i}><table>
          <thead><tr>{b.head.map((c, k) => <th key={k} scope="col"><Inline x={c} /></th>)}</tr></thead>
          <tbody>{b.rows.map((r, k) => <tr key={k}>{r.map((c, j) => (j ? <td key={j} data-h={plain(b.head[j] ?? '')}><Inline x={c} /></td> : <th key={j} scope="row"><Inline x={c} /></th>))}</tr>)}</tbody>
        </table></div>
      )
    }
  })}</>
}
