import { useState } from 'react'
import { api } from '../api'
import type { Listing } from '../api/types'
import { BLOCKS, type Block as Why } from '../data/dict'
import { useApp } from '../state'
import { Field, Sheet } from './bits'
import { Icon } from './icons'

/** Решенията на домоуправителя за една обява: пусни я, спри нея или целия профил */
export function Judge({ l, done }: { l: Listing; done: () => void }) {
  const { oops, toast } = useApp()
  const [stop, setStop] = useState<'' | 'one' | 'all'>('')
  const run = (p: Promise<unknown>, t: string) => p.then(() => { toast(t); done() }, oops)
  const whole = stop === 'all'
  return (
    <div className="row">
      {l.review !== 'ok' && <button type="button" className="btn sm" onClick={() => run(api.review(l.id, 'ok'), 'Обявата е пусната.')}><Icon name="check" />{l.review === 'hold' ? 'Наред е' : 'Пусни я пак'}</button>}
      {l.review !== 'blocked' && <button type="button" className="btn sm quiet" onClick={() => setStop('one')}>Спри обявата</button>}
      <button type="button" className="btn sm quiet" onClick={() => setStop('all')}>Спри профила</button>
      {stop && <StopSheet name={whole ? l.owner.name : null} onClose={() => setStop('')} onStop={(why) => { setStop(''); run(whole ? api.ban(l.owner_id, true, why) : api.review(l.id, 'blocked', why), whole ? `Профилът на ${l.owner.name} е спрян.` : 'Обявата е спряна.') }} />}
    </div>
  )
}

/** Който спира, казва защо. Собственикът получава причината дословно, по пощата и в профила си. */
function StopSheet({ name, onClose, onStop }: { name: string | null; onClose: () => void; onStop: (why: string) => void }) {
  const [k, setK] = useState<Why>('broker')
  const [note, setNote] = useState('')
  const need = (k === 'illegal' || k === 'other') && note.trim().length < 10
  return (
    <Sheet title={name ? `Спиране на профила на ${name}` : 'Спиране на обявата'} onClose={onClose} foot={<button type="button" className="btn lg wide" disabled={need} onClick={() => onStop([BLOCKS[k], note.trim()].filter(Boolean).join(' '))}>{name ? 'Спри профила' : 'Спри обявата'}</button>}>
      <div className="stack"><p>Собственикът ще получи точно тази причина и как да възрази.</p>
        <div className="radio-list" role="radiogroup" aria-label="Причина">{(Object.keys(BLOCKS) as Why[]).map((x) => <label key={x}><input type="radio" name="why" checked={k === x} onChange={() => setK(x)} /><span>{BLOCKS[x]}</span></label>)}</div>
        <Field id="stop-note" label="Какво точно" hint={k === 'illegal' ? 'Напиши кой закон нарушава и с какво.' : k === 'other' ? 'Напиши кое правило не е спазено.' : 'По желание. Не пиши кой е подал сигнала.'}><textarea id="stop-note" className="in" maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
    </Sheet>
  )
}
