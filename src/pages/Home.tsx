import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { find } from '../api/source'
import type { Listing } from '../api/types'
import { grannies } from '../art/ground'
import { BIG, CITIES } from '../data/cities'
import { QA } from '../data/faq'
import { twoRoom } from '../data/naemi'
import { tipBySlug } from '../data/saveti'
import { COMMISSION_NOTE } from '../data/dict'
import { CITY_M2, CITY_M2_NOTE } from '../lib/cost'
import { eur, pl } from '../lib/format'
import { PLACE, cityPath, queryPath } from '../lib/slug'
import { useLoad } from '../state'
import { buzz } from '../ui/bits'
import { Facade, useWatchfulEyes } from '../ui/Facade'
import { Icon } from '../ui/icons'
import { ListingCard } from '../ui/ListingCard'
import { SearchBox } from '../ui/SearchBox'
import { Mark } from '../brand/Logo'
import { Answers, Art, TipCard } from '../ui/page'
import { later } from '../lib/ready'

const Flyer = later(() => import('./SampleFlyer').then((m) => m.SampleFlyer))
/** Афишът носи и кода за телефон, затова се тегли чак когато човекът стигне до него */
export function SampleFlyer({ l }: { l?: Listing }) {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => { const o = new IntersectionObserver((x) => { if (x.some((e) => e.isIntersecting)) { setNear(true); o.disconnect() } }, { rootMargin: '600px' }); if (ref.current) o.observe(ref.current); return () => o.disconnect() }, [])
  const hold = <div className="flyerhold" ref={ref} />
  return near ? <Suspense fallback={hold}><Flyer l={l} /></Suspense> : hold
}

const QUICK = ['varna', 'sofia', 'plovdiv', 'burgas'].map((x) => BIG.find((c) => c.slug === x)!)

export function Home() {
  const { hash } = useLocation()
  const { data } = useLoad(() => find({}).catch(() => []), [])
  const list = data ?? []
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView() }, [hash])
  return (
    <>
      <Hero list={list} />
      {list.length > 0 && <Fresh list={list} />}
      <Doors />
      <How />
      <Babi />
      <Towns />
      <Owners sample={list.find((l) => l.city === 'Варна') ?? list[0]} />
      <Papers />
      <Tips />
      <Faq />
    </>
  )
}

/**
 * Първият екран: блокът е в една тиха боя и на него свети само каквото се натиска.
 * Копчето „Търси“ и прозорците с истински свободни квартири, нищо друго.
 */
function Hero({ list }: { list: Listing[] }) {
  return (
    <section className="hero tih">
      <div className="hero-say">
        <h1>Квартири без посредник</h1>
        <p className="lead">Направо от хазяина. Комисионът остава в джоба ти.</p>
        <SearchBox big />
        <ul className="hero-towns" aria-label="Градове">{QUICK.map((c) => <li key={c.slug}><Link to={cityPath(c.slug)}>{c.name}</Link></li>)}<li><Link to={PLACE}>Още</Link></li></ul>
      </div>
      <Facade listings={list} baba />
      <p className="hero-hint">{list.length ? <>Жълт прозорец значи свободна квартира. Натисни го.</> : <>Даваш квартира? <Link to="/pusni">Светни първия прозорец</Link></>}</p>
    </section>
  )
}

