import qrcode from 'qrcode-generator'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { DEMO } from '../api'
import { one } from '../api/source'
import type { Listing } from '../api/types'
import { Logo } from '../brand/Logo'
import { KINDS, PERKS } from '../data/dict'
import { eur, floorText, freeFrom, num } from '../lib/format'
import { listingUrl } from '../lib/slug'
import { useApp, useLoad } from '../state'
import { Icon } from '../ui/icons'
import { Loading, Missing } from './Misc'

/** Краткият адрес, който се чете от листче на вратата. В прегледа истински адрес няма, затова връща null. */
const HOME = (import.meta.env.VITE_SITE_URL || (DEMO ? '' : location.origin + import.meta.env.BASE_URL)).replace(/\/$/, '')
export const shortUrl = (code: string) => (HOME ? `${HOME}/o/${code}` : null)
qrcode.stringToBytes = (s) => [...new TextEncoder().encode(s)]

export function Qr({ text, size, level = 'M' }: { text: string; size?: number; level?: 'L' | 'M' }) {
  const d = useMemo(() => {
    const q = qrcode(0, level); q.addData(text); q.make()
    const k = q.getModuleCount(); let p = ''
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`
    return { p, k }
  }, [text, level])
  return <svg viewBox={`-1 -1 ${d.k + 2} ${d.k + 2}`} width={size} height={size} role="img" aria-label={`QR код към ${text}`} shapeRendering="crispEdges"><rect x="-1" y="-1" width={d.k + 2} height={d.k + 2} fill="#fff" /><path d={d.p} fill="#2b0e22" /></svg>
}

function Paper({ l, tabs = 9, torn = 0, qr = 128 }: { l: Listing; tabs?: number; torn?: number; qr?: number }) {
  const url = shortUrl(l.code) ?? `Вход Б, примерна обява ${l.code}`
  const say = [floorText(l.floor, l.floors), l.perks.includes('elevator') ? 'с асансьор' : null, l.furnished === 'full' ? 'обзаведен' : null].filter(Boolean).join(', ')
  return (
    <div className="flyer">
      <div className="flyer-top">
        <p className="x flyer-h">Давам квартира</p>
        <p className="hand flyer-sub">без посредник, без комисион</p>
      </div>
      <div className="flyer-mid">
        <div>
          <p className="x flyer-kind">{KINDS[l.kind].one}, {l.district}</p>
          <p className="x flyer-price num">{eur(l.price)}<small> на месец</small></p>
          <ul className="hand flyer-facts"><li>{num(l.area)} квадрата</li>{say && <li>{say}</li>}<li>{freeFrom(l.free_from).toLowerCase()}</li>{l.pets !== 'no' && <li>може и с домашен любимец</li>}{l.perks.slice(0, 2).filter((p) => p !== 'elevator').map((p) => <li key={p}>{PERKS[p].toLowerCase()}</li>)}</ul>
        </div>
        <div className="flyer-qr"><Qr text={url} size={qr} /><span className="hand">Сканирай и звънни.<br />{l.owner.name}</span></div>
      </div>
      <div className="flyer-tabs" aria-hidden="true">{Array.from({ length: tabs }, (_, i) => <div key={i} className={i >= tabs - torn ? 'torn' : ''}><span><b>{l.code}</b> вход Б<br />{KINDS[l.kind].one}, {l.district}</span><Qr text={url} level="L" /></div>)}</div>
    </div>
  )
}

export const MiniFlyer = ({ l }: { l: Listing }) => <div className="miniflyer"><i className="tape" /><Paper l={l} tabs={8} torn={2} qr={104} /></div>

export function FlyerPage() {
  const { code = '' } = useParams()
  const { toast } = useApp()
  const { data: l, loading } = useLoad(() => one(code), [code])
  if (loading && !l) return <Loading />
  if (!l) return <Missing />
  const print = () => { if (window.self !== window.top) toast('Печатът работи на истинския сайт, в прегледа е изключен.'); else window.print() }
  return (
    <section className="band flyerpage">
      <div className="wrap flyerpage-in">
        <div className="stack no-print">
          <h1 className="h2">Разлепи я пред блока</h1>
          <p className="lead">Старият начин още работи, само че вече на всяко листче има код. Човекът го сканира и звъни на домофона ти, а не на телефона.</p>
          <div className="row"><button type="button" className="btn lg" onClick={print}><Icon name="print" />Отпечатай</button><Link className="btn line lg" to={listingUrl(l)}>Към обявата</Link></div>
          <p className="small soft">Лист А4, изправен. Срежи по линиите между листчетата.</p>
        </div>
        <div className="a4"><Paper l={l} tabs={9} qr={150} /><div className="a4-logo"><Logo height={30} color="#2b0e22" door="#ffd62e" /></div></div>
      </div>
    </section>
  )
}
