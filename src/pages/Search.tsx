import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { api } from '../api'
import { find, ready } from '../api/source'
import type { Listing } from '../api/types'
import { PLACES, cityByName, type City } from '../data/cities'
import { FURNISHED, KINDS, KIND_KEYS, PERKS, PERK_KEYS } from '../data/dict'
import { CITY_M2, CITY_M2_NOTE } from '../lib/cost'
import { pl } from '../lib/format'
import { chips, fromParams, parse, queryLabel, toParams, type Query } from '../lib/parse'
import { PLACE, cityPath, queryFromPath, queryPath } from '../lib/slug'
import { later } from '../lib/ready'
import { applyHead, listHead, listName } from '../seo'
import { useApp, useLoad } from '../state'
import { Field, PickMany, Sheet, Switch } from '../ui/bits'
import { CityMap, hasMap } from '../ui/CityMap'
import { CityOptions } from '../ui/CityOptions'
import { Crumbs, type Crumb } from '../ui/page'
import { Icon } from '../ui/icons'
import { ListingCard } from '../ui/ListingCard'
import { SearchBox } from '../ui/SearchBox'
import { Loading, Missing, SmallBabi, Trouble } from './Misc'

/** Разказът за града се тегли само на страниците на градовете */
export const CityGuide = later(() => import('./Places').then((m) => m.CityGuide))

