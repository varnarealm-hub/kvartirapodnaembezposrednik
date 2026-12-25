import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { demo } from '../api'
import type { Role } from '../api/demo'
import { Logo } from '../brand/Logo'
import { CITIES } from '../data/cities'
import { useApp } from '../state'
import { AuthGate } from './AuthSheet'
import { Face } from './bits'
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
  useEffect(() => { const list = (p: string) => /^\/(tarsi|naem)/.test(p); if (!(list(from.current) && list(pathname))) scrollTo(0, 0); from.current = pathname }, [pathname])
  const tabs: [string, IconName, string, number?][] = [['/tarsi', 'search', 'Търси'], ['/lyubimi', 'heart', 'Любими'], ['/pusni', 'plus', 'Пусни'], ['/domofon', 'intercom', 'Домофон', unread], ['/az', 'user', me ? me.name : 'Вход']]
  const home = pathname === '/'
  return (
    <>
      <a className="skip" href="#main">Към съдържанието</a>
      {demo && <DemoBar />}
      <header className={'top no-print' + (home ? ' on-sky' : '')}>
        <div className="wrap top-in">
          <Link to="/" className="top-logo" aria-label="Вход Б, начало"><Logo height={44} /></Link>
          <nav className="top-nav" aria-label="Главно меню">
            <NavLink to="/tarsi">Търси</NavLink><NavLink to="/dogovor">Договор</NavLink><NavLink to="/lyubimi">Любими{favs.size > 0 && <i className="cnt num">{favs.size}</i>}</NavLink><NavLink to="/domofon">Домофон{unread > 0 && <i className="dot num">{unread}</i>}</NavLink>
            {me?.admin && <NavLink to="/domoupravitel">Домоуправител</NavLink>}
          </nav>
          <div className="top-end">
            <LampSwitch />
            <Link to="/pusni" className="btn sm hide-s">Пусни обява</Link>
            {me ? <Link to="/az" className="top-me" aria-label={`Профил: ${me.name}`}><Face person={me} size={42} /></Link> : <Link to="/az" className="btn sm line">Вход</Link>}
          </div>
        </div>
      </header>
      <main id="main">{children}</main>
      <Footer />
      <nav className="tabs no-print" aria-label="Меню">
        {tabs.map(([to, icon, label, n]) => <NavLink key={to} to={to} className={to === '/pusni' ? 'plus' : undefined}><span className="ti"><Icon name={icon} />{!!n && <i className="dot num">{n}</i>}</span><span className="tl">{label}</span></NavLink>)}
      </nav>
      <AuthGate />
    </>
  )
}

function Footer() {
  return (
    <footer className="foot no-print">
      <div className="wrap foot-in">
        <div className="foot-logo"><Logo height={96} color="#fba9b8" door="#ffd62e" /><p>Квартири направо от хазяина. Без посредник, без комисион.</p></div>
        <nav aria-label="Градове"><h3>Квартири под наем</h3><ul>{CITIES.slice(0, 9).map((c) => <li key={c.slug}><Link to={`/naem/${c.slug}`}>{c.name}</Link></li>)}</ul></nav>
        <nav aria-label="Полезно"><h3>Полезно</h3><ul><li><Link to="/pusni">Пусни обява</Link></li><li><Link to="/dogovor">Договор за наем</Link></li><li><Link to="/#kak">Как работи</Link></li><li><Link to="/#babi">Как пазим от брокери</Link></li></ul></nav>
        <nav aria-label="Правила"><h3>Правила</h3><ul><li><Link to="/usloviya">Общи условия</Link></li><li><Link to="/poveritelnost">Поверителност</Link></li></ul></nav>
      </div>
    </footer>
  )
}
