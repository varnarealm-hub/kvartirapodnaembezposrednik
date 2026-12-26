import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { ApiError, type Case as C } from '../api/types'
import { BLOCKS, KINDS, REASONS, type Block } from '../data/dict'
import { ago, eur, num, pl } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Field, Pic } from '../ui/bits'
import { Icon } from '../ui/icons'
import { Loading, Trouble } from '../pages/Misc'
import { flagList } from './words'

/** Коя причина е най-вероятна. Домоуправителят я сменя, ако не е тази. */
const guess = (x: C): Block => {
  const all = x.why.map((w) => w.note ?? '').join(', ')
  if (x.reports.some((r) => r.reason === 'scam') || /scam_words/.test(all)) return 'money'
  if (/photo_twin/.test(all) && !/broker|before|agency/.test(all)) return 'photos'
  if (x.reports.some((r) => r.reason === 'fake')) return 'fake'
  return 'broker'
}
const QUICK: Block[] = ['broker', 'photos', 'fake', 'money', 'rented', 'other']

/**
 * Съмнителната обява на един екран. Отваря се с ключа от писмото, без вход, или от пулта.
 * Две копчета: „Спри я“ и „Наред е“. Сбъркаш ли, връщаш я оттук.
 */
export function Case({ k, letter }: { k: string; letter?: boolean }) {
  const { me, oops, toast } = useApp()
  const { data: x, error, reload, set } = useLoad(() => api.decide(k, 'look', undefined, letter), [k])
  const [why, setWhy] = useState<Block | null>(null)
  const [busy, setBusy] = useState(false)
  const [fine, setFine] = useState(false)
  if (error instanceof ApiError && (error.code === 'old_link' || error.code === 'not_admin')) return (
    <section className="band"><div className="wrap stack decide"><h1 className="h2">Този линк вече не важи</h1><p className="lead">Влез в профила си и реши от пулта.</p><div className="row"><Link className="btn lg" to="/domoupravitel?t=dnevnik&vid=asked">Към пулта</Link></div></div></section>
  )
  if (error) return <div className="wrap band"><Trouble onRetry={reload} /></div>
  if (!x) return <div className="wrap band"><Loading /></div>
  if (x.gone) return <section className="band"><div className="wrap stack decide"><h1 className="h2">Обявата вече я няма</h1><p className="lead">Собственикът я е изтрил. Няма какво да решаваш.</p></div></section>
  const lit = x.status === 'active' && x.review !== 'blocked'
  const act = (what: 'stop' | 'ok', t: string) => { setBusy(true); api.decide(k, what, what === 'stop' ? BLOCKS[why ?? guess(x)] : undefined, letter).then((n) => { set(n); setFine(what === 'ok'); toast(t) }, oops).finally(() => setBusy(false)) }
  const reasons = [...x.reports.map((r) => `Сигнал: ${REASONS[r.reason].toLowerCase()}.${r.note ? ` „${r.note}“` : ''}`), ...x.why.flatMap((w) => (w.what === 'stopped' ? [w.note ?? ''] : flagList(w.note).map((r) => `${r}.`)))].filter(Boolean)
  return (
    <section className="band"><div className="wrap decide stack" style={{ '--g': '24px' } as React.CSSProperties}>
      <header className="stack" style={{ '--g': '8px' } as React.CSSProperties}>
        <h1 className="h2">{!lit ? 'Обявата е спряна' : fine ? 'Наред е' : 'Виж тази обява'}</h1>
        <p className="lead">{KINDS[x.kind].one}, {x.district}, {x.city}. {eur(x.price)}, {num(x.area)} м².</p></header>
      {!lit && x.review_note && <p className="note">Причина: {x.review_note} Собственикът я е получил, заедно с това как да възрази.</p>}
      {reasons.length > 0 && !fine && <div className="note stack" style={{ '--g': '8px' } as React.CSSProperties}><b>Какво прави впечатление</b><ul className="stack" style={{ '--g': '6px' } as React.CSSProperties}>{[...new Set(reasons)].map((r) => <li key={r}>{r}</li>)}</ul></div>}
      {fine && lit ? <p>Свети си и няма да ти пишем пак за същото.</p> : lit ? <>
        <div className="row"><button type="button" className="btn lg" disabled={busy} onClick={() => act('stop', 'Обявата е спряна.')}>Спри я</button><button type="button" className="btn lg quiet" disabled={busy} onClick={() => act('ok', 'Записахме, че е наред.')}>Наред е</button></div>
        <Field id="case-why" label="Причината, която получава собственикът"><select id="case-why" className="in" value={why ?? guess(x)} onChange={(e) => setWhy(e.target.value as Block)}>{QUICK.map((b) => <option key={b} value={b}>{BLOCKS[b]}</option>)}</select></Field>
      </> : <div className="row"><button type="button" className="btn lg" disabled={busy} onClick={() => act('ok', 'Обявата пак свети.')}>Върни я</button></div>}
      {x.photos.length > 0 && <ul className="casepics">{x.photos.slice(0, 6).map((p, i) => <li key={p.id}><Pic photo={p} alt={`Снимка ${i + 1}`} /></li>)}</ul>}
      {(x.title || x.about) && <div className="stack" style={{ '--g': '6px' } as React.CSSProperties}>{x.title && <b>{x.title}</b>}{x.about && <p className="casetext">{x.about}</p>}</div>}
      <p className="soft">Пусна я {x.owner.name}. Профилът е направен {ago(x.owner.created_at)}. {x.homes > 1 ? `Пускани обяви досега: ${x.homes}. ` : ''}{x.owner.met_owner > 0 ? `${pl(x.owner.met_owner, 'наемател е потвърдил', 'наематели са потвърдили')} след оглед, че е собственикът.` : ''}</p>
      <div className="row">{lit && <Link className="btn sm quiet" to={`/o/${x.code}`}><Icon name="eye" />Отвори я</Link>}<Link className="btn sm quiet" to={`/domoupravitel?t=hora&chovek=${x.owner.id}`}><Icon name="user" />Всичко за {x.owner.name}</Link>{me?.admin && <Link className="btn sm quiet" to="/domoupravitel?t=dnevnik&vid=asked">Към пулта</Link>}</div>
      {letter && <p className="small soft">За тази страница не се иска вход, затова не препращай писмото. Останалото в пулта се отваря само с профила ти.</p>}
    </div></section>
  )
}