export function Search() {
  const { city: inPath, a, b } = useParams()
  const [params] = useSearchParams()
  const loc = useLocation()
  const nav = useNavigate()
  const { needMe, toast, oops } = useApp()
  const said = params.get('kazano')
  const base = useMemo(() => (inPath ? queryFromPath(inPath, a, b) : {}), [inPath, a, b])
  const parsed = useMemo(() => (said ? parse(said) : null), [said])
  const q: Query = useMemo(() => (parsed ? parsed.query : { ...base, ...fromParams(params) }), [params, parsed, base])
  const left = parsed?.left ?? (loc.state as { left?: string[] } | null)?.left ?? []
  const key = toParams(q).toString()
  const { data = ready.find?.(q), loading, error, reload } = useLoad(() => find(q), [key])
  const everywhere = useLoad(() => find(q.city ? { city: q.city } : {}), [q.city])
  const [view, setView] = useState<'list' | 'map'>('list')
  const [more, setMore] = useState(false)
  const city = cityByName(q.city)

  const go = (n: Query, l: string[] = []) => { void nav(queryPath(n), { state: { left: l }, preventScrollReset: true }) }
  const save = () => { const run = async () => { try { await api.saveSearch(queryLabel(q), q); toast('Запазихме го. Новите ще са отбелязани в Любими.') } catch (e) { oops(e) } }; if (needMe('За да пазиш търсене, ти трябва профил.', () => void run())) void run() }
  const list = data ?? []
  useEffect(() => { if (base) applyHead(listHead(q, data ? data.length : undefined)) }, [key, data, base]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!base) return <Missing />
  const m2 = q.city ? CITY_M2[q.city] : undefined
  const place = !!inPath && !!city
  const top = place && queryPath(q) === cityPath(city.slug)
  const crumbs: Crumb[] = place ? [['Квартири без посредник', PLACE], [city.name, cityPath(city.slug)], ...(top ? [] : [[listName(q).split(',')[0]!, queryPath(q)] as const])] : []
  const none = data && !list.length
  const lit = `${list.length === 1 ? 'Свети' : 'Светят'} ${pl(list.length, 'прозорец', 'прозореца')}.`
  // Страниците за Google стоят мирно, докато обявите пътуват: горе пише едно и също, а подредбата излиза, когато има какво да се подрежда
  const controls = !place || (!!data && (everywhere.data ?? []).length > 0)
  const title = <div><h1 className="h2">{top ? `${listName(q)} без посредник` : listName(q)}</h1><p className="soft">{place ? 'Направо от собственика, без агенция и без брокер. ' : loading && !data ? 'Броим прозорците… ' : none ? 'Нищо не свети. ' : `${lit} `}{m2 ? `Обичайният наем в града е ${String(m2).replace('.', ',')}\u00a0€ на квадрат.` : ''}</p></div>
  return (
    <section className="searchpage">
      <div className="search-head"><div className="wrap stack" style={{ '--g': '16px' } as React.CSSProperties}>
        {place && <><Crumbs list={crumbs} />{title}</>}
        <SearchBox start={said ?? ''} prefer={q.city} onQuery={(n, l) => go(n, l)} />
        <div className="row chips-row">
          <label className="citypick"><span className="vh">Град</span><select value={q.city ?? ''} onChange={(e) => { const { districts: _d, near: _n, ...r } = q; go(e.target.value ? { ...r, city: e.target.value } : (({ city: _c, ...x }) => x)(r)) }}><option value="">Цяла България</option><CityOptions /></select></label>
          {chips(q).filter((c) => c.key !== 'city').map((c) => <button key={c.key} type="button" className="chip on" onClick={() => go(c.drop(q))}>{c.label}<Icon name="close" aria-label="Махни" /></button>)}
          <button type="button" className="chip" onClick={() => setMore(true)}><Icon name="filter" />Филтри</button>
        </div>
        {left.length > 0 && <p className="small">Не разбрах: {left.join(', ')}. Търся по останалото.</p>}
      </div></div>

      <div className="wrap search-body">
        {controls && <div className="row between search-title">
          {place ? <p className="lead">{none ? 'Точно тук сега не свети нищо.' : lit}</p> : title}
          <div className="row">
            {city && hasMap(city.name) && <div className="pick two"><label><input type="radio" name="view" checked={view === 'list'} onChange={() => setView('list')} /><span><Icon name="list" />Списък</span></label><label><input type="radio" name="view" checked={view === 'map'} onChange={() => setView('map')} /><span><Icon name="map" />Квартали</span></label></div>}
            <label className="sortpick"><span className="vh">Подреди</span><select value={q.sort ?? 'new'} onChange={(e) => go({ ...q, sort: e.target.value as Query['sort'] })}><option value="new">Най-скоро потвърдени</option><option value="cheap">Най-евтини</option><option value="big">Най-големи</option>{q.near && <option value="near">Най-близо до {q.near}</option>}</select></label>
          </div>
        </div>}

        {view === 'map' && city && <><CityMap city={city} listings={everywhere.data ?? []} selected={q.districts ?? []} onToggle={(d) => { const has = q.districts?.includes(d); const n = has ? q.districts!.filter((x) => x !== d) : [...(q.districts ?? []), d]; const { districts: _x, ...r } = q; go(n.length ? { ...r, districts: n } : r) }} /><p className="soft small">Схема, не карта. Жълтите табелки имат свободни квартири. Натисни една или няколко.</p></>}

        {error ? <Trouble onRetry={reload} /> : loading && !data ? (place ? <div className="firstwin" role="status"><Windows /><p className="lead">Гледаме кои прозорци светят…</p></div> : <Loading />) : list.length ? (
          <>
            <div className="cards">{list.map((l, i) => <ListingCard key={l.id} l={l} q={q} eager={i < 6} />)}</div>
          </>
        ) : place && !(everywhere.data ?? []).length ? <FirstWindow city={city} /> : <Nothing q={q} go={go} />}

        <div className="savebar"><div><b className="h3">Казвай ми, като светне нещо ново</b><p className="soft">{queryLabel(q)}</p></div><button type="button" className="btn" onClick={save}><Icon name="star" />Запази търсенето</button></div>
        {city && !top && <Around q={q} all={everywhere.data ?? []} />}
        {top ? <CityGuide city={city} list={list} /> : m2 && <p className="soft small">{CITY_M2_NOTE}.</p>}
      </div>
      {more && <Filters q={q} onClose={() => setMore(false)} onApply={(n) => { setMore(false); go(n) }} />}
    </section>
  )
}

/** Парче от тихия блок. Стои на едно и също място и докато чакаме, и когато се окаже, че няма обяви. */
function Windows({ open }: { open?: boolean }) {
  return <svg className="tih" viewBox="0 0 300 200" aria-hidden="true">{[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => { const on = open && r === 1 && c === 2; return <g key={`${r}${c}`} transform={`translate(${c * 75} ${r * 67})`}><rect width="75" height="67" fill={`var(--p-${['roza', 'nebe', 'limon', 'lila', 'kaisia', 'shamfastak', 'beton'][(r * 5 + c * 3) % 7]})`} /><rect x="16" y="11" width="43" height="42" rx="2" fill={on ? '#fff' : 'var(--art-glass)'} />{!on && <path d="M37.5 11v42M16 30h43" stroke="var(--art-white)" strokeWidth="3" />}<rect x="12" y="53" width="51" height="5" fill="var(--art-white)" />{on && <path d="M37.5 22v20M27.5 32h20" stroke="#2b0e22" strokeWidth="5" strokeLinecap="round" />}</g> }))}</svg>
}