/** Вход А срещу вход Б: етажите са парите, които даваш първия ден */
export function Doors() {
  const [rent, setRent] = useState(520)
  const h = (v: number) => 62 + (v / 1500) * 72
  return (
    <section className="doors" aria-labelledby="doors-h">
      <div className="wrap doors-top"><h2 id="doors-h">Два входа към една и съща квартира</h2>
        <div className="field doors-range"><label htmlFor="rent">При наем <b className="num">{eur(rent)}</b> на месец</label><input id="rent" type="range" min={200} max={1500} step={10} value={rent} onChange={(e) => setRent(Number(e.target.value))} /></div></div>
      <div className="doors-two">
        <div className="door a">
          <div className="tower" style={{ '--n': 3 } as React.CSSProperties}>
            <div className="fl brick" style={{ height: h(rent) }}><span>Комисион за агенцията</span><b className="num">{eur(rent)}</b></div>
            <div className="fl" style={{ height: h(rent) }}><span>Депозит</span><b className="num">{eur(rent)}</b></div>
            <div className="fl" style={{ height: h(rent) }}><span>Първи наем</span><b className="num">{eur(rent)}</b></div>
          </div>
          <div className="door-name"><b className="x">Вход А</b><p>През агенция. Първия ден даваш <b className="num">{eur(rent * 3)}</b>.</p></div>
        </div>
        <div className="door b">
          <div className="tower">
            <div className="fl free" style={{ height: h(rent) }}><span>Тези остават за теб</span><b className="num">{eur(rent)}</b></div>
            <div className="fl" style={{ height: h(rent) }}><span>Депозит</span><b className="num">{eur(rent)}</b></div>
            <div className="fl" style={{ height: h(rent) }}><span>Първи наем</span><b className="num">{eur(rent)}</b></div>
          </div>
          <div className="door-name"><b className="x">Вход Б</b><p>Направо при хазяина. Първия ден даваш <b className="num">{eur(rent * 2)}</b>.</p></div>
        </div>
      </div>
      <p className="wrap small doors-src">{COMMISSION_NOTE}</p>
    </section>
  )
}

const STEPS = [
  { t: 'Звъниш', d: 'Натискаш звънеца на квартирата. Номерът ти не се вижда, а на звънеца чакат най-много десет души.' },
  { t: '„Кой е?“', d: 'Хазяинът чете визитката ти: с какво се занимаваш, колко сте, имаш ли куче. Пишеш я само веднъж.' },
  { t: 'Отварят ти', d: 'Чак тогава виждате телефоните си и точния адрес. Избираш свободен час за оглед и си пишете тук.' },
  { t: 'Нанасяш се', d: 'Договорът и протоколът за ключовете се попълват сами от обявата. Печаташ, подписвате, готово.' },
]
export function How() {
  const [at, setAt] = useState(-1)
  const timers = useRef<number[]>([])
  // звънецът премигва три пъти, когато стигнеш до него, и после чака
  const device = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => { const o = new IntersectionObserver((x) => { if (x.some((e) => e.isIntersecting)) { setSeen(true); o.disconnect() } }, { threshold: 0.6 }); if (device.current) o.observe(device.current); return () => o.disconnect() }, [])
  const run = () => {
    timers.current.forEach(clearTimeout); buzz('ring'); setAt(0)
    timers.current = [setTimeout(() => setAt(1), 1500), setTimeout(() => { setAt(2); buzz('open') }, 4200), setTimeout(() => setAt(3), 6400)] as unknown as number[]
  }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  return (
    <section className="how band" id="kak">
      <div className="wrap how-in">
        <div ref={device} className={'device s' + at + (seen ? ' seen' : '')}>
          <div className="grille" aria-hidden="true" />
          <ul className="plates">
            {['Стоян', 'Мария', 'Галя и Петър', 'сем. Колеви', 'Ели', 'свободен'].map((n, i) => <li key={n}><button type="button" className={i === 1 && at >= 0 && at < 2 ? 'on' : i === 1 ? 'me' : ''} tabIndex={i === 1 ? 0 : -1} onClick={run} aria-label={i === 1 ? 'Звънни на Мария, за да видиш как работи' : n}><span className="hand">{n}</span><i /></button></li>)}
          </ul>
          <div className="says" aria-live="polite">
            {at < 0 && <p>Пробвай. Натисни Мария.</p>}
            {at === 0 && <p>Дзън…</p>}
            {at === 1 && <p><b>Мария:</b> Кой е?<br /><b>Ти:</b> Никол, учителка. Двама сме, с котка.</p>}
            {at >= 2 && <p><b>Мария:</b> Качвай се, четвърти етаж!</p>}
          </div>
          <div className="device-door" aria-hidden="true"><Mark size={92} letter="#2b0e22" door={at >= 2 ? '#ffd62e' : '#6b4f62'} /></div>
        </div>
        <div className="stack" style={{ '--g': '28px' } as React.CSSProperties}>
          <h2>Работи като домофон</h2>
          <ol className="howlist">{STEPS.map((s, i) => <li key={s.t} className={i <= at ? 'on' : ''}><h3>{s.t}</h3><p>{s.d}</p></li>)}</ol>
        </div>
      </div>
    </section>
  )
}

