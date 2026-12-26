import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ASK, FIX, FLAGS } from '../data/dict'
import { Icon } from './icons'

/** Стъпките във формата: цената е втора, текстът трети, снимките четвърти */
const STEP = { price: 1, text: 2, photos: 3 } as const
const LABEL = { price: 'Провери цената', text: 'Поправи текста', photos: 'Смени снимките', write: 'Пиши ни' } as const
type Go = keyof typeof LABEL

/** Какво още пречи на обявата и къде се оправя. Щом го няма, тя светва веднага и никой не чака човек. */
export function Fixes({ l, flags, why, onStep, small }: { l: { id?: string; code: string }; flags: string[]; why?: Record<string, string>; onStep?: (n: number) => void; small?: boolean }) {
  return (
    <ul className={'fixes' + (small ? ' small' : '')}>
      {flags.filter((x) => FIX[x]).map((x) => {
        const { how, go } = FIX[x]!
        const n = go in STEP ? STEP[go as keyof typeof STEP] : null
        const btn = (to: string): ReactNode => <Link className="btn sm quiet" to={to}>{LABEL[go as Go]}</Link>
        return (
          <li key={x}><Icon name="eye" /><div><b>{FLAGS[x]}</b><p>{how(why?.[x])}</p>
            {n !== null ? (onStep ? <button type="button" className="btn sm quiet" onClick={() => onStep(n)}>{LABEL[go as Go]}</button> : l.id && btn(`/pusni/${l.id}?stapka=${n + 1}`)) : go === 'write' ? btn(`/kontakti?za=listing&ot=/o/${l.code}`) : null}</div></li>
        )
      })}
    </ul>
  )
}

export const asksOf = (flags: string[]) => flags.filter((x) => ASK[x])
/** Един въпрос вместо отказ: честният отговаря с едно натискане, а думата му остава записана */
export function Ask({ flags, why, onYes, busy, big, other }: { flags: string[]; why?: Record<string, string>; onYes: () => void; busy?: boolean; big?: boolean; other?: ReactNode }) {
  const size = big ? ' lg' : ' sm'
  return (
    <div className={'stack ask' + (big ? '' : ' note')}>
      {big ? <h1>Жилището твое ли е?</h1> : <b className="h3">Жилището твое ли е?</b>}
      <p className={big ? 'lead' : 'small'}>{asksOf(flags).map((x) => ASK[x]!(why?.[x])).join(' ')} Отговаряш веднъж и обявата свети.</p>
      <div className="row"><button type="button" className={'btn' + size} disabled={busy} onClick={onYes}>Да, мое е</button><button type="button" className={'btn quiet' + size} disabled={busy} onClick={onYes}>Имам пълномощно</button></div>
      {other && <p className="small">{other}</p>}
    </div>
  )
}
