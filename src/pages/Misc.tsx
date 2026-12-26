import { Link, useLocation } from 'react-router'
import { MARK_LETTER, grannies } from '../art/ground'
import { staticHead } from '../seo'
import { useHead } from '../ui/head'

export const Loading = ({ text = 'Асансьорът идва…' }: { text?: string }) => (
  <div className="loading" role="status"><svg viewBox="-4 -4 107 128" width="58" aria-hidden="true"><path d={MARK_LETTER} fill="var(--ink)" /><rect x="34" y="70" width="28" height="50" fill="var(--lamp)" className="loading-door" /></svg><p>{text}</p></div>
)

/** Отдадена обява, сгрешен адрес: казва и на Google, че тук няма какво да се пази */
export function Missing() {
  const { pathname } = useLocation()
  useHead(staticHead(pathname))
  return (
    <section className="band"><div className="wrap missing">
      <svg viewBox="0 0 120 130" width="150" aria-hidden="true"><path d="M8 122V24L40 2h40l32 22v98H80V88H40v34Z" fill="var(--p-beton)" /><rect x="40" y="44" width="40" height="22" fill="var(--bg)" /><path d="M40 122V88h40v34Z" fill="var(--ink2)" /></svg>
      <h1 className="h2">Сбъркал си входа</h1><p className="lead">Тук няма такава страница. Ако си търсил квартира, може вече да е отдадена.</p>
      <div className="row"><Link className="btn lg" to="/tarsi">Виж свободните</Link><Link className="btn lg line" to="/saveti">Наръчник</Link></div>
    </div></section>
  )
}
export const Trouble = ({ onRetry }: { onRetry: () => void }) => (
  <div className="empty"><h2 className="h3">Токът спря</h2><p>Не успяхме да заредим страницата. Провери връзката и опитай пак.</p><button type="button" className="btn" onClick={onRetry}>Опитай пак</button></div>
)
export const SmallBabi = () => <svg viewBox="-150 -160 300 166" width="230" aria-hidden="true" dangerouslySetInnerHTML={{ __html: grannies() }} />
