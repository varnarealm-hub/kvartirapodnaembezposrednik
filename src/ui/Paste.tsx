import { useState } from 'react'
import type { City } from '../data/cities'
import { heard, missing, readAd, type Ready } from '../lib/gotov'
import { Field } from './bits'
import { Icon } from './icons'

const and = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} и ${x.at(-1)}` : (x[0] ?? ''))

/** „Имаш готов текст?“: човекът го слага, а формата се попълва сама. Чете го телефонът му, нищо не излиза от него. */
export function Paste({ city, onRead, onPhotos }: { city?: City; onRead: (r: Ready) => void; onPhotos: () => void }) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState('')
  const [got, setGot] = useState<Ready | null>(null)
  if (got) {
    const said = heard(got.fields), left = missing(got.fields), ready = !left.some((x) => x !== 'етажът')
    return (
      <div className="note stack paste" role="status">
        {said ? <p><b>Попълнихме вместо теб:</b> {said}.</p> : <p><b>Не разбрахме този текст.</b> Попълни стъпките, по-долу са само няколко полета.</p>}
        {said && left.length > 0 && <p>В текста не пише {and(left)}. {left.length === 1 ? 'Допълни го' : 'Допълни ги'} по-долу.</p>}
        {got.fields.price !== undefined && got.fields.deposit === undefined && <p>За депозит не пише нищо, сложихме един наем.</p>}
        <div className="row">{ready && <button type="button" className="btn sm" onClick={onPhotos}>Вярно е, към снимките</button>}<button type="button" className="btn quiet sm" onClick={() => setGot(null)}>{said ? 'Друг текст' : 'Пробвай пак'}</button></div>
      </div>
    )
  }
  if (!open) return <button type="button" className="note paste pasteopen" onClick={() => setOpen(true)}><Icon name="copy" /><span><b>Имаш готов текст?</b> Сложи го и сайтът попълва вместо теб.</span><Icon name="right" /></button>
  return (
    <form className="note stack paste" onSubmit={(e) => { e.preventDefault(); const r = readAd(v, new Date(), city); setGot(r); onRead(r) }}>
      <Field id="p-paste" label="Сложи текста" hint="От друг сайт, от съобщение или от изкуствен интелект."><textarea id="p-paste" className="in" rows={7} autoFocus maxLength={6000} value={v} onChange={(e) => setV(e.target.value)} placeholder="Давам двустаен в Чайка, 62 кв. м, ет. 3 от 8, обзаведен, с климатик. Наем 520 евро, депозит един наем…" /></Field>
      <div className="row"><button className="btn" disabled={v.trim().length < 15}>Попълни вместо мен</button><button type="button" className="btn quiet" onClick={() => setOpen(false)}>Нямам текст</button></div>
    </form>
  )
}
