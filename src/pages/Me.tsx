import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api'
import { ApiError, type Card, type Listing, type MailNews } from '../api/types'
import { FLAGS } from '../data/dict'
import { ago, daysBetween, pl } from '../lib/format'
import { useApp, useLoad } from '../state'
import { Face, Field, Sheet, Switch, buzz } from '../ui/bits'
import { CardForm } from '../ui/CardForm'
import { Icon } from '../ui/icons'
import { ListingRow } from '../ui/ListingCard'
import { NeedMe } from './Domofon'
import { Loading, SmallBabi } from './Misc'
import { SlotEditor } from './Publish'

const STATE: Record<string, [string, string]> = { draft: ['Чернова', 'white'], active: ['Свети', 'lamp'], paused: ['Заспала', ''], rented: ['Отдадена', ''] }

/** Човекът идва от писмото: /az?pismo=…&za=signup. Отваряме с ключа и го махаме от адреса, за да не се разнася. */
function useLetter(onPass: () => void) {
  const [params, setParams] = useSearchParams()
  const { refresh, toast, oops } = useApp()
  const [state, setState] = useState<'' | 'opening' | 'old'>(params.get('pismo') ? 'opening' : '')
  useEffect(() => {
    const token = params.get('pismo'); const kind = params.get('za') ?? 'signup'
    if (!token) return
    setParams({}, { replace: true })
    api.openLetter(token, kind).then(() => { refresh('session'); setState(''); if (kind === 'recovery') onPass(); else toast('Имейлът е потвърден. Вратата е отворена.') }, (e: unknown) => { if (e instanceof ApiError && e.code === 'old_link') return setState('old'); setState(''); oops(e) })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return state
}

/** „Спри тези писма“ води тук: /az?spri=… Работи и без вход, но иска едно натискане, защото скенерите на пощите сами отварят линкове. */
function StopMail({ token, big, onDone }: { token: string; big?: boolean; onDone?: () => void }) {
  const { oops } = useApp()
  const [state, setState] = useState<'' | 'done' | 'bad'>('')
  const only = token.includes('.match.')
  const stop = () => api.stopMail(token).then(() => { setState('done'); onDone?.() }, (e: unknown) => { if (e instanceof ApiError && e.code === 'not_found') setState('bad'); else oops(e) })
  const [title, text] = state === 'done' ? [only ? 'Спряхме писмата за нови квартири' : 'Спряхме вестите по имейл', 'Пускаш ги пак от профила си, когато поискаш.']
    : state === 'bad' ? ['Този линк не работи', 'Влез в профила си и спри писмата от „Настройки“.']
      : only ? ['Да спрем ли писмата за нови квартири?', 'Търсенията ти остават запазени в „Любими“. Звънците и огледите пак ще идват по пощата.']
        : ['Да спрем ли вестите по имейл?', 'Няма да ти пишем, когато някой звънне, отвори ти или си запази оглед. На сайта ще ги виждаш както досега.']
  return (
    <section className={big ? 'stack' : 'note lampy stack'} aria-live="polite">
      {big ? <h1 className="h2">{title}</h1> : <h2 className="h3">{title}</h2>}<p>{text}</p>
      {!state && <div className="row"><button type="button" className="btn" onClick={() => void stop()}>Спри ги</button><Link className="btn quiet" to="/">Остави ги</Link></div>}
      {state === 'bad' && big && <div className="row"><Link className="btn" to="/az" reloadDocument>Влез</Link></div>}
    </section>
  )
}

export function MePage() {
  const { me, ready, toast, oops, refresh, tick } = useApp()
  const card = useLoad(async (): Promise<Card> => (me ? api.card() : {}), [me?.id])
  const mine = useLoad(() => (me ? api.mine() : Promise.resolve([])), [me?.id, tick.rings])
  const [name, setName] = useState('')
  const [bye, setBye] = useState(false)
  const [pass, setPass] = useState(() => api.recovering())
  const letter = useLetter(() => setPass(true))
  const news = useLoad(async () => (me ? api.mailNews() : null), [me?.id])
  const mailOn = (what: keyof MailNews, on: boolean) => { const was = news.data!; news.set({ ...was, [what]: on }); api.setMailNews(what, on).then(() => toast(on ? 'Писмата пак идват.' : 'Спряхме ги.'), (e) => { news.set(was); oops(e) }) }
  const [spri] = useState(() => new URLSearchParams(location.search).get('spri'))
  const [sound, setSound] = useState(() => { try { return localStorage.getItem('vhodb-zvuk') !== 'off' } catch { return true } })
  if (!ready || letter === 'opening') return <div className="wrap band"><Loading /></div>
  if (!me && spri) return <section className="band"><div className="wrap needme"><SmallBabi /><StopMail big token={spri} /></div></section>
  if (!me) return letter === 'old' ? <NeedMe title="Влез във входа" start="in" note="Този линк вече е ползван или е изтекъл. Ако вече си потвърдил имейла си, просто влез. За нова парола натисни „Забравена парола“." /> : <NeedMe title="Влез във входа" />
  const download = async () => {
    try {
      const text = JSON.stringify(await api.exportMe(), null, 2)
      if (window.self !== window.top) { await navigator.clipboard.writeText(text); return toast('Копирахме данните ти.') }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = 'moite-danni-vhod-b.json'; a.click(); URL.revokeObjectURL(a.href)
    } catch (e) { oops(e) }
  }
  return (
    <section className="band"><div className="wrap mepage">
      <div className="stack" style={{ '--g': '44px' } as CSSProperties}>
        <header className="row me-head"><Face person={me} size={76} /><div className="grow"><h1 className="h2">{me.name}</h1><p className="soft">{me.email}{me.owner_checked_at ? '. Проверен собственик' : ''}</p></div><button type="button" className="btn quiet sm" onClick={() => void api.signOut().then(() => refresh('session'))}><Icon name="out" />Излез</button></header>

        {pass && <NewPassword onDone={() => setPass(false)} />}
        {spri && <StopMail token={spri} onDone={news.reload} />}

        <section className="stack"><div className="row between"><h2 className="h3">Моите обяви</h2><Link className="btn sm" to="/pusni"><Icon name="plus" />Нова</Link></div>
          {mine.loading && !mine.data ? <Loading /> : mine.data?.length ? <ul className="stack">{mine.data.map((l) => <Mine key={l.id} l={l} reload={mine.reload} />)}</ul> : <p className="soft">Още нямаш обяви. Пускането е безплатно, на шест кратки стъпки.</p>}</section>

        <section className="stack"><h2 className="h3">Проверен собственик</h2>
          {me.owner_checked_at ? <p>Показа документ и табелката ти е на всяка обява. Можеш да имаш до 10 активни.</p> : <Proof />}</section>

        <section className="stack"><h2 className="h3">Настройки</h2>
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (name.trim().length < 2) return; api.saveName(name.trim()).then(() => { toast('Запазено.'); setName(''); refresh('session') }, oops) }}><label className="vh" htmlFor="me-name">Малко име</label><input id="me-name" className="in grow" value={name} maxLength={40} placeholder={`Име: ${me.name}`} onChange={(e) => setName(e.target.value)} /><button className="btn quiet" disabled={name.trim().length < 2}>Смени</button></form>
          <Switch checked={sound} onChange={(v) => { setSound(v); try { localStorage.setItem('vhodb-zvuk', v ? 'on' : 'off') } catch { /* без памет */ } if (v) buzz('ring') }}><b>Звук на звънеца</b></Switch>
          {news.data && <Switch checked={news.data.all} onChange={(v) => mailOn('all', v)}><b>Вести по имейл</b><span className="soft small" style={{ display: 'block' }}>Някой звъни, отвориха ти, писаха ти, имаш оглед</span></Switch>}
          {news.data?.all && <Switch checked={news.data.match} onChange={(v) => mailOn('match', v)}><b>Нови квартири по имейл</b><span className="soft small" style={{ display: 'block' }}>Щом светне прозорец по търсене, което пазиш в „Любими“</span></Switch>}
          <div className="row">{api.mode === 'live' && !pass && <button type="button" className="btn quiet sm" onClick={() => { setPass(true); scrollTo({ top: 0 }) }}>Смени паролата</button>}<button type="button" className="btn quiet sm" onClick={() => void download()}>Свали данните ми</button><button type="button" className="btn quiet sm" onClick={() => setBye(true)}>Изтрий профила</button></div></section>
      </div>
      <aside className="me-card"><h2 className="h3">Кой е?</h2><p className="soft">Това чува хазяинът, когато звъннеш. Колкото по-ясно е, толкова по-често отварят.</p>{card.data && <CardForm key={me.id} value={card.data} onSave={(c) => api.saveCard(c).then(() => { card.set(c); toast('Визитката е запазена.') }, oops)} />}</aside>
      {bye && <Sheet title="Изтриване на профила" onClose={() => setBye(false)} foot={<div className="row"><button type="button" className="btn quiet" onClick={() => setBye(false)}>Остани</button><button type="button" className="btn brick grow" onClick={() => api.deleteMe().then(() => { setBye(false); refresh('session'); toast('Профилът е изтрит.') }, oops)}>Изтрий завинаги</button></div>}><p>Изчезват профилът, визитката, обявите, снимките и разговорите ти. Връщане няма.</p></Sheet>}
    </div></section>
  )
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const { oops, toast } = useApp()
  const [v, setV] = useState('')
  const [err, setErr] = useState('')
  const save = () => { if (v.length < 8) return setErr('Паролата трябва да е поне 8 знака.'); api.setPassword(v).then(() => { toast('Новата парола е запазена.'); onDone() }, oops) }
  return <form className="note stack" onSubmit={(e) => { e.preventDefault(); save() }} noValidate><Field id="new-pass" label="Нова парола" hint="Поне 8 знака." error={err}><input id="new-pass" className="in" type="password" autoComplete="new-password" value={v} onChange={(e) => { setV(e.target.value); setErr('') }} /></Field><div className="row"><button className="btn">Запази паролата</button><button type="button" className="btn quiet" onClick={onDone}>Не сега</button></div></form>
}

