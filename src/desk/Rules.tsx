import { useEffect, useState } from 'react'
import { api } from '../api'
import { siteInfo } from '../api/source'
import type { Rules as R, Site } from '../api/types'
import { useApp, useLoad } from '../state'
import { Field, Pick, Stepper, Switch } from '../ui/bits'
import { Icon } from '../ui/icons'
import { Loading, Trouble } from '../pages/Misc'
import { LockSetup } from './Lock'

type Set = Partial<Omit<R, 'blocklist'>>
/** Правилата, по които сайтът решава сам. Всяка промяна важи веднага и се записва в дневника. */
export function Rules({ onDone }: { onDone: () => void }) {
  const { oops, toast } = useApp()
  const { data: r, error, reload, set } = useLoad(() => api.rules(), [])
  if (error) return <Trouble onRetry={reload} />
  if (!r) return <Loading />
  const save = (s: Set, t = 'Записано. Важи веднага.') => { const was = r; set({ ...r, ...s }); api.saveRules(s).then(() => { toast(t); onDone() }, (e) => { set(was); oops(e) }) }
  const N: [keyof Pick<R, 'max_live' | 'max_year' | 'top_live' | 'top_year' | 'stop_reports' | 'stop_votes'>, string, string, number, number][] = [
    ['max_live', 'Обяви наведнъж без съмнение', r.ask ? 'За следващата първо питаме „Жилището твое ли е?“.' : 'Следващата пак свети, но ти пишем.', 1, 50],
    ['max_year', 'Жилища за година без съмнение', 'Същото, когато един човек пуска различни жилища през годината.', 1, 100],
    ['top_live', 'Обяви наведнъж, най-много', 'Над тях се чака двама наематели да потвърдят собственика.', 1, 200],
    ['top_year', 'Жилища за година, най-много', 'Същото за цялата година.', 1, 200],
    ['stop_reports', 'Сигнали, които спират обява', 'Броят се само различни хора с профил поне от два дни.', 1, 20],
    ['stop_votes', 'Души, които казват „брокер“', 'Толкова спират целия профил. Човекът може да се върне веднъж.', 1, 20],
  ]
  return (
    <div className="stack rules-desk" style={{ '--g': '44px' } as React.CSSProperties}>
      <section className="stack"><h2 className="h3">Автоматиката</h2>
        <Switch checked={r.auto} onChange={(auto) => save({ auto }, auto ? 'Сайтът пак решава сам.' : 'Съмнителните обяви вече чакат теб.')}><b>Сайтът решава сам</b><span className="soft small" style={{ display: 'block' }}>{r.auto ? 'Всеки пуска сам и обявата светва веднага. Връщат се само тези с комисион, с пари преди оглед и от спрени хора' : 'Съмнителните обяви са скрити, докато не ги погледнеш в „Обяви“'}</span></Switch>
        <Switch checked={r.alert} onChange={(alert) => save({ alert }, alert ? 'При съмнение ще ти пишем веднага.' : 'Съмненията остават само в дневника.')}><b>Пиши ми при съмнение за злоупотреба</b><span className="soft small" style={{ display: 'block' }}>Имейл с причината и копче, от което спираш обявата</span></Switch>
        <Switch checked={r.ask} onChange={(ask) => save({ ask }, ask ? 'При съмнение вече първо питаме собственика.' : 'Съмнителните обяви пак светват веднага.')}><b>Първо питай при съмнение</b><span className="soft small" style={{ display: 'block' }}>{r.ask ? 'Собственикът отговаря „Жилището твое ли е?“ и чак тогава обявата свети' : 'По-строго. Включи го, ако брокерите станат много'}</span></Switch>
        <Switch checked={r.open_publish} onChange={(open_publish) => save({ open_publish })}><b>Приемаме нови обяви</b><span className="soft small" style={{ display: 'block' }}>Изключи го, ако нещо се обърка</span></Switch>
        <Switch checked={r.open_ring} onChange={(open_ring) => save({ open_ring })}><b>Може да се звъни</b><span className="soft small" style={{ display: 'block' }}>Старите разговори остават отворени</span></Switch></section>

      <section className="stack"><h2 className="h3">Границите</h2>
        {N.map(([k, t, d, min, max]) => <div key={k} className="row between limit"><div className="grow"><b>{t}</b><p className="soft small">{d}</p></div><Stepper label={t} min={min} max={max} value={r[k]} onChange={(v) => save({ [k]: v })} /></div>)}
        <div className="row between limit"><div className="grow"><b>Подозрително ниска цена</b><p className="soft small">Под този дял от обичайния наем в града обявата носи предупреждение. Не я спира.</p></div><select className="in" aria-label="Подозрително ниска цена" value={String(r.cheap)} onChange={(e) => save({ cheap: Number(e.target.value) })}>{[0, 0.3, 0.4, 0.5, 0.6].map((v) => <option key={v} value={v}>{v ? `под ${v * 100}%` : 'не гледаме'}</option>)}</select></div>
        <p className="soft small">Тези числа ги пише и в „Правила за обявите“ на сайта. Промениш ли ги, текстът там трябва да се смени.</p></section>

      <Blocklist list={r.blocklist} reload={() => { reload(); onDone() }} />

      <section className="stack"><h2 className="h3">Писма до теб</h2>
        <Pick name="mail" label="Кога да ти пишем" options={[['week', 'Отчет веднъж седмично'], ['now', 'За всяко писмо'], ['never', 'Без отчет']]} value={r.mail} onChange={(mail) => save({ mail })} />
        <p className="soft">Отчетът идва в понеделник сутрин. Съмненията за злоупотреба имат свое копче горе. Две писма идват веднага, каквото и да избереш: сигнал за незаконно съдържание и въпрос за лични данни. За тях законът дава срок.</p>
        <div className="row"><button type="button" className="btn sm quiet" onClick={() => api.reportNow().then(() => toast('Отчетът е в домофона ти, а след малко и в пощата.'), oops)}><Icon name="send" />Прати отчета сега</button></div>
        <div className="row between limit"><div className="grow"><b>Писма на ден до всички</b><p className="soft small">Колкото позволява планът в Resend. Каквото не се побере, се вижда на сайта.</p></div><PerDay value={r.per_day} onSave={(per_day) => save({ per_day })} /></div></section>

      <LockSetup />
      <SiteForm />
    </div>
  )
}