/** В града още няма обяви: казваме го честно и каним първия */
function FirstWindow({ city }: { city: City }) {
  return (
    <div className="firstwin">
      <Windows open />
      <div className="stack" style={{ '--g': '14px' } as React.CSSProperties}><h2>Първият прозорец {city.prep} {city.name} чака някого</h2>
        <p className="lead">Тук още няма обяви и няма да ти показваме измислени. Даваш квартира? Пусни я безплатно и ще е първата, която хората виждат. Търсиш? Запази търсенето отдолу.</p>
        <div className="row"><Link to="/pusni" className="btn lg">Пусни първата обява</Link><Link to="/dokumenti" className="btn lg quiet">Вземи договор за наем</Link></div></div>
    </div>
  )
}

/** Съседните търсения със свои адреси: по вид и по квартал */
function Around({ q, all }: { q: Query; all: Listing[] }) {
  const c = cityByName(q.city)!
  const count = (f: (l: Listing) => boolean) => all.filter(f).length
  const kinds = KIND_KEYS.map((k) => ({ q: { city: c.name, kinds: [k] } as Query, t: KINDS[k].many, n: count((l) => l.kind === k) })).filter((x) => x.n)
  const ds = c.districts.map((d) => ({ q: { city: c.name, districts: [d.name] } as Query, t: d.name, n: count((l) => l.district === d.name) })).sort((a, b) => b.n - a.n)
  const here = queryPath(q)
  const row = (x: { q: Query; t: string; n: number }) => <li key={x.t}><Link className="chip" to={queryPath(x.q)} aria-current={queryPath(x.q) === here ? 'page' : undefined}>{x.t}{x.n > 0 && <i className="cnt num">{x.n}</i>}</Link></li>
  return (
    <nav className="around stack" aria-label={`Още ${c.prep} ${c.name}`}>
      {kinds.length > 0 && <div><h2 className="label">Квартири под наем {c.prep} {c.name} по вид</h2><ul className="row perks">{kinds.map(row)}</ul></div>}
      <div><h2 className="label">По квартали</h2><ul className="row perks">{ds.map(row)}</ul></div>
    </nav>
  )
}

/** Вместо „няма резултати“ казва кое условие гаси прозорците */
function Nothing({ q, go }: { q: Query; go: (q: Query) => void }) {
  const cs = chips(q)
  const { data } = useLoad(async () => {
    const out = await Promise.all(cs.slice(0, 7).map(async (c) => ({ c, n: (await find(c.drop(q))).length })))
    if (q.max) { const up = { ...q, max: Math.round((q.max * 1.2) / 10) * 10 }; const n = (await find(up)).length; if (n) out.push({ c: { key: 'up', label: `до ${up.max} €`, drop: () => up }, n }) }
    return out.filter((x) => x.n > 0).sort((a, b) => Number(b.c.key !== 'city') - Number(a.c.key !== 'city') || b.n - a.n).slice(0, 4)
  }, [toParams(q).toString()])
  return (
    <div className="empty"><SmallBabi /><h2 className="h3">Точно такава сега не свети</h2>
      {data?.length ? <><p>Бабите предлагат да отстъпиш за едно нещо:</p><ul className="stack" style={{ '--g': '8px' } as React.CSSProperties}>{data.map(({ c, n }) => <li key={c.key}><button type="button" className="btn quiet" onClick={() => go(c.drop(q))}>{c.key === 'up' ? `Вдигни на ${c.label.slice(3)}` : `Без „${c.label}“`}: {pl(n, 'квартира', 'квартири')}</button></li>)}</ul></> : <p>Запази търсенето и ще видиш, когато светне нещо.</p>}
    </div>
  )
}

