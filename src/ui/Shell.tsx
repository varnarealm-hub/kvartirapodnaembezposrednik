import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { demo } from '../api'
import type { Role } from '../api/demo'
import { Logo } from '../brand/Logo'
import { BIG, CITIES } from '../data/cities'
import { PLACE, cityPath } from '../lib/slug'
import { useApp } from '../state'
import { AuthGate } from './AuthSheet'
import { Face, Sheet } from './bits'
import { CookieNote } from './CookieNote'
import { Icon, type IconName } from './icons'

/** Копчето за стълбищното осветление: денем фасадата е шарена, нощем светят прозорците */
export function LampSwitch() {
  const { night, setNight } = useApp()
  return <button type="button" className={'lampswitch' + (night ? ' on' : '')} aria-pressed={night} aria-label={night ? 'Пусни деня' : 'Пусни нощта'} title="Стълбищно осветление" onClick={() => setNight(!night)}><i /></button>
}

function DemoBar() {
  const { me } = useApp()
  const [role, setRole] = useState<Role>(demo!.role())
  useEffect(() => setRole(demo!.role()), [me])
  const R: [Role, string][] = [['tenant', 'Наемател'], ['owner', 'Собственик'], ['admin', 'Домоуправител']]
  return (
    <div className="demobar no-print"><span>Преглед с измислени обяви. Гледаш като</span>
      <div role="radiogroup" aria-label="Гледаш като">{R.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={role === k} onClick={() => demo!.setRole(k)}>{t}</button>)}</div></div>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { me, unread, favs } = useApp()
  const { pathname } = useLocation()
  // при смяна на филтър адресът се мени, но човекът си остава на същото място в списъка
  const from = useRef(pathname)
  useEffect(() => { const list = (p: string) => /^\/(tarsi|kvartiri-bez-posrednik\/)/.test(p); if (!(list(from.current) && list(pathname))) scrollTo(0, 0); from.current = pathname }, [pathname])
  const tabs: [string, IconName, string, number?][] = [['/tarsi', 'search', 'Търси'], ['/lyubimi', 'heart', 'Любими'], ['/pusni', 'plus', 'Пусни'], ['/domofon', 'intercom', 'Домофон', unread], ['/az', 'user', me ? me.name : 'Вход']]
  const home = pathname === '/'
  const [menu, setMenu] = useState(false)
  useEffect(() => setMenu(false), [pathname])
  return (
    <>
      <a className="skip" href="#main">Към съдържанието</a>
      {demo && <DemoBar />}
      <header className={'top no-print' + (home ? ' on-sky' : '')}>
        <div className="wrap top-in">
          <Link to="/" className="top-logo" aria-label="Вход Б, начало"><Logo height={44} /></Link>
          <nav className="top-nav" aria-label="Главно меню">
            <NavLink to="/tarsi">Търси</NavLink><NavLink to="/saveti">Наръчник</NavLink><NavLink to="/dokumenti">Документи</NavLink><NavLink to="/lyubimi">Любими{favs.size > 0 && <i className="cnt num">{favs.size}</i>}</NavLink><NavLink to="/domofon">Домофон{unread > 0 && <i className="dot num">{unread}</i>}</NavLink>
            {me?.admin && <NavLink to="/domoupravitel">Домоуправител</NavLink>}
          </nav>
          <div className="top-end">
            <LampSwitch />
            <Link to="/pusni" className="btn sm hide-s">Пусни обява</Link>
            <button type="button" className="btn sm line show-s menubtn" aria-haspopup="dialog" onClick={() => setMenu(true)}><Icon name="list" />Меню</button>
            {me ? <Link to="/az" className="top-me" aria-label={`Профил: ${me.name}`}><Face person={me} size={42} /></Link> : <Link to="/az" className="btn sm line hide-s">Вход</Link>}
          </div>
        </div>
      </header>
      <main id="main">{children}</main>
      <Footer />
      <nav className="tabs no-print" aria-label="Меню">
        {tabs.map(([to, icon, label, n]) => <NavLink key={to} to={to} className={to === '/pusni' ? 'plus' : undefined}><span className="ti"><Icon name={icon} />{!!n && <i className="dot num">{n}</i>}</span><span className="tl">{label}</span></NavLink>)}
      </nav>
      {menu && <Sheet title="Къде отиваме" onClose={() => setMenu(false)}><div className="menusheet">{FOOT.map(([t, list]) => <nav key={t} aria-label={t}><h3>{t}</h3><ul>{list.map(([to, x]) => <li key={to}><Link to={to} onClick={() => setMenu(false)}>{x}</Link></li>)}</ul></nav>)}</div></Sheet>}
      <AuthGate />
      <CookieNote />
    </>
  )
}

const FOOT: [string, [string, string][]][] = [
  ['Ако търсиш', [['/tarsi', 'Търси квартира'], [PLACE, 'Всички градове'], ['/naemi', 'Наеми по градове'], ['/saveti/ogled-na-kvartira', 'Списък за оглед'], ['/saveti/kvartira-za-studenti', 'За студенти'], ['/saveti/izmami-s-kvartiri', 'Измами с квартири']]],
  ['Ако даваш', [['/pusni', 'Пусни обява'], ['/za-hazyai', 'За хазяи'], ['/kalkulatori/naem', 'Колко да поискам'], ['/kalkulatori/danak-naem', 'Калкулатор за данък'], ['/saveti/naematel-ne-plashta', 'Наемателят не плаща']]],
  ['Документи', [['/dogovor', 'Договор за наем'], ['/dokumenti/priemo-predavatelen-protokol', 'Протокол'], ['/dokumenti/predizvestie', 'Предизвестие'], ['/dokumenti/aneks', 'Анекс'], ['/dokumenti/razpiska', 'Разписка'], ['/dokumenti/saglasie-adresna-registratsia', 'Съгласие за адрес']]],
  ['Вход Б', [['/kak-raboti', 'Как работи'], ['/saveti', 'Наръчник'], ['/faq', 'Въпроси'], ['/za-nas', 'За нас'], ['/kontakti', 'Контакти']]],
]
const RULES: [string, string][] = [['/pravna-informaciya', 'Правна информация'], ['/obshi-usloviya', 'Общи условия'], ['/politika-za-poveritelnost', 'Поверителност'], ['/biskvitki', 'Бисквитки'], ['/pravila-za-sadarzhanie', 'Правила за обявите'], ['/dostapnost', 'Достъпност']]
function Footer() {
  return (
    <footer className="foot no-print">
      <div className="wrap foot-in">
        <div className="foot-logo"><Link to="/" aria-label="Вход Б, начало"><Logo height={96} color="#fba9b8" door="#ffd62e" /></Link><p>Квартири направо от хазяина. Без посредник, без комисион.</p></div>
        {FOOT.map(([t, list]) => <nav key={t} aria-label={t}><h3>{t}</h3><ul>{list.map(([to, x]) => <li key={to}><Link to={to}>{x}</Link></li>)}</ul></nav>)}
      </div>
      <nav className="wrap foot-towns" aria-label="Градове"><h3>Квартири без посредник</h3><ul>{BIG.map((c) => <li key={c.slug}><Link to={cityPath(c.slug)}>{c.name}</Link></li>)}<li><Link to={PLACE}>Всички {CITIES.length} града</Link></li></ul></nav>
      <nav className="wrap foot-rules" aria-label="Правила"><ul>{RULES.map(([to, x]) => <li key={to}><Link to={to}>{x}</Link></li>)}</ul></nav>
    </footer>
  )
}
