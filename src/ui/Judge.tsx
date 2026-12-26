import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import type { Listing } from '../api/types'
import { BLOCKS, type Block as Why } from '../data/dict'
import { useApp } from '../state'
import { Field, Sheet } from './bits'
import { Icon } from './icons'

/** Домоуправителят може всичко с една обява: да я светне, поправи, спре, отбележи като отдадена, изтрие или да спре целия профил */
export function Judge({ l, done, gone }: { l: Listing; done: () => void; gone?: () => void }) {
  const { oops, toast } = useApp()
  const [ask, setAsk] = useState<'' | 'one' | 'all' | 'drop'>('')
  const [more, setMore] = useState(false)
  const run = (p: Promise<unknown>, t: string, then = done) => { setMore(false); setAsk(''); return p.then(() => { toast(t); then() }, oops) }
  const shown = l.status === 'active' && l.review === 'ok'
  const stop = (why: string) => void (ask === 'all' ? run(api.ban(l.owner_id, true, why), `Профилът на ${l.owner.name} е спрян.`)
    : ask === 'drop' ? run(api.dropHome(l.id, why), 'Обявата е изтрита.', gone ?? done) : run(api.review(l.id, 'blocked', why), 'Обявата е спряна.'))
  return (
    <div className="row">
      {!shown && <button type="button" className="btn sm quiet" onClick={() => void run(api.setHome(l.id, 'active'), 'Обявата свети.')}><Icon name="lamp" />Светни я</button>}
      {l.review !== 'blocked' && <button type="button" className="btn sm quiet" onClick={() => setAsk('one')}>Спри я</button>}
      <Link className="btn sm quiet" to={`/pusni/${l.id}`}><Icon name="pencil" />Поправи</Link>
      <button type="button" className="btn sm quiet" aria-haspopup="dialog" onClick={() => setMore(true)}>Още</button>
      {more && <Sheet title={`${l.code}, ${l.district}`} onClose={() => setMore(false)}>
        <div className="actlist">
          <Link to={`/o/${l.code}`}><Icon name="eye" />Отвори обявата</Link>
          {l.status !== 'rented' && <button type="button" onClick={() => void run(api.setHome(l.id, 'rented'), 'Отбелязана е като отдадена.')}><Icon name="key" />Вече е отдадена</button>}
          <Link to={`/domoupravitel?t=hora&chovek=${l.owner_id}`} onClick={() => setMore(false)}><Icon name="user" />Собственикът: {l.owner.name}</Link>
          <button type="button" onClick={() => { setMore(false); setAsk('all') }}><Icon name="close" />Спри целия профил</button>
          <button type="button" onClick={() => { setMore(false); setAsk('drop') }}><Icon name="trash" />Изтрий обявата завинаги</button>
        </div></Sheet>}
      {ask && <StopSheet title={ask === 'all' ? `Спиране на профила на ${l.owner.name}` : ask === 'drop' ? 'Изтриване на обявата' : 'Спиране на обявата'} button={ask === 'all' ? 'Спри профила' : ask === 'drop' ? 'Изтрий завинаги' : 'Спри обявата'} onClose={() => setAsk('')} onStop={stop} />}
    </div>
  )
}

/** Който спира, казва защо. Собственикът получава причината дословно, по пощата и в профила си. */
export function StopSheet({ title, button, onClose, onStop }: { title: string; button: string; onClose: () => void; onStop: (why: string) => void }) {
  const [k, setK] = useState<Why>('broker')
  const [note, setNote] = useState('')
  const need = (k === 'illegal' || k === 'other') && note.trim().length < 10
  return (
    <Sheet title={title} onClose={onClose} foot={<button type="button" className="btn lg wide" disabled={need} onClick={() => onStop([BLOCKS[k], note.trim()].filter(Boolean).join(' '))}>{button}</button>}>
      <div className="stack"><p>Човекът ще получи точно тази причина и как да възрази.</p>
        <div className="radio-list" role="radiogroup" aria-label="Причина">{(Object.keys(BLOCKS) as Why[]).map((x) => <label key={x}><input type="radio" name="why" checked={k === x} onChange={() => setK(x)} /><span>{BLOCKS[x]}</span></label>)}</div>
        <Field id="stop-note" label="Какво точно" hint={k === 'illegal' ? 'Напиши кой закон нарушава и с какво.' : k === 'other' ? 'Напиши кое правило не е спазено.' : 'По желание. Не пиши кой е подал сигнала.'}><textarea id="stop-note" className="in" maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
    </Sheet>
  )
}
