import { useEffect, useState } from 'react'
import { Link } from 'react-router'

const KEY = 'vhodb-biskvitki'

/**
 * Бележката за бисквитките. Следящи нямаме, затова не иска съгласие, а само казва какво пазим.
 * Излиза чак след две-три секунди и е тиха: първо се вижда страницата. Готовите страници за Google са без нея.
 */
export function CookieNote() {
  const [on, setOn] = useState(false)
  useEffect(() => { try { if (!localStorage.getItem(KEY)) { const t = setTimeout(() => setOn(true), 2500); return () => clearTimeout(t) } } catch { /* без памет не питаме на всяка страница */ } }, [])
  if (!on) return null
  const ok = () => { setOn(false); try { localStorage.setItem(KEY, new Date().toISOString().slice(0, 10)) } catch { /* без памет */ } }
  return (
    <section className="cookienote no-print" aria-label="Бисквитки">
      <p><b>Бисквитки има само при бабите.</b> Не те следим. Пазим в браузъра ти само нужното за сайта. <Link className="link" to="/biskvitki" onClick={ok}>Виж какво</Link></p>
      <button type="button" className="btn sm ink" onClick={ok}>Добре</button>
    </section>
  )
}
