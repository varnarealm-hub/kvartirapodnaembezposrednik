import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { siteInfo } from '../api/source'
import { TOPICS, type Site } from '../api/types'
import { FLAGS, REASONS } from '../data/dict'
import { ago, num } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Field } from '../ui/bits'
import { Icon } from '../ui/icons'
import { Judge } from '../ui/Judge'
import { ListingRow, listingUrl } from '../ui/ListingCard'
import { Loading, Missing, SmallBabi } from './Misc'

/** Домоуправителят: преглед, сигнали, документи и данни за сайта */
export function Admin() {
  const { me, ready, oops, toast } = useApp()
  const on = !!me?.admin
  const o = useLoad(async () => (on ? await api.overview() : null), [on])
  const holds = useLoad(() => (on ? api.holds() : Promise.resolve([])), [on])
  const reps = useLoad(() => (on ? api.reports() : Promise.resolve([])), [on])
  const proofs = useLoad(() => (on ? api.proofs() : Promise.resolve([])), [on])
  const letters = useLoad(() => (on ? api.letters() : Promise.resolve([])), [on])
  const banned = useLoad(() => (on ? api.banned() : Promise.resolve([])), [on])
  const blocked = useLoad(() => (on ? api.blocked() : Promise.resolve([])), [on])
  if (!ready) return <div className="wrap band"><Loading /></div>
  if (!on) return <Missing />
  // обявите на спрян профил се връщат с него, затова стоят при профила
  const lone = (blocked.data ?? []).filter((l) => !banned.data?.some((b) => b.id === l.owner_id))
  const all = () => { o.reload(); holds.reload(); reps.reload(); proofs.reload(); letters.reload(); banned.reload(); blocked.reload() }
  const run = (p: Promise<unknown>, t: string) => p.then(() => { toast(t); all() }, oops)
  const N: [string, number | undefined, string?][] = o.data ? [['Светещи обяви', o.data.live], ['Хора', o.data.people, `${num(o.data.people_week)} нови тази седмица`], ['Звънения за седмица', o.data.rings_week, o.data.rings_week ? `${Math.round((o.data.opened_week / o.data.rings_week) * 100)}% с отворена врата` : undefined], ['Отдадени', o.data.rented]] : []
  return (
    <section className="band admin"><div className="wrap stack" style={{ '--g': '44px' } as CSSProperties}>
      <header className="stack"><h1 className="h2">Домоуправител</h1><dl className="nums">{N.map(([t, v, s]) => <div key={t}><dt>{t}</dt><dd className="x num">{num(v ?? 0)}</dd>{s && <p className="soft small">{s}</p>}</div>)}</dl>{api.mode === 'demo' && <p className="soft small">Числата тук са измислени за прегледа.</p>}</header>
      <Block title="Чакат преглед" n={holds.data?.length} empty="Нищо не чака. Бабите пият кафе.">{holds.data?.map((l) => <li key={l.id} className="case"><ListingRow l={l} /><ul className="row">{l.flags.map((f) => <li key={f} className="tag brick">{FLAGS[f] ?? f}</li>)}</ul>{l.about && <p className="quoteblock">{l.about}</p>}<Judge l={l} done={all} /></li>)}</Block>
      <Block title="Сигнали от съседи" n={reps.data?.length} empty="Няма нови сигнали.">{reps.data?.map((r) => <li key={r.id} className="case">{r.listing ? <ListingRow l={r.listing} /> : <p>Обявата вече я няма.</p>}<p><b>{REASONS[r.reason]}.</b> {r.note} <span className="soft small">{r.reporter}, {ago(r.created_at)}</span></p><div className="row"><button type="button" className="btn sm" onClick={() => run(api.closeReport(r.id), 'Сигналът е затворен, обявата остава.')}><Icon name="check" />Наред е</button>{r.listing && <Link className="btn sm quiet" to={listingUrl(r.listing)}>Отвори я</Link>}</div>{r.listing?.review === 'ok' && <Judge l={r.listing} done={all} />}</li>)}</Block>
      <Block title="Документи за собственост" n={proofs.data?.length} empty="Няма чакащи документи.">{proofs.data?.map((p) => <li key={p.id} className="case"><p><b>{p.owner}</b> <span className="soft small">прати {ago(p.created_at)}</span></p>{p.listing && <ListingRow l={p.listing} />}{p.url ? <a className="link" href={p.url} target="_blank" rel="noreferrer">Виж документа</a> : <p className="soft small">В прегледа няма истински файл.</p>}<div className="row"><button type="button" className="btn sm" onClick={() => run(api.decideProof(p.id, true), 'Собственикът е проверен. Файлът е изтрит.')}><Icon name="shield" />Собственик е</button><button type="button" className="btn sm quiet" onClick={() => run(api.decideProof(p.id, false, 'Адресът или името не се четат.'), 'Отказано. Файлът е изтрит.')}>Не стига</button></div></li>)}</Block>
      <Block title="Писма" n={letters.data?.length} empty="Кутията е празна.">{letters.data?.map((l) => <li key={l.id} className="case"><p><b>{TOPICS[l.topic]}</b> <span className="soft small">{[l.name ?? 'Без име', l.email, ago(l.created_at)].filter(Boolean).join(', ')}{l.page && <>, за {l.page.startsWith('/') ? <Link className="link" to={l.page}>{l.page}</Link> : l.page}</>}</span></p><p className="quoteblock">{l.body}</p><div className="row">{l.email && <a className="btn sm" href={`mailto:${l.email}?subject=${encodeURIComponent('Вход Б: ' + TOPICS[l.topic])}`}><Icon name="send" />Отговори</a>}<button type="button" className="btn sm quiet" onClick={() => run(api.closeLetter(l.id), 'Писмото е прибрано.')}>Отговорено е</button></div></li>)}</Block>
      {lone.length > 0 && <Block title="Спрени обяви" n={lone.length} empty="">{lone.map((l) => <li key={l.id} className="case"><ListingRow l={l} /><p className="quoteblock">{l.review_note ?? 'Без записана причина.'}</p><Judge l={l} done={all} /></li>)}</Block>}
      {!!banned.data?.length && <Block title="Спрени профили" n={banned.data.length} empty="">{banned.data.map((b) => <li key={b.id} className="case"><p><b>{b.name}</b> <span className="soft small">спрян {ago(b.banned_at)}</span></p>{b.note && <p className="quoteblock">{b.note}</p>}<div className="row"><button type="button" className="btn sm quiet" onClick={() => run(api.ban(b.id, false), `Профилът на ${b.name} е върнат.`)}><Icon name="check" />Върни профила</button></div></li>)}</Block>}
      <SiteForm />
    </div>
    </section>
  )
}
function Block({ title, n, empty, children }: { title: string; n?: number; empty: string; children: ReactNode }) {
  return <section className="stack"><h2 className="h3">{title}{!!n && <i className="dot num">{n}</i>}</h2>{n ? <ul className="stack">{children}</ul> : <p className="soft row"><SmallBabi />{empty}</p>}</section>
}
function SiteForm() {
  const { oops, toast } = useApp()
  const { data } = useLoad(() => siteInfo(true), [])
  const [s, setS] = useState<Site | null>(null)
  useEffect(() => { if (data) setS(data) }, [data])
  if (!s) return null
  const F: [keyof Site, string, string][] = [['operator', 'Име или фирма', 'Вход Б ЕООД'], ['operator_id', 'ЕИК, ако има', ''], ['operator_address', 'Адрес', ''], ['operator_phone', 'Телефон', ''], ['operator_email', 'Имейл за връзка', ''], ['operator_vat', 'Номер по ДДС, ако има', '']]
  return (
    <section className="stack"><h2 className="h3">Данни на сайта</h2><p className="soft">Излизат в правната информация, контактите и поверителността. Законът за електронната търговия ги иска, заедно с телефона. Без тях сайтът не бива да се рекламира.</p>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); api.saveSite(Object.fromEntries(F.map(([k]) => [k, s[k]?.trim() || null])) as Site).then(() => { void siteInfo(true); toast('Запазено.') }, oops) }}>
        <div className="cols2">{F.map(([k, t, ph]) => <Field key={k} id={`s-${k}`} label={t}><input id={`s-${k}`} className="in" value={(s[k] as string | null) ?? ''} placeholder={ph} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></Field>)}</div>
        <button className="btn" style={{ justifySelf: 'start' }}>Запази</button></form></section>
  )
}
