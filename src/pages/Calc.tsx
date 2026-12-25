import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { CITIES, cityByName, nearby } from '../data/cities'
import { KINDS, type Kind } from '../data/dict'
import { RENTS, twoRoom } from '../data/naemi'
import { euro2, rentTax } from '../lib/danak'
import { MONTHS, eur } from '../lib/format'
import { cityPath } from '../lib/slug'
import { rentsHead, staticHead } from '../seo'
import { Field, Pick } from '../ui/bits'
import { CityOptions } from '../ui/CityOptions'
import { useHead } from '../ui/head'
import { Answers, PageHead, ToolCard } from '../ui/page'
import { RentsNote } from '../ui/RentsNote'

const dec = (v: number) => String(v).replace('.', ',')

export function TaxCalc() {
  useHead(staticHead('/kalkulatori/danak-naem'))
  const [rent, setRent] = useState(500)
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(12)
  const [who, setWho] = useState<'chovek' | 'firma'>('chovek')
  const firm = who === 'firma'
  const t = rentTax(rent, from, Math.max(from, to), firm)
  return (
    <>
      <PageHead patch="shamfastak" art="kalkulator" title="Калкулатор за данък наем" lead="Пишеш колко получаваш на месец и виждаш какво се внася, до коя дата и колко ти остава." crumbs={[['Документи и калкулатори', '/dokumenti']]} />
      <section className="wrap calc">
        <div className="stack" style={{ '--g': '22px' } as CSSProperties}>
          <Field id="c-r" label="Наем на месец"><div className="unit"><input id="c-r" className="in" inputMode="numeric" value={rent || ''} onChange={(e) => setRent(Math.min(99999, Number(e.target.value.replace(/\D/g, '')) || 0))} /><span>€</span></div></Field>
          <input type="range" aria-label="Наем на месец" min={100} max={2000} step={10} value={Math.min(2000, Math.max(100, rent))} onChange={(e) => setRent(Number(e.target.value))} />
          <div className="cols2">
            <Field id="c-f" label="Получаваш наем от"><select id="c-f" className="in" value={from} onChange={(e) => setFrom(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Field>
            <Field id="c-t" label="До"><select id="c-t" className="in" value={Math.max(from, to)} onChange={(e) => setTo(Number(e.target.value))}>{MONTHS.map((m, i) => i + 1 >= from && <option key={m} value={i + 1}>{m}</option>)}</select></Field>
          </div>
          <fieldset className="field"><legend className="label">Кой ти плаща наема</legend><Pick name="c-w" label="Кой плаща" options={[['chovek', 'Човек'], ['firma', 'Фирма']] as const} value={who} onChange={setWho} /></fieldset>
          <p className="note">{firm ? 'Фирмата смята данъка, удържа го от наема и го внася вместо теб. За октомври до декември удържа само ако ѝ го поискаш писмено. Ти пак подаваш годишна декларация.' : 'Внасяш го ти, на тримесечия, и в същите срокове подаваш декларация по чл. 55. Последното тримесечие се изравнява с годишната декларация до 30 април.'}</p>
        </div>
        <div className="calc-out">
          <p>Данъкът за годината е</p><p className="x calc-big num">{euro2(t.tax)}</p>
          <p>От {euro2(t.total)} получен наем ти остават <b className="num">{euro2(t.net)}</b>.</p>
          <div className="tablewrap"><table><thead><tr><th scope="col">Наем за</th><th scope="col">Получено</th><th scope="col">Данък</th><th scope="col">{firm ? 'Внася фирмата до' : 'Внасяш до'}</th></tr></thead>
            <tbody>{t.quarters.map((q) => <tr key={q.name}><th scope="row">{q.name}</th><td data-h="Получено" className="num">{euro2(q.rent)}</td><td data-h="Данък" className="num">{euro2(q.tax)}</td><td data-h="Срок">{q.rent ? q.due : 'няма'}</td></tr>)}</tbody></table></div>
          {t.discount > 0 && <p className="small">Ако подадеш декларацията онлайн и доплатиш до 31 март, спестяваш още {euro2(t.discount)}: 5% от последната вноска, стига да нямаш просрочени задължения.</p>}
        </div>
      </section>
      <section className="band tight"><div className="wrap faq-in">
        <div className="stack" style={{ '--g': '16px' } as CSSProperties}><h2>Как се смята</h2><p>Законът признава 10% разходи, без да носиш фактури. Върху останалите 90% се дължи 10% данък. Затова излиза 9% от получения наем, без значение колко е.</p><p>Сметката е за човек, който дава жилище на месец. За фирми, даване по нощувки и хора с намалена работоспособност правилата са други.</p>
          <ToolCard tool={{ to: '/saveti/danak-naem', title: 'Данък върху наема, подробно', text: 'Срокове, декларации и източници.' }} /></div>
        <Answers list={[
          ['Има ли необлагаема сума?', 'Не. Дължи се от първото евро, и за стая, и за един месец.'],
          ['Облагат ли се сметките за ток и вода?', 'Не, ако наемателят ги плаща по реалните фактури и се виждат отделно от наема.'],
          ['Трябва ли да подавам декларация, ако фирмата е внесла данъка?', 'Да. Описваш наема и удържаното в годишната декларация, Приложение № 4.'],
          ['Какво става, ако закъснея?', 'Дължи се лихва за всеки ден. Внеси го веднага, вместо да чакаш писмо.'],
        ]} />
      </div></section>
    </>
  )
}

const AREA: Partial<Record<Kind, number>> = { studio: 40, two: 60, three: 85 }
export function RentCalc() {
  useHead(staticHead('/kalkulatori/naem'))
  const [city, setCity] = useState('Варна')
  const [kind, setKind] = useState<'studio' | 'two' | 'three'>('two')
  const [area, setArea] = useState(60)
  const c = cityByName(city)!
  const own = RENTS[city]
  const ref = own ? c : nearby(c, 80).map((x) => x.c).find((x) => RENTS[x.name])!
  const r = RENTS[ref.name]!
  const mid = Math.round((r.m2 * area) / 5) * 5
  const usual = kind === 'studio' ? r.one : kind === 'two' ? r.two : r.three
  return (
    <>
      <PageHead patch="limon" art="moneti" title="Колко струва наемът в твоя град" lead="За хазяи, които се чудят колко да поискат, и за наематели, които се чудят дали не е много." crumbs={[['Документи и калкулатори', '/dokumenti']]} />
      <section className="wrap calc">
        <div className="stack" style={{ '--g': '22px' } as CSSProperties}>
          <Field id="n-c" label="Град"><select id="n-c" className="in" value={city} onChange={(e) => setCity(e.target.value)}><CityOptions /></select></Field>
          <fieldset className="field"><legend className="label">Жилище</legend><Pick name="n-k" label="Жилище" options={(['studio', 'two', 'three'] as const).map((k) => [k, KINDS[k].one] as const)} value={kind} onChange={(k) => { setKind(k); setArea(AREA[k]!) }} /></fieldset>
          <div className="field"><label htmlFor="n-a">Площ <b className="num">{area} м²</b></label><input id="n-a" type="range" min={20} max={160} step={1} value={area} onChange={(e) => setArea(Number(e.target.value))} /></div>
          {!own && <p className="note">За {city} няма достатъчно обяви, за да дадем честно число. Показваме {ref.name}, най-близкия град с данни.</p>}
        </div>
        <div className="calc-out">
          <p>{KINDS[kind].one} от {area} м² {ref.prep} {ref.name}</p>
          <p className="x calc-big num">{eur(mid)}</p>
          <p>Нормално е между <b className="num">{eur(Math.round((mid * 0.85) / 5) * 5)}</b> и <b className="num">{eur(Math.round((mid * 1.15) / 5) * 5)}</b> според етажа, ремонта и квартала.</p>
          {usual && <p className="small">Най-често обявяваната цена за {KINDS[kind].one.toLowerCase()} в града, без значение от площта, е {eur(usual)}.</p>}
          <p className="small">Под {eur(Math.round((mid * 0.4) / 5) * 5)} е подозрително ниско. Такава обява при нас отива на преглед.</p>
          <div className="row"><Link className="btn" to="/pusni">Пусни обява на тази цена</Link><Link className="btn quiet" to={cityPath(c.slug)}>Виж квартирите {c.prep} {c.name}</Link></div>
        </div>
      </section>
      <section className="wrap band tight"><RentsNote /></section>
    </>
  )
}

export function Rents() {
  useHead(rentsHead())
  const rows = CITIES.filter((c) => RENTS[c.name]).map((c) => ({ c, r: RENTS[c.name]!, two: twoRoom(c.name)! })).sort((a, b) => b.r.m2 - a.r.m2)
  const max = rows[0]!.r.m2
  const low = rows[rows.length - 1]!
  return (
    <>
      <PageHead patch="roza" art="blok" title="Колко струва наемът по градове" lead={`Двустаен в София се търси на около ${eur(twoRoom('София')!)}, а във Велико Търново на около ${eur(twoRoom('Велико Търново')!)}. Ето всички градове, за които има достатъчно обяви.`} crumbs={[['Документи и калкулатори', '/dokumenti']]} />
      <section className="wrap band tight stack" style={{ '--g': '24px' } as CSSProperties}>
        <div className="tablewrap"><table className="rents"><caption className="vh">Обичайни наеми за апартаменти по градове</caption>
          <thead><tr><th scope="col">Град</th><th scope="col">На квадрат</th><th scope="col">Едностаен</th><th scope="col">Двустаен</th><th scope="col">Тристаен</th></tr></thead>
          <tbody>{rows.map(({ c, r, two }) => <tr key={c.slug}><th scope="row"><Link to={cityPath(c.slug)}>{c.name}</Link></th><td data-h="На квадрат"><span className="bar" style={{ '--w': `${(r.m2 / max) * 100}%` } as CSSProperties}><b className="num">{dec(r.m2)}{'\u00a0'}€</b></span></td><td data-h="Едностаен" className="num">{r.one ? eur(r.one) : ''}</td><td data-h="Двустаен" className="num">{r.two ? eur(two) : <span className="soft">около {eur(two)}</span>}</td><td data-h="Тристаен" className="num">{r.three ? eur(r.three) : ''}</td></tr>)}</tbody></table></div>
        <RentsNote /><p className="soft small">С „около“ са градовете, в които няма отделно число за двустаен: взели сме 60 м² по цената на квадрат.</p>
      </section>
      <section className="band tight"><div className="wrap faq-in"><div className="stack" style={{ '--g': '16px' } as CSSProperties}><h2>Какво да правиш с числата</h2><p>Умножи цената на квадрат по площта и ще получиш средата. Добър ремонт, асансьор и метро вдигат, първи етаж и стара дограма свалят.</p><p>Първия ден без посредник са наемът и депозитът, обикновено два наема. През агенция се добавя и комисион.</p><ToolCard tool={{ to: '/kalkulatori/naem', title: 'Сметни за твоето жилище', text: 'Град, стаи и площ.' }} /></div>
        <Answers list={[
          ['Къде наемът е най-нисък?', `От градовете в таблицата най-ниско е в ${low.c.name}: ${dec(low.r.m2)} € на квадрат.`],
          ['Защо в обявите е по-скъпо от тук?', 'Числото е средата: половината обяви са под него, половината над. Първите резултати в сайтовете често са новите и платените, а те са по-скъпи.'],
          ['С колко се сваля от обявената цена?', 'Няма общо правило. По-лесно се сваля, когато жилището стои от месец, когато наемаш за по-дълго или когато можеш да се нанесеш веднага.'],
        ]} /></div></section>
    </>
  )
}
