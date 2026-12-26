import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { TOPICS } from '../api/types'
import { REASONS } from '../data/dict'
import { ago } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Icon } from '../ui/icons'
import { ListingRow } from '../ui/ListingCard'
import { SmallBabi } from '../pages/Misc'
import { HomeCase } from './Homes'

function Block({ title, note, n, empty, children }: { title: string; note?: string; n?: number; empty: string; children: ReactNode }) {
  return <section className="stack"><h2 className="h3">{title}{!!n && <i className="dot num">{n}</i>}</h2>{note && <p className="soft">{note}</p>}{n ? <ul>{children}</ul> : <p className="soft row"><SmallBabi />{empty}</p>}</section>
}

/** Каквото сайтът не може да реши сам: писмата. Сигналите се броят сами и стоят тук само за сведение. */
export function Letters({ onPerson, onDone, proofsOn }: { onPerson: (id: string) => void; onDone: () => void; proofsOn: boolean }) {
  const { oops, toast } = useApp()
  const letters = useLoad(() => api.letters(), [])
  const reps = useLoad(() => api.reports(), [])
  const proofs = useLoad(() => api.proofs(), [])
  const all = () => { letters.reload(); reps.reload(); proofs.reload(); onDone() }
  const run = (p: Promise<unknown>, t: string) => p.then(() => { toast(t); all() }, oops)
  // със срок по закон са две неща, затова стоят най-отгоре
  const due = (t: string) => t === 'illegal' || t === 'data'
  const list = [...(letters.data ?? [])].sort((a, b) => Number(due(b.topic)) - Number(due(a.topic)))
  return (
    <div className="stack" style={{ '--g': '40px' } as React.CSSProperties}>
      <Block title="Писма" n={list.length} empty="Кутията е празна.">{list.map((l) => <li key={l.id} className="case"><p className="row caseline"><b>{TOPICS[l.topic]}</b>{due(l.topic) && <span className="tag brick">{l.topic === 'data' ? 'До един месец' : 'Възможно най-скоро'}</span>}<span className="soft small">{[l.name ?? 'Без име', l.email, ago(l.created_at)].filter(Boolean).join(', ')}{l.page && <>, за {l.page.startsWith('/') ? <Link className="link" to={l.page}>{l.page}</Link> : l.page}</>}</span></p><p className="quoteblock">{l.body}</p><div className="row">{l.email && <a className="btn sm" href={`mailto:${l.email}?subject=${encodeURIComponent('Вход Б: ' + TOPICS[l.topic])}`}><Icon name="send" />Отговори</a>}<button type="button" className="btn sm quiet" onClick={() => void run(api.closeLetter(l.id), 'Писмото е прибрано.')}>Отговорено е</button></div></li>)}</Block>
      <Block title="Сигнали, които още се броят" note="Щом различните хора стигнат границата от „Правила“, обявата слиза сама." n={reps.data?.length} empty="Няма.">{reps.data?.map((r) => <li key={r.id} className="case"><p><b>{REASONS[r.reason]}.</b> {r.note} <span className="soft small">{r.reporter}, {ago(r.created_at)}</span></p>{r.listing ? <ul><HomeCase l={r.listing} onPerson={onPerson} onDone={all} /></ul> : <p>Обявата вече я няма.</p>}<div className="row"><button type="button" className="btn sm quiet" onClick={() => void run(api.closeReport(r.id), 'Сигналът е затворен, обявата остава.')}><Icon name="check" />Наред е, затвори сигнала</button></div></li>)}</Block>
      {(proofsOn || !!proofs.data?.length) && <Block title="Документи за собственост" n={proofs.data?.length} empty="Няма чакащи документи.">{proofs.data?.map((p) => <li key={p.id} className="case"><p><b>{p.owner}</b> <span className="soft small">прати {ago(p.created_at)}</span></p>{p.listing && <ListingRow l={p.listing} />}{p.url ? <a className="link" href={p.url} target="_blank" rel="noreferrer">Виж документа</a> : <p className="soft small">В прегледа няма истински файл.</p>}<div className="row"><button type="button" className="btn sm" onClick={() => void run(api.decideProof(p.id, true), 'Собственикът е проверен. Файлът е изтрит.')}><Icon name="shield" />Собственик е</button><button type="button" className="btn sm quiet" onClick={() => void run(api.decideProof(p.id, false, 'Адресът или името не се четат.'), 'Отказано. Файлът е изтрит.')}>Не стига</button></div></li>)}</Block>}
    </div>
  )
}
