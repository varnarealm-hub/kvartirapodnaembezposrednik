import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api'
import { siteInfo } from '../api/source'
import { Board } from '../desk/Board'
import { Case } from '../desk/Case'
import { Homes } from '../desk/Homes'
import { Letters } from '../desk/Letters'
import { LockGate } from '../desk/Lock'
import { Log } from '../desk/Log'
import { People, PersonSheet } from '../desk/People'
import { Rules } from '../desk/Rules'
import { ApiError } from '../api/types'
import { pl } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Loading, Missing, Trouble } from './Misc'

const TABS = [['', 'Табло'], ['obyavi', 'Обяви'], ['hora', 'Хора'], ['pisma', 'Писма'], ['dnevnik', 'Дневник'], ['pravila', 'Правила']] as const

/** Пултът на домоуправителя. Сайтът решава сам, а тук всичко се вижда, сменя и връща. Чуждите разговори не се отварят и оттук. */
export function Admin() {
  const { me, ready } = useApp()
  const on = !!me?.admin
  const [params, setParams] = useSearchParams()
  const [tick, setTick] = useState(0)
  const o = useLoad(async () => (on ? await api.overview() : null), [on, tick])
  const site = useLoad(() => siteInfo(), [])
  // копчето от писмото отваря само тази обява и работи и без вход
  const key = params.get('klyuch')
  if (key) return <Case k={key} letter />
  if (!ready) return <div className="wrap band"><Loading /></div>
  if (!on) return <Missing />
  // домоуправител, на когото базата отказва: включил е втори ключ и още не го е показал
  if (o.error instanceof ApiError && o.error.code === 'not_admin') return <LockGate onOpen={() => setTick((x) => x + 1)} />
  const one = params.get('reshi')
  if (one) return <Case k={one} />
  const t = params.get('t') ?? ''
  const who = params.get('chovek')
  const again = () => setTick((x) => x + 1)
  const go = (x: { t?: string; chovek?: string | null }) => { const p = new URLSearchParams(params); for (const [k, v] of Object.entries(x)) if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }) }
  const person = (id: string) => go({ chovek: id })
  // човек трябва само за писмата, а при ръчен режим и за обявите, които чакат
  const wait = o.data ? o.data.letters + o.data.hold + o.data.proofs : 0
  const parts = o.data ? [o.data.letters && pl(o.data.letters, 'писмо', 'писма'), o.data.hold && pl(o.data.hold, 'обява', 'обяви'), o.data.proofs && pl(o.data.proofs, 'документ', 'документа')].filter(Boolean) : []
  return (
    <section className="band admin"><div className="wrap stack" style={{ '--g': '30px' } as React.CSSProperties}>
      <header className="stack" style={{ '--g': '8px' } as React.CSSProperties}><h1 className="h2">Домоуправител</h1>
        <p className="lead">{!o.data ? 'Гледаме какво има…' : wait ? <>Чакат те {parts.join(' и ')}. <Link className="link" to={`/domoupravitel?t=${o.data.letters || o.data.proofs ? 'pisma' : 'obyavi'}`}>Виж</Link></> : 'Сайтът се грижи сам. Нищо не те чака.'}</p></header>
      <nav className="deskbar" aria-label="Части на пулта">{TABS.map(([k, name]) => <Link key={k} to={`/domoupravitel${k ? `?t=${k}` : ''}`} replace aria-current={t === k ? 'page' : undefined}>{name}{k === 'pisma' && !!o.data?.letters && <i className="dot num">{o.data.letters}</i>}</Link>)}</nav>
      {t === 'obyavi' ? (o.data ? <Homes onPerson={person} onDone={again} hold={o.data.hold} /> : <Loading />) : t === 'hora' ? <People onPerson={person} tick={tick} /> : t === 'pisma' ? <Letters onPerson={person} onDone={again} proofsOn={!!site.data?.proofs} /> : t === 'dnevnik' ? <Log onPerson={person} /> : t === 'pravila' ? <Rules onDone={again} />
        : o.error ? <Trouble onRetry={o.reload} /> : o.data ? <Board o={o.data} onPerson={person} onDone={again} /> : <Loading />}
      {who && <PersonSheet key={who} id={who} onClose={() => go({ chovek: null })} onPerson={person} onDone={again} />}
    </div></section>
  )
}
