import type { CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router'
import { find } from '../api/source'
import type { Listing } from '../api/types'
import { BIG, CITIES, REST, nearby, type City } from '../data/cities'
import { NOTES } from '../data/gradove'
import { DISTRICT_RENTS, RENTS, cheapest, roomRent, twoRoom } from '../data/naemi'
import { TIPS } from '../data/saveti'
import { eur, pl } from '../lib/format'
import { cityPath, queryPath } from '../lib/slug'
import { placesHead } from '../seo'
import { useLoad } from '../state'
import { useHead } from '../ui/head'
import { Answers, PageHead, TipCard } from '../ui/page'
import { SearchBox } from '../ui/SearchBox'
import { RentsNote } from '../ui/RentsNote'

const dec = (v: number) => String(v).replace('.', ',')

/** Всички градове: пощенските кутии на входа */
export function Places() {
  useHead(placesHead())
  const { data } = useLoad(() => find({}).catch(() => [] as Listing[]), [])
  const n = (c: City) => (data ?? []).filter((l) => l.city === c.name).length
  const letters = [...new Set(REST.map((c) => c.name[0]!))]
  return (
    <>
      <PageHead patch="nebe" art="kutiya" title="Квартири без посредник в цялата страна" lead={`${CITIES.length} града, един вход. Избери кутия или напиши с думи какво търсиш.`}><SearchBox /></PageHead>
      <section className="wrap band tight stack" style={{ '--g': '30px' } as CSSProperties}>
        <h2>Големите градове</h2>
        <ul className="boxes">{BIG.map((c) => { const k = n(c); return <li key={c.slug}><Link to={cityPath(c.slug)} className="box"><i className="slot" /><b className="x">{c.name}</b><span>{k ? pl(k, 'квартира', 'квартири') : twoRoom(c.name) ? `двустаен около ${eur(twoRoom(c.name)!)}` : 'виж кварталите'}</span></Link></li> })}</ul>
        <h2>Още {REST.length} града</h2>
        <div className="abc">{letters.map((L) => <section key={L}><h3 className="x" aria-label={`Градове с ${L}`}>{L}</h3><ul>{REST.filter((c) => c.name[0] === L).map((c) => <li key={c.slug}><Link to={cityPath(c.slug)}>{c.name}</Link>{n(c) > 0 && <i className="cnt num">{n(c)}</i>}</li>)}</ul></section>)}</div>
        <p className="soft">Градът ти го няма? <Link className="link" to="/kontakti">Кажи ни</Link> и ще сложим кутия и за него.</p>
      </section>
      <section className="band tight"><div className="wrap faq-in"><h2>Какво значи без посредник</h2><Answers list={[
        ['Кой пуска обявите тук?', 'Собственикът на жилището или човек, упълномощен от него. Наемател може да пусне стая, ако има право да я преотдаде. Агенциите нямат място тук, дори без комисион.'],
        ['Колко струва?', <p key="k">Нищо. Обявата е безплатна, звъненето е безплатно, комисион няма нито за наемателя, нито за собственика. Целият път е в <Link to="/kak-raboti">как работи</Link>.</p>],
        ['Какво плащам първия ден?', 'Първия наем и депозита, обикновено общо два наема. През агенция към тях се добавя и комисион.'],
        ['Как да разбера, че е собственикът?', 'Под всяка обява пише дали наематели са потвърдили собственика след оглед. Преди подпис поискай да видиш документ за собственост и лична карта.'],
        ['Има ли още въпроси?', <p key="v">Питали са ни за капаро, кучета, телефони и брокери. Отговорите са във <Link to="/faq">въпроси и отговори</Link>, а кои сме, пише в <Link to="/za-nas">за нас</Link>.</p>],
      ]} /></div></section>
    </>
  )
}

/**
 * Квартал: връзка става, щом в него светне нещо. Дотогава е копче. Така човекът пак стига до него, за да си запази
 * търсенето, а Google не обикаля стотици празни страници вместо истинските.
 */
function Quarter({ city, name, n, two }: { city: string; name: string; n: number; two?: number }) {
  const nav = useNavigate()
  const to = queryPath({ city, districts: [name] })
  const inside = <>{name}{n > 0 ? <i className="cnt num">{n}</i> : two ? <span className="soft num">{eur(two)}</span> : null}</>
  return n > 0 ? <Link className="chip" to={to}>{inside}</Link> : <button type="button" className="chip" onClick={() => void nav(to)}>{inside}</button>
}

/** Под обявите за града: колко струва, къде да гледаш, какво да питаш и кой е наблизо */
export function CityGuide({ city, list }: { city: City; list: Listing[] }) {
  const note = NOTES[city.slug]
  const r = RENTS[city.name]
  const two = twoRoom(city.name)
  const near = nearby(city, 6)
  const ref = r ? null : nearby(city, 80).find((x) => RENTS[x.c.name])!
  const refTwo = ref ? twoRoom(ref.c.name)! : undefined
  const inCity = `${city.prep} ${city.name}`
  const reg = note?.office ?? `Община ${city.name}`
  const hall = city.slug === 'sofia' ? 'Столична община' : city.slug === 'dobrich' ? 'Община град Добрич' : `Община ${city.name}`
  const own = TIPS.filter((t) => t.city === city.slug)
  const uni = note?.study?.length ? 'kvartira-za-studenti' : 'ot-ogled-do-dogovor'
  const tips = [...own, ...TIPS.filter((t) => [uni, 'ogled-na-kvartira', 'skriti-taksi-i-komisioni', 'izmami-s-kvartiri'].includes(t.slug))].slice(0, 4)
  const live = list.length
  const cheap = cheapest(city.name)
  const prices = DISTRICT_RENTS[city.name]
  const room = roomRent(city.name)
  // по-евтин съсед: поне половин евро на квадрат разлика и до 60 км, за да има смисъл да пътуваш
  const cheaper = r && nearby(city, 80).find((x) => x.km <= 60 && RENTS[x.c.name] && RENTS[x.c.name]!.m2 <= r.m2 - 0.5)
  return (
    <div className="cityguide stack" style={{ '--g': 'clamp(36px, 5vw, 64px)' } as CSSProperties}>
      <section className="cg-money">
        <div className="stack" style={{ '--g': '12px' } as CSSProperties}><h2>Колко струва квартира под наем {inCity}</h2>
          {r ? <p>Обичайният наем {inCity} е {dec(r.m2)} € на квадрат. {r.two ? `Двустаен се дава най-често за ${eur(r.two)}` : `Двустаен от 60 м² излиза около ${eur(two!)}`}{r.one ? `, едностаен за ${eur(r.one)}` : ''}{r.three ? `, тристаен за ${eur(r.three)}` : ''}.</p>
            : <p>За {city.name} още няма достатъчно обяви, за да дадем честно средно число. За сравнение, {ref!.c.prep} {ref!.c.name}, на {ref!.km} км по права линия, е {dec(RENTS[ref!.c.name]!.m2)} € на квадрат, тоест двустаен за около {eur(refTwo!)}.</p>}
          <p>Първия ден без посредник даваш наем и депозит{two ? `: за такъв двустаен около ${eur(two * 2)}` : ''}. Комисион няма. {r && <Link className="link" to="/naemi">Виж другите градове</Link>}</p></div>
        {r && <ul className="cg-nums">{r.one && <li><span>Едностаен</span><b className="x num">{eur(r.one)}</b></li>}<li className="on"><span>Двустаен</span><b className="x num">{eur(two!)}</b></li>{r.three && <li><span>Тристаен</span><b className="x num">{eur(r.three)}</b></li>}<li><span>На квадрат</span><b className="x num">{dec(r.m2)}{'\u00a0'}€</b></li></ul>}
      </section>
      <section className="cg-where"><div className="stack" style={{ '--g': '12px' } as CSSProperties}><h2>Къде да търсиш {inCity}</h2>{note && <p>{note.about}</p>}{note?.study && <p className="soft">Тук учат в: {note.study.join(', ')}.</p>}
        {city.districts.length > 2 && <ul className="row perks">{city.districts.map((d) => <li key={d.name}><Quarter city={city.name} name={d.name} n={list.filter((l) => l.district === d.name).length} two={prices?.find((x) => x[0] === d.name)?.[1]} /></li>)}</ul>}
        {prices && <p className="soft small">Числото до квартала е обичайният наем за двустаен там.</p>}</div>
        {note && <aside className="brief"><p className="hand">Съседът казва</p><p>{note.tip}</p></aside>}</section>
      <section className="faq-in"><h2>Питат ни за {city.name}</h2><Answers list={[
        [`Има ли квартири от собственик ${inCity}?`, live ? `Да, сега ${live === 1 ? 'свети един прозорец' : `светят ${live} прозореца`}. Всички обяви при нас са от собственици и комисион няма.` : `Щом собственик пусне обява, тя излиза на тази страница. Запази търсенето и ще я видиш първи. Агенции при нас не пускат, затова понякога е тихо, но е истинско.`],
        ...(r && (cheap || cheaper || r.one) ? [[`Къде са евтините квартири ${inCity}?`, <p key="c">{cheap ? <>По обявите двустаен излиза най-евтино в кварталите {cheap.map(([d, v, , as], i) => <span key={d}>{i ? (i === cheap.length - 1 ? ' и ' : ', ') : ''}{as ?? d} (около {eur(v)})</span>)}. {own[0] && <>Всички са в <Link to={`/saveti/${own[0].slug}`}>статията за кварталите</Link>. </>}</> : r.one ? <>Едностаен се дава за около {eur(r.one)}, а стая излиза още по-малко. </> : null}{cheaper && <>Наблизо е по-евтино {cheaper.c.prep} <Link to={cityPath(cheaper.c.slug)}>{cheaper.c.name}</Link>, на {cheaper.km} км: {dec(RENTS[cheaper.c.name]!.m2)} € на квадрат срещу {dec(r.m2)} € тук.</>}</p>] as const] : []),
        ...(room ? [[`Колко струва стая под наем ${inCity}?`, <p key="s">Най-лесно се смята през тристаен: {eur(r!.three!)}, разделени на трима, са около {eur(room)} на човек, без сметките.{r!.one ? ` Цяло едностайно е около ${eur(r!.one)}.` : ''} Как се делят наемът и сметките, е в <Link to="/saveti/staya-i-sakvartiranti">стая под наем и съквартиранти</Link>.</p>] as const] : []),
        [`Може ли квартира без депозит ${inCity}?`, <p key="d">Може, ако собственикът е съгласен. Законът не го задължава да иска депозит, но обичайно е един наем{two ? `, тук около ${eur(two)} за двустаен` : ''}. Ако нямаш толкова наведнъж, предложи две вноски или по-дълъг срок. Повече има в <Link to="/saveti/depozit-pri-naem">депозит при наем</Link>.</p>],
        ...(r ? [[`Как се кандидатства за общинско жилище ${inCity}?`, <p key="ob">Условията ги пише общинският съвет в наредба, а списъкът се прави наново всяка година. Намери наредбата в сайта на {hall} и питай там за общински жилища. Кой обикновено има право и какво се носи, е в <Link to="/saveti/obshtinsko-zhilishte">общинско жилище</Link>.</p>] as const] : []),
        [`Къде се прави адресна регистрация ${inCity}?`, <p key="r">Настоящият адрес се заявява в {reg}, в срок 30 дни след преместването. Носиш лична карта, договора за наем и съгласие на собственика. Подробно е в <Link to="/saveti/adresna-registratsia-pod-naem">адресна регистрация под наем</Link>.</p>],
        [`Даваш квартира ${inCity}. Откъде да започнеш?`, <p key="o">{r ? `Сметни цената по площ: около ${dec(r.m2)} € на квадрат е обичайното. ` : ''}Снимай на дневна светлина и <Link to="/pusni">пусни обява</Link>. Безплатна е, а телефонът ти не се вижда, докато не отвориш на човека. Какво още получаваш, е в <Link to="/za-hazyai">за хазяи</Link>.</p>],
      ]} /></section>
      <section className="stack" style={{ '--g': '18px' } as CSSProperties}><h2 className="h3">Преди да тръгнеш на оглед</h2><div className="tipgrid four">{tips.map((t) => <TipCard key={t.slug} t={t} />)}</div></section>
      <nav aria-label="Наблизо" className="stack" style={{ '--g': '10px' } as CSSProperties}><h2 className="label">Квартири под наем наблизо</h2><ul className="row perks">{near.map(({ c, km }) => <li key={c.slug}><Link className="chip" to={cityPath(c.slug)}>{c.name}<span className="soft num">{km} км{twoRoom(c.name) ? `, ${eur(twoRoom(c.name)!)}` : ''}</span></Link></li>)}<li><Link className="chip" to="/kvartiri-bez-posrednik">Всички градове</Link></li></ul>{near.some((x) => twoRoom(x.c.name)) && <p className="soft small">Километрите са по права линия, а сумата е обичайният наем за двустаен.</p>}</nav>
      {r && <RentsNote />}
    </div>
  )
}
