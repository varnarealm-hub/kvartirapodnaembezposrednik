import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { find, realOf } from '../api/source'
import type { Listing } from '../api/types'
import { grannies } from '../art/ground'
import { buildExamples } from '../data/examples'
import { CITIES } from '../data/cities'
import { COMMISSION_NOTE } from '../data/dict'
import { CITY_M2, CITY_M2_NOTE } from '../lib/cost'
import { eur, pl } from '../lib/format'
import { queryPath } from '../lib/slug'
import { useLoad } from '../state'
import { buzz } from '../ui/bits'
import { Facade, Roof, Street, useWatchfulEyes } from '../ui/Facade'
import { Icon } from '../ui/icons'
import { ListingCard } from '../ui/ListingCard'
import { SearchBox } from '../ui/SearchBox'
import { Mark } from '../brand/Logo'
import { MiniFlyer } from './Flyer'

const TRY = ['стая до ТУ Варна под 250', 'двустаен в Лозенец с тераса', 'dvustaen plovdiv do 480', 'с куче в Бургас']

export function Home() {
  const { hash } = useLocation()
  const { data } = useLoad(() => find({}).catch(() => buildExamples()), [])
  const list = data ?? []
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView() }, [hash])
  return (
    <>
      <Hero list={list} />
      <Doors />
      <How />
      <Fresh list={list} />
      <Babi />
      <Owners sample={list.find((l) => l.city === 'Варна')} />
      <Faq />
    </>
  )
}

function Hero({ list }: { list: Listing[] }) {
  return (
    <section className="hero">
      <div className="hero-sky" aria-hidden="true"><i className="cloud a" /><i className="cloud b" /><i className="moon" /></div>
      <Roof />
      <div className="hero-block">
        <div className="hero-wall">
          <h1>Квартира направо от хазяина</h1>
          <p className="lead">Без посредник и без комисион. Звъниш, казваш кой си и ти отварят.</p>
          <SearchBox big />
          <ul className="row tryme" aria-label="Примерни търсения">{TRY.map((t) => <li key={t}><Link className="chip" to={`/tarsi?kazano=${encodeURIComponent(t)}`}>{t}</Link></li>)}</ul>
          <p className="hero-hint"><i className="lampdot" />{!list.length ? 'Светнал прозорец значи свободна квартира.' : realOf(list) ? <>Светят {pl(realOf(list), 'прозорец', 'прозореца')}. Всеки е свободна квартира, натисни го.</> : 'Засега светят примерни обяви. Натисни прозорец и виж как работи.'}</p>
        </div>
        <Facade listings={list} />
      </div>
      <Street />
    </section>
  )
}

/** Вход А срещу вход Б: етажите са парите, които даваш първия ден */
function Doors() {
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
function How() {
  const [at, setAt] = useState(-1)
  const timers = useRef<number[]>([])
  const run = () => {
    timers.current.forEach(clearTimeout); buzz('ring'); setAt(0)
    timers.current = [setTimeout(() => setAt(1), 1500), setTimeout(() => { setAt(2); buzz('open') }, 4200), setTimeout(() => setAt(3), 6400)] as unknown as number[]
  }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  return (
    <section className="how band" id="kak">
      <div className="wrap how-in">
        <div className={'device s' + at}>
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
        <div className="row between"><h2>{realOf(list) || !list.length ? 'Току-що светнали' : 'Така изглеждат обявите'}</h2><Link className="link" to={queryPath(city ? { city } : {})}>Виж всички</Link></div>
        <div className="pick" role="radiogroup" aria-label="Град">
          <label><input type="radio" name="fresh" checked={!city} onChange={() => setCity(null)} /><span>Навсякъде</span></label>
          {cities.map(({ c, n }) => <label key={c.slug}><input type="radio" name="fresh" checked={city === c.name} onChange={() => setCity(c.name)} /><span>{c.name} <i className="cnt num">{n}</i></span></label>)}
        </div>
        <div className="cards">{shown.map((l, i) => <ListingCard key={l.id} l={l} eager={i < 4} />)}</div>
        {m2 && <p className="soft small">Средният наем в града е {String(m2).replace('.', ',')} € на квадрат. {CITY_M2_NOTE}.</p>}
      </div>
    </section>
  )
}

function Babi() {
  const ref = useRef<SVGSVGElement>(null)
  useWatchfulEyes(ref, 1)
  const C: [string, string][] = [
    ['Чужда снимка не минава', 'Всяка снимка има отпечатък. Ако същата я има в обявата на друг човек, спираме и питаме.'],
    ['Познават брокера по думите', 'Комисион, платен оглед, „агенция предлага“: такава обява отива на преглед, преди да я видиш.'],
    ['Три обяви на човек', 'Който има повече, показва документ за собственост. Файлът се трие веднага след проверката.'],
    ['Старите обяви слизат сами', 'Собственикът потвърждава, че е свободна. Мине ли 21 дни без отговор, прозорецът угасва.'],
    ['Твърде евтино е подозрително', 'Цена под 40% от средната за града се гледа от човек. Капаро преди оглед не се дава никога.'],
    ['Трима съседи стигат', 'Ако трима души кажат „това е брокер“, обявата се скрива, докато се изясни.'],
  ]
  return (
    <section className="babi-band" id="babi">
      <div className="wrap babi-in">
        <div className="babi-head"><h2>Бабите пред входа пазят от брокери</h2><p className="lead">Те знаят кой живее тук и кой само се прави. Затова ги направихме система.</p></div>
        <svg ref={ref} className="babi-art" viewBox="-160 -168 320 176" aria-hidden="true" dangerouslySetInnerHTML={{ __html: grannies() }} />
        <dl className="babi-list">{C.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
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
            <li><Icon name="check" />Обявата е безплатна и се пуска на шест кратки стъпки</li>
            <li><Icon name="check" />Ти слагаш часовете за оглед, хората сами се записват</li>
            <li><Icon name="check" />Подсказваме нормална цена за твоя град</li>
            <li><Icon name="check" />Договор и протокол, готови за печат</li>
            <li><Icon name="check" />Афиш с лентички и QR код за вратата на блока</li>
          </ul>
          <div className="row"><Link to="/pusni" className="btn lg">Пусни обява</Link></div>
        </div>
        {sample && <MiniFlyer l={sample} />}
      </div>
    </section>
  )
}

function Faq() {
  const Q: [string, string][] = [
    ['Наистина ли няма комисион?', 'Няма. Нито за наемателя, нито за собственика. Сайтът свързва двама души и не взима процент от наема.'],
    ['Как да съм сигурен, че не е брокер?', 'Гледай за табелката „Проверен собственик“: този човек е показал документ за имота. За останалите важат автоматичните проверки. Ако нещо те съмнява, на всяка обява има „Кажи на бабите“.'],
    ['Кога давам капаро?', 'След оглед и с подписан документ в ръка. Ако някой иска пари, преди да си видял квартирата, не плащай и ни кажи.'],
    ['Кой вижда телефона ми?', 'Само човекът, на когото си отворил или който ти е отворил. В обявите телефони няма, а в текста не може да се напише.'],
    ['Какво става с адресната регистрация?', 'Всяка обява казва дали собственикът дава съгласие. Можеш да търсиш само такива, а в договора има готова клауза.'],
  ]
  return (
    <section className="band"><div className="wrap faq-in"><h2>Питат ни на стълбите</h2><div>{Q.map(([q, a]) => <details className="q" key={q}><summary>{q}</summary><div><p>{a}</p></div></details>)}</div></div></section>
  )
}
