import { useState } from 'react'
import { api } from '../api'
import { useApp, useLoad } from '../state'
import { Field } from '../ui/bits'
import { Icon } from '../ui/icons'
import { Qr } from '../ui/Qr'

function CodeForm({ button, onCode }: { button: string; onCode: (code: string) => Promise<unknown> }) {
  const { oops } = useApp()
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  const code = v.replace(/\D/g, '')
  return (
    <form className="row" onSubmit={(e) => { e.preventDefault(); setBusy(true); onCode(code).catch((x) => { setV(''); oops(x) }).finally(() => setBusy(false)) }}>
      <Field id="lock-code" label="Кодът от приложението"><input id="lock-code" className="in num lockcode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={v} placeholder="123 456" onChange={(e) => setV(e.target.value)} /></Field>
      <button className="btn lockbtn" disabled={busy || code.length !== 6}>{button}</button>
    </form>
  )
}

/** Втората стъпка е включена, но в това влизане още не е минала: пултът чака код */
export function LockGate({ onOpen }: { onOpen: () => void }) {
  return (
    <section className="band"><div className="wrap stack" style={{ '--g': '22px' } as React.CSSProperties}>
      <h1 className="h2">Покажи и втория ключ</h1><p className="lead">Пултът вижда данните на всички хора, затова пита и за код от телефона ти.</p>
      <CodeForm button="Влез в пулта" onCode={(c) => api.lockCode(c).then(onOpen)} />
    </div></section>
  )
}

/** Включване и изключване, в „Правила“ */
export function LockSetup() {
  const { oops, toast } = useApp()
  const { data: on, reload } = useLoad(() => api.lockState(), [])
  const [key, setKey] = useState<{ id: string; uri: string; secret: string } | null>(null)
  if (!on) return null
  return (
    <section className="stack"><h2 className="h3">Втори ключ за пулта</h2>
      {on === 'on' ? <><p className="row"><Icon name="shield" />Включен е. Пултът се отваря с паролата и с код от телефона ти.</p>
        <p className="soft small">Загубиш ли телефона, сайтът си работи, само пултът остава заключен. Ключът се маха от Supabase, както пише в README на проекта.</p>
        <div><button type="button" className="btn sm quiet" onClick={() => api.lockOff().then(() => { toast('Вторият ключ е изключен.'); reload() }, oops)}>Изключи го</button></div></>
        : key ? <><ol className="howlist plain"><li><h3>Отвори приложение за кодове</h3><p>Google Authenticator, Microsoft Authenticator или „Пароли“ на iPhone.</p></li><li><h3>Сканирай този код</h3><p>Ако си на същия телефон, <a href={key.uri}>натисни тук</a> или въведи ключа на ръка: <b className="lockkey">{key.secret.replace(/(.{4})/g, '$1 ').trim()}</b></p></li><li><h3>Напиши шестте цифри</h3><p>Сменят се на всеки 30 секунди.</p></li></ol>
          <div className="lockqr"><Qr text={key.uri} size={196} label="Код за приложението" /></div>
          <CodeForm button="Включи" onCode={(c) => api.lockCode(c, key.id).then(() => { setKey(null); toast('Вторият ключ е включен.'); reload() })} /></>
          : <><p className="soft">Който знае паролата ти, влиза и тук, а оттук се виждат имейлите и телефоните на всички. С втори ключ пултът иска и код от телефона ти. Включва се за минута.</p>
            <div><button type="button" className="btn sm" onClick={() => api.lockStart().then(setKey, oops)}><Icon name="shield" />Включи втори ключ</button></div></>}
    </section>
  )
}