function Filters({ q, onClose, onApply }: { q: Query; onClose: () => void; onApply: (q: Query) => void }) {
  const [d, setD] = useState<Query>(q)
  const n = useLoad(() => find(d), [toParams(d).toString()])
  const set = (p: Partial<Query>) => setD((x) => { const y = { ...x, ...p }; for (const k of Object.keys(y) as (keyof Query)[]) { const v = y[k]; if (v === undefined || v === false || (Array.isArray(v) && !v.length) || Number.isNaN(v)) delete y[k] } return y })
  const city = cityByName(d.city)
  const places = PLACES.filter((p) => p.city === d.city)
  const numIn = (v: string) => (v ? Number(v) : undefined)
  return (
    <Sheet title="Филтри" wide onClose={onClose} foot={<div className="row between"><button type="button" className="btn quiet" onClick={() => setD(d.city ? { city: d.city } : {})}>Изчисти</button><button type="button" className="btn lg grow" onClick={() => onApply(d)}>{n.data ? `Покажи ${pl(n.data.length, 'квартира', 'квартири')}` : 'Покажи'}</button></div>}>
      <div className="stack" style={{ '--g': '28px' } as React.CSSProperties}>
        <fieldset className="field"><legend className="label">Какво</legend><PickMany label="Вид" options={KIND_KEYS.map((k) => [k, KINDS[k].one] as const)} value={d.kinds ?? []} onChange={(kinds) => set({ kinds })} /></fieldset>
        <div className="cols3">
          <Field id="f-min" label="Наем от"><div className="unit"><input id="f-min" className="in" inputMode="numeric" value={d.min ?? ''} onChange={(e) => set({ min: numIn(e.target.value.replace(/\D/g, '')) })} /><span>€</span></div></Field>
          <Field id="f-max" label="Наем до"><div className="unit"><input id="f-max" className="in" inputMode="numeric" value={d.max ?? ''} onChange={(e) => set({ max: numIn(e.target.value.replace(/\D/g, '')) })} /><span>€</span></div></Field>
          <Field id="f-area" label="Поне"><div className="unit"><input id="f-area" className="in" inputMode="numeric" value={d.area ?? ''} onChange={(e) => set({ area: numIn(e.target.value.replace(/\D/g, '')) })} /><span>м²</span></div></Field>
        </div>
        {city && <fieldset className="field"><legend className="label">Квартали: {city.name}</legend><PickMany label="Квартали" options={city.districts.map((x) => [x.name, x.name] as const)} value={d.districts ?? []} onChange={(districts) => set({ districts })} /></fieldset>}
        {places.length > 0 && <Field id="f-near" label="Близо до" hint="Разстоянието е по права линия от средата на квартала."><select id="f-near" className="in" value={d.near ?? ''} onChange={(e) => set({ near: e.target.value || undefined, sort: e.target.value ? 'near' : undefined })}><option value="">Все едно</option>{places.map((p) => <option key={p.name}>{p.name}</option>)}</select></Field>}
        <div className="switches"><Switch checked={!!d.pets} onChange={(pets) => set({ pets })}>Имам домашен любимец</Switch><Switch checked={!!d.registration} onChange={(registration) => set({ registration })}>Трябва ми адресна регистрация</Switch><Switch checked={!!d.students} onChange={(students) => set({ students })}>Студент съм</Switch></div>
        <fieldset className="field"><legend className="label">Обзавеждане</legend><div className="pick">{([['', 'Все едно'], ['full', 'Обзаведено'], ['none', FURNISHED.none]] as const).map(([k, t]) => <label key={k}><input type="radio" name="furn" checked={(d.furnished ?? '') === k} onChange={() => set({ furnished: k || undefined })} /><span>{t}</span></label>)}</div></fieldset>
        <fieldset className="field"><legend className="label">Да има</legend><PickMany label="Екстри" options={PERK_KEYS.map((k) => [k, PERKS[k]] as const)} value={d.perks ?? []} onChange={(perks) => set({ perks })} /></fieldset>
        <Field id="f-free" label="Свободна най-късно до"><input id="f-free" type="date" className="in" value={d.freeBy ?? ''} onChange={(e) => set({ freeBy: e.target.value || undefined })} /></Field>
      </div>
    </Sheet>
  )
}