function Fresh({ list }: { list: Listing[] }) {
  const [city, setCity] = useState<string | null>(null)
  const cities = useMemo(() => { const m = new Map<string, number>(); list.forEach((l) => m.set(l.city, (m.get(l.city) ?? 0) + 1)); return CITIES.filter((c) => m.has(c.name)).map((c) => ({ c, n: m.get(c.name)! })) }, [list])
  const shown = list.filter((l) => !city || l.city === city).slice(0, 8)
  const m2 = city ? CITY_M2[city] : undefined
  return (
    <section className="band fresh">
      <div className="wrap stack" style={{ '--g': '28px' } as React.CSSProperties}>
        <div className="row between"><h2>Току-що светнали</h2><Link className="link" to={queryPath(city ? { city } : {})}>Виж всички</Link></div>
        <div className="pick" role="radiogroup" aria-label="Град">
          <label><input type="radio" name="fresh" checked={!city} onChange={() => setCity(null)} /><span>Навсякъде</span></label>
          {cities.map(({ c, n }) => <label key={c.slug}><input type="radio" name="fresh" checked={city === c.name} onChange={() => setCity(c.name)} /><span>{c.name} <i className="cnt num">{n}</i></span></label>)}
        </div>
        <div className="cards">{shown.map((l, i) => <ListingCard key={l.id} l={l} eager={i < 4} />)}</div>
        {m2 && <p className="soft small">Обичайният наем в града е {String(m2).replace('.', ',')} € на квадрат. {CITY_M2_NOTE}.</p>}
      </div>
    </section>
  )
}

