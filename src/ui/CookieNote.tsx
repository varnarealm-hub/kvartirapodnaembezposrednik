import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from './icons'

const KEY = 'vhodb-biskvitki'

/**
 * Бележката за бисквитките. Следящи нямаме, затова не иска съгласие, а само казва какво пазим.
 * Появява се след първото рисуване: готовите страници за Google са без нея.
 */
export function CookieNote() {
  const [on, setOn] = useState(false)
  useEffect(() => { try { if (!localStorage.getItem(KEY)) { const t = setTimeout(() => setOn(true), 900); return () => clearTimeout(t) } } catch { /* без памет не питаме на всяка страница */ } }, [])
  if (!on) return null
  const ok = () => { setOn(false); try { localStorage.setItem(KEY, new Date().toISOString().slice(0, 10)) } catch { /* без памет */ } }
  return (
    <section className="cookienote no-print" aria-label="Бисквитки">
      <svg viewBox="0 0 64 64" width="58" height="58" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#e9b46a" /><path d="M34 4.8A27.3 27.3 0 0 1 59.2 30c-4.800 1.400-9-1.600-9.200-6.200-4.600.4-8.400-3-8.200-7.600-4.800-.8-8.200-5.800-7.800-11.400Z" fill="var(--bg)" /><circle cx="21" cy="24" r="4" fill="#6b3b1f" /><circle cx="29" cy="42" r="4.5" fill="#6b3b1f" /><circle cx="17" cy="38" r="3" fill="#6b3b1f" /><circle cx="42" cy="47" r="3" fill="#6b3b1f" /></svg>
      <div><h2>Бисквитки има само при бабите</h2>
        <p>Не те следим и няма реклами. В браузъра ти пазим само нужното: входа ти, черновата и лампата.</p>
        <div className="row"><button type="button" className="btn sm" onClick={ok}>Добре</button><Link className="btn sm quiet" to="/biskvitki" onClick={ok}>Виж кои са</Link></div></div>
      <button type="button" className="icon-btn" aria-label="Затвори" onClick={ok}><Icon name="close" /></button>
    </section>
  )
}