function Mine({ l, reload }: { l: Listing; reload: () => void }) {
  const { oops, toast } = useApp()
  const [slots, setSlots] = useState(false)
  const run = (p: Promise<unknown>, text: string) => p.then(() => { toast(text); reload() }, oops)
  const age = daysBetween(new Date(l.confirmed_at), new Date())
  const blocked = l.review === 'blocked', shown = l.status === 'active' && l.review === 'ok'
  const [word, cls] = l.review === 'hold' && l.status === 'active' ? ['На преглед', 'brick'] : blocked ? ['Спряна', 'brick'] : STATE[l.status]!
  return (
    <li className="mine"><ListingRow l={l}><span className={'tag ' + cls}>{word}</span></ListingRow>
      <p className="small soft">{blocked ? 'Не се вижда от никого.' : l.status === 'active' ? <>{pl(l.views, 'поглед', 'погледа')}, {pl(l.saves, 'сърце', 'сърца')}. Потвърдена {ago(l.confirmed_at)}.</> : l.status === 'paused' ? 'Не се вижда. Събуди я, ако още е свободна.' : l.status === 'rented' ? 'Честито! Не се вижда от никого.' : 'Довърши я, за да светне.'}</p>
      {l.review === 'hold' && l.flags.length > 0 && <p className="small">Автоматична проверка я скри: {l.flags.map((x) => (FLAGS[x] ?? x).replace(/^./, (c) => c.toLowerCase())).join(', ')}. Ще я погледне човек.</p>}
      {blocked && <p className="small"><b>Защо:</b> {l.review_note ?? 'Обявата не отговаря на правилата.'} Ако я поправиш или не приемаш решението, пиши ни и човек ще я погледне пак.</p>}
      <div className="row">
        {blocked && <Link className="btn sm" to={`/kontakti?za=listing&ot=/o/${l.code}`}><Icon name="send" />Пиши ни</Link>}
        {shown && <button type="button" className={'btn sm' + (age < 7 ? ' quiet' : '')} onClick={() => run(api.confirm(l.id), 'Записано: още е свободна.')}><Icon name="check" />Още е свободна</button>}
        {l.status === 'paused' && !blocked && <button type="button" className="btn sm" onClick={() => run(api.publish(l.id), 'Прозорецът пак свети.')}><Icon name="lamp" />Събуди я</button>}
        {l.status === 'draft' && <Link className="btn sm" to={`/pusni/${l.id}`}>Довърши</Link>}
        {l.status === 'rented' && !blocked && <button type="button" className="btn sm quiet" onClick={() => run(api.publish(l.id), 'Прозорецът пак свети.')}>Пусни отново</button>}
        {l.status !== 'draft' && <Link className="btn sm quiet" to={`/pusni/${l.id}`}><Icon name="pencil" />Промени</Link>}
        {l.status === 'active' && !blocked && <><button type="button" className="btn sm quiet" onClick={() => setSlots(true)}><Icon name="calendar" />Огледи</button>{shown && <Link className="btn sm quiet" to={`/afish/${l.code}`}><Icon name="print" />Афиш</Link>}<button type="button" className="btn sm quiet" onClick={() => run(api.setStatus(l.id, 'rented'), 'Честито! Казахме на чакащите.')}><Icon name="key" />Отдадох я</button></>}
        {(l.status !== 'active' || blocked) && <button type="button" className="icon-btn" aria-label="Изтрий обявата" onClick={() => { if (confirmTwice(l.id)) void run(api.remove(l.id), 'Обявата е изтрита.'); else toast('Натисни кофата още веднъж, за да я изтриеш.') }}><Icon name="trash" /></button>}
      </div>
      {slots && <Sheet title="Часове за оглед" wide onClose={() => setSlots(false)} foot={<button type="button" className="btn lg wide" onClick={() => setSlots(false)}>Готово</button>}><SlotEditor listingId={l.id} /></Sheet>}
    </li>
  )
}
let armed = { id: '', at: 0 }
const confirmTwice = (id: string) => { const ok = armed.id === id && Date.now() - armed.at < 5000; armed = { id: ok ? '' : id, at: Date.now() }; return ok }

function Proof() {
  const { oops, toast } = useApp()
  const [sent, setSent] = useState(false)
  if (sent) return <p className="note lampy">Получихме документа. Преглеждаме го ръчно и веднага след това го трием.</p>
  return (
    <div className="stack"><p>Покажи нотариален акт, данъчна оценка или сметка за ток с адреса. <b>Закрий ЕГН-то.</b> Файлът се трие веднага след проверката.</p>
      <label className="btn quiet" style={{ justifySelf: 'start' }}><input type="file" className="vh" accept="image/*,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) api.sendProof(f).then(() => { setSent(true); toast('Изпратено.') }, oops) }} /><Icon name="shield" />Изпрати документ</label></div>
  )
}
