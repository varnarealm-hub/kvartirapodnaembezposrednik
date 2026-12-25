import { useState } from 'react'
import type { Card } from '../api/types'
import { months, peopleText, day, fromYmd, ymd } from '../lib/format'
import { Field, Stepper, Switch } from './bits'
import { Icon } from './icons'

export const cardReady = (c?: Card | null) => !!c?.work?.trim() && !!c.people

/** „Кой е?“: онова, което всеки хазяин пита първо. Пише се веднъж. */
export function CardForm({ value, onSave, busy, submit = 'Запази' }: { value: Card; onSave: (c: Card) => void; busy?: boolean; submit?: string }) {
  const [c, setC] = useState<Card>({ people: 1, smoker: false, stay_months: 12, ...value })
  const [err, setErr] = useState<Record<string, string>>({})
  const set = (p: Partial<Card>) => { setC((x) => ({ ...x, ...p })); setErr({}) }
  const save = () => {
    const e: Record<string, string> = {}
    if (!c.work?.trim()) e.work = 'Напиши с какво се занимаваш.'
    if (c.phone && !/^\+?[0-9][0-9 ]{5,18}$/.test(c.phone.trim())) e.phone = 'Провери номера. Пример: 0888 123 456'
    setErr(e)
    if (Object.keys(e).length) return
    onSave({ ...c, work: c.work?.trim(), phone: c.phone?.trim() || null, pets: c.pets?.trim() || null, about: c.about?.trim() || null })
  }
  return (
    <form className="stack" style={{ '--g': '20px' } as React.CSSProperties} onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
      <Field id="c-work" label="С какво се занимаваш" error={err.work}><input id="c-work" className="in" value={c.work ?? ''} maxLength={80} onChange={(e) => set({ work: e.target.value })} placeholder="Медицинска сестра" aria-invalid={!!err.work} /></Field>
      <div className="row between"><span className="label">Колко души ще живеете</span><Stepper label="Брой хора" value={c.people ?? 1} min={1} max={12} onChange={(people) => set({ people })} /></div>
      <div className="cols2">
        <Field id="c-in" label="Кога искаш да се нанесеш"><input id="c-in" type="date" className="in" min={ymd(new Date())} value={c.move_in ?? ''} onChange={(e) => set({ move_in: e.target.value || null })} /></Field>
        <Field id="c-stay" label="За колко време"><select id="c-stay" className="in" value={c.stay_months ?? 12} onChange={(e) => set({ stay_months: Number(e.target.value) })}>{[3, 6, 9, 12, 24, 36, 60].map((m) => <option key={m} value={m}>{m === 60 ? 'Над 3 години' : months(m)}</option>)}</select></Field>
      </div>
      <Field id="c-pets" label="Домашен любимец" hint="Остави празно, ако нямаш."><input id="c-pets" className="in" value={c.pets ?? ''} maxLength={60} onChange={(e) => set({ pets: e.target.value })} placeholder="Куче, 9 кг, на 6 години" /></Field>
      <Switch checked={!!c.smoker} onChange={(smoker) => set({ smoker })}><b>Пуша вкъщи</b></Switch>
      <Field id="c-about" label="Няколко думи за теб" hint="Хазяите отварят на хора, не на номера."><textarea id="c-about" className="in" value={c.about ?? ''} maxLength={400} onChange={(e) => set({ about: e.target.value })} placeholder="Местя се от Русе за нова работа. Тих съм, имам колело и много книги." /></Field>
      <Field id="c-phone" label="Телефон" error={err.phone} hint="Вижда го само човекът, на когото отвориш или който ти отвори."><input id="c-phone" className="in" type="tel" inputMode="tel" autoComplete="tel" value={c.phone ?? ''} onChange={(e) => set({ phone: e.target.value })} placeholder="0888 123 456" aria-invalid={!!err.phone} /></Field>
      <button className="btn lg wide" disabled={busy}>{submit}</button>
    </form>
  )
}

/** Визитката, както я вижда собственикът */
export function CardFacts({ card }: { card: Omit<Card, 'phone'> }) {
  return (
    <ul className="cardfacts">
      {card.work && <li><Icon name="user" />{card.work}</li>}
      {card.people && <li><Icon name="home" />{card.people === 1 ? 'Сам човек' : `Ще живеят ${peopleText(card.people)}`}</li>}
      <li><Icon name="paw" />{card.pets || 'Без домашни любимци'}</li>
      {card.move_in && <li><Icon name="calendar" />Нанасяне от {day(fromYmd(card.move_in))}{card.stay_months ? `, за ${months(card.stay_months)}` : ''}</li>}
      {card.smoker != null && <li><Icon name="lamp" />{card.smoker ? 'Пуши вкъщи' : 'Не пуши вкъщи'}</li>}
    </ul>
  )
}