function PerDay({ value, onSave }: { value: number; onSave: (v: number) => void }) {
  const [v, setV] = useState(String(value))
  return <form className="row" onSubmit={(e) => { e.preventDefault(); onSave(Number(v.replace(/\D/g, '')) || 0) }}><input className="in num perday" aria-label="Писма на ден" inputMode="numeric" maxLength={7} value={v} onChange={(e) => setV(e.target.value)} />{Number(v) !== value && <button className="btn sm">Запази</button>}</form>
}

function Blocklist({ list, reload }: { list: R['blocklist']; reload: () => void }) {
  const { oops, toast } = useApp()
  const [kind, setKind] = useState<'phone' | 'word'>('phone')
  const [v, setV] = useState(''); const [note, setNote] = useState('')
  return (
    <section className="stack"><h2 className="h3">Забранени телефони и думи</h2>
      <p className="soft">С такъв телефон не може да се пуска обява и да се звъни. Обява с такава дума не светва.</p>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); api.block(kind, v, note).then(() => { toast('Забранено е.'); setV(''); setNote(''); reload() }, oops) }}>
        <Pick name="bk" label="Какво" options={[['phone', 'Телефон'], ['word', 'Дума']]} value={kind} onChange={setKind} />
        <div className="cols2"><Field id="b-v" label={kind === 'phone' ? 'Телефон' : 'Дума или израз'}><input id="b-v" className="in" required value={v} inputMode={kind === 'phone' ? 'tel' : undefined} maxLength={80} placeholder={kind === 'phone' ? '0888 123 456' : 'Имоти Мечта'} onChange={(e) => setV(e.target.value)} /></Field>
          <Field id="b-n" label="Бележка за теб"><input id="b-n" className="in" value={note} maxLength={200} placeholder="По желание" onChange={(e) => setNote(e.target.value)} /></Field></div>
        <button className="btn sm" style={{ justifySelf: 'start' }}>Забрани</button></form>
      {list.length > 0 && <ul className="desklist">{list.map((b) => <li key={b.kind + b.value} className="row between"><span><b>{b.value}</b>{b.note && <span className="soft small"> {b.note}</span>}</span><button type="button" className="btn sm quiet" onClick={() => api.unblock(b.kind, b.value).then(() => { toast('Забраната е махната.'); reload() }, oops)}>Махни</button></li>)}</ul>}
    </section>
  )
}

type Key = 'operator' | 'operator_id' | 'operator_vat' | 'operator_address' | 'operator_email' | 'operator_phone'
function SiteForm() {
  const { oops, toast } = useApp()
  const { data } = useLoad(() => siteInfo(true), [])
  const [s, setS] = useState<Site | null>(null)
  useEffect(() => { if (data) setS(data) }, [data])
  if (!s) return null
  const F: [Key, string, string][] = [['operator', 'Име или фирма', 'Вход Б ЕООД'], ['operator_id', 'ЕИК, ако има', ''], ['operator_address', 'Адрес', ''], ['operator_phone', 'Телефон', ''], ['operator_email', 'Имейл за връзка', ''], ['operator_vat', 'Номер по ДДС, ако има', '']]
  const save = (x: Partial<Site>, t = 'Запазено.') => api.saveSite(x).then(() => { setS({ ...s, ...x }); void siteInfo(true); toast(t) }, oops)
  return (
    <>
      {'notice' in s && <section className="stack"><h2 className="h3">Съобщение до всички</h2>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void save({ notice: s.notice?.trim() || null }, s.notice?.trim() ? 'Съобщението вече се вижда.' : 'Съобщението е махнато.') }}>
          <Field id="s-notice" label="Излиза на всяка страница, докато човек не го затвори" hint={`${(s.notice ?? '').length} от 200 знака. Празно значи, че няма съобщение.`}><textarea id="s-notice" className="in" rows={2} maxLength={200} value={s.notice ?? ''} placeholder="Тази нощ от 2 до 3 ще сменяме крушките. Сайтът може да примигне." onChange={(e) => setS({ ...s, notice: e.target.value })} /></Field>
          <button className="btn sm" style={{ justifySelf: 'start' }}>Запази съобщението</button></form>
        <Switch checked={!!s.proofs} onChange={(proofs) => void save({ proofs })}><b>Приемаме документи за собственост</b><span className="soft small" style={{ display: 'block' }}>Включи го само ако някой ще ги гледа в „Писма“. Иначе собствениците чакат напразно</span></Switch></section>}
      <section className="stack"><h2 className="h3">Данни на сайта</h2><p className="soft">Излизат в правната информация, контактите и поверителността. Законът за електронната търговия ги иска, заедно с телефона. Без тях сайтът не бива да се рекламира.</p>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(Object.fromEntries(F.map(([k]) => [k, s[k]?.trim() || null])) as Partial<Site>) }}>
          <div className="cols2">{F.map(([k, t, ph]) => <Field key={k} id={`s-${k}`} label={t}><input id={`s-${k}`} className="in" value={s[k] ?? ''} placeholder={ph} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></Field>)}</div>
          <button className="btn" style={{ justifySelf: 'start' }}>Запази данните</button></form></section>
    </>
  )
}