export function Babi() {
  const ref = useRef<SVGSVGElement>(null)
  useWatchfulEyes(ref, 1)
  const [all, setAll] = useState(false)
  const C: [string, string][] = [
    ['Комисион не минава', 'Поиска ли някой комисион, платен оглед или капаро преди оглед, обявата не светва.'],
    ['Чужда снимка се вижда', 'Всяка снимка има отпечатък. Ако същата вече стои в обява на друг човек, пише го до нея.'],
    ['Питат кой те е посрещнал', 'След огледа казваш собственик ли беше. Двама кажат ли „брокер“, профилът му спира сам.'],
    ['Един телефон, един човек', 'Втори профил със същия телефон не помага. Пуска ли някой много жилища, гледаме го отблизо.'],
    ['Старите обяви слизат сами', 'Собственикът потвърждава, че е свободна. Мине ли 21 дни без отговор, прозорецът угасва.'],
    ['Твърде евтино е подозрително', 'Под 40% от обичайния наем в града обявата носи предупреждение. Капаро преди оглед не се дава никога.'],
  ]
  return (
    <section className="babi-band" id="babi">
      <div className="wrap babi-in">
        <div className="babi-head"><h2>Бабите пред входа пазят от брокери</h2><p className="lead">Те знаят кой живее тук и кой само се прави. Затова ги направихме система.</p></div>
        <svg ref={ref} className="babi-art" viewBox="-160 -168 320 176" aria-hidden="true" dangerouslySetInnerHTML={{ __html: grannies() }} />
        <div><dl className={'babi-list' + (all ? ' all' : '')}>{C.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
          {!all && <button type="button" className="link babi-more" onClick={() => setAll(true)}>Още три правила</button>}</div>
      </div>
    </section>
  )
}

function Owners({ sample }: { sample?: Listing }) {
  return (
    <section className="owners band">
      <div className="wrap owners-in">
        <div className="stack" style={{ '--g': '22px' } as React.CSSProperties}>
          <h2>Даваш квартира? Телефонът ти няма да загрее</h2>
          <p className="lead">Другаде пускаш обява и първи звънят агенциите. Тук никой не ти вижда номера. Идват визитки, а ти отваряш, на когото искаш.</p>
          <ul className="ticks">
            <li><Icon name="check" />Обявата е безплатна и светва веднага</li>
            <li><Icon name="check" />Имаш готов текст? Слагаш го и формата се попълва сама</li>
            <li><Icon name="check" />Ти слагаш часовете за оглед, хората сами се записват</li>
            <li><Icon name="check" />Подсказваме нормална цена за твоя град</li>
            <li><Icon name="check" />Договор и протокол, готови за печат</li>
            <li><Icon name="check" />Афиш с лентички и QR код за вратата на блока</li>
          </ul>
          <div className="row"><Link to="/pusni" className="btn lg">Пусни обява</Link></div>
        </div>
        <SampleFlyer l={sample} />
      </div>
    </section>
  )
}

const TOWNS = ['varna', 'sofia', 'plovdiv', 'burgas', 'ruse', 'stara-zagora', 'veliko-tarnovo', 'pleven']
/** Градовете с обичайната цена на двустаен */
function Towns() {
  const list = TOWNS.map((s) => BIG.find((c) => c.slug === s)!)
  return (
    <section className="band towns"><div className="wrap stack" style={{ '--g': '26px' } as React.CSSProperties}>
      <div className="row between"><h2>В кой град търсиш</h2><Link className="link" to={PLACE}>Всички {CITIES.length} града</Link></div>
      <ul className="boxes">{list.map((c) => <li key={c.slug}><Link to={cityPath(c.slug)} className="box"><i className="slot" /><b className="x">{c.name}</b><span>двустаен около {eur(twoRoom(c.name) ?? 0)}</span></Link></li>)}</ul>
      <p className="soft small">{CITY_M2_NOTE}. <Link className="link" to="/naemi">Виж всички градове и видове</Link></p>
    </div></section>
  )
}

const PAPERS = [['/dogovor', 'dogovor', 'Договор за наем'], ['/dokumenti/priemo-predavatelen-protokol', 'pero', 'Приемо-предавателен протокол'], ['/dokumenti/predizvestie', 'kalendar', 'Предизвестие'], ['/kalkulatori/danak-naem', 'kalkulator', 'Данък върху наема']] as const
/** Документите вършат работа и на хора, които са намерили квартира другаде */
function Papers() {
  return (
    <section className="band tight papersband"><div className="wrap papers-in">
      <div className="stack" style={{ '--g': '16px' } as React.CSSProperties}><h2>Хартията е на нас</h2><p className="lead">Попълваш, сваляш в Word или PDF и подписвате. Безплатно е и без регистрация, дори да си намерил квартирата другаде.</p><div className="row"><Link to="/dokumenti" className="link">Всички документи</Link></div></div>
      <ul className="paperlist">{PAPERS.map(([to, art, t]) => <li key={to}><Link to={to}><Art name={art} /><b>{t}</b></Link></li>)}</ul>
    </div></section>
  )
}

const PICKS = ['skriti-taksi-i-komisioni', 'ogled-na-kvartira', 'depozit-pri-naem', 'adresna-registratsia-pod-naem']
function Tips() {
  return (
    <section className="band"><div className="wrap stack" style={{ '--g': '26px' } as React.CSSProperties}>
      <div className="row between"><h2>От наръчника</h2><Link className="link" to="/saveti">Всички статии</Link></div>
      <div className="tipgrid four calm">{PICKS.map((s) => tipBySlug(s)).filter((t) => !!t).map((t) => <TipCard key={t.slug} t={t} />)}</div>
    </div></section>
  )
}

const ASK = [...QA.pari.slice(0, 3), QA.naemateli[0]!, QA.hazyai[1]!, QA.naemateli[2]!]
function Faq() {
  return (
    <section className="band docs-more"><div className="wrap faq-in"><div className="stack" style={{ '--g': '14px' } as React.CSSProperties}><h2>Питат ни на стълбите</h2><Link className="link" to="/faq">Всички въпроси</Link></div><Answers list={ASK} /></div></section>
  )
}
