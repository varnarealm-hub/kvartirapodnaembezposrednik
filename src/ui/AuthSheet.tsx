import { useState } from 'react'
import { Link } from 'react-router'
import { DEMO, api, demo } from '../api'
import { ApiError, errorText } from '../api/types'
import { useApp } from '../state'
import { Field, Sheet } from './bits'

/** Кодът от писмото се пише тук, в същия прозорец. Така никой не губи докъде е стигнал. */
function CodeForm({ email, onBack }: { email: string; onBack: () => void }) {
  const { toast, refresh } = useApp()
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  const [again, setAgain] = useState(false)
  const [err, setErr] = useState('')
  const go = async () => {
    const code = v.replace(/\D/g, '')
    if (code.length < 6) return setErr('Напиши целия код от писмото.')
    setBusy(true); setErr('')
    try { await api.confirmCode(email, code); toast('Имейлът е потвърден. Вратата е отворена.'); refresh('session') } catch (e) { setErr(errorText(e)) } finally { setBusy(false) }
  }
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void go() }} noValidate>
      <p className="note lampy" role="status"><b>Виж си пощата.</b> Пратихме код на {email}.</p>
      <Field id="a-code" label="Кодът от писмото" error={err}><input id="a-code" className="in num codein" inputMode="numeric" autoComplete="one-time-code" maxLength={12} autoFocus value={v} onChange={(e) => { setV(e.target.value); setErr('') }} /></Field>
      <button className="btn lg wide" disabled={busy}>Продължи</button>
      <p className="small soft">Може и с копчето в писмото. Няма го? Виж в „Спам“ или {again ? <b>изчакай, пратихме го пак</b> : <button type="button" className="link" onClick={() => { setAgain(true); api.sendAgain(email).catch((e: unknown) => { setAgain(false); setErr(errorText(e)) }) }}>го прати пак</button>}. <button type="button" className="link" onClick={onBack}>Друг имейл</button></p>
    </form>
  )
}

export function AuthForm({ start = 'in' }: { start?: 'in' | 'up' }) {
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>(start)
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState('')
  const [wait, setWait] = useState('')
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setErr('') }

  if (DEMO) return (
    <div className="stack">
      <p>Това е преглед с примерни данни, затова няма истински профили и пароли. Избери през чии очи да гледаш.</p>
      <button type="button" className="btn wide" onClick={() => demo!.setRole('tenant')}>Наемател: Никол</button>
      <button type="button" className="btn quiet wide" onClick={() => demo!.setRole('owner')}>Собственик: Мария</button>
    </div>
  )
  if (sent) return <div className="note lampy"><b>Виж си пощата.</b> {sent}</div>
  if (wait) return <CodeForm email={wait} onBack={() => setWait('')} />
  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Провери имейла.')
    if (mode !== 'forgot' && f.password.length < 8) return setErr('Паролата трябва да е поне 8 знака.')
    if (mode === 'up' && f.name.trim().length < 2) return setErr('Кажи как да те наричаме.')
    setBusy(true); setErr('')
    try {
      if (mode === 'in') await api.signIn(f.email.trim(), f.password)
      else if (mode === 'forgot') { await api.resetPassword(f.email.trim()); setSent('Пратихме ти линк за нова парола.') }
      else { const r = await api.signUp(f.name.trim(), f.email.trim(), f.password); if (r.confirm) setWait(f.email.trim()) }
    } catch (e) {
      // има профил, но още не е потвърдил имейла си: пращаме нов код и продължаваме оттук
      if (e instanceof ApiError && e.code === 'not_confirmed') { void api.sendAgain(f.email.trim()).catch(() => {}); return setWait(f.email.trim()) }
      setErr(errorText(e))
    } finally { setBusy(false) }
  }
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void submit() }} noValidate>
      {mode !== 'forgot' && <div className="pick two"><label><input type="radio" name="auth" checked={mode === 'in'} onChange={() => setMode('in')} /><span>Имам профил</span></label><label><input type="radio" name="auth" checked={mode === 'up'} onChange={() => setMode('up')} /><span>Нов съм</span></label></div>}
      {mode === 'up' && <Field id="a-name" label="Малко име" hint="Само то се вижда от другите."><input id="a-name" className="in" autoComplete="given-name" maxLength={40} value={f.name} onChange={set('name')} /></Field>}
      <Field id="a-mail" label="Имейл"><input id="a-mail" className="in" type="email" autoComplete="email" inputMode="email" value={f.email} onChange={set('email')} /></Field>
      {mode !== 'forgot' && <Field id="a-pass" label="Парола" hint={mode === 'up' ? 'Поне 8 знака.' : undefined}><input id="a-pass" className="in" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} /></Field>}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn lg wide" disabled={busy}>{mode === 'in' ? 'Влез' : mode === 'up' ? 'Направи профил' : 'Прати ми линк'}</button>
      {mode === 'up' && <p className="small soft">С профила приемаш <Link to="/obshi-usloviya">условията</Link> и <Link to="/politika-za-poveritelnost">как пазим данните ти</Link>.</p>}
      {mode === 'in' && <button type="button" className="link small" onClick={() => setMode('forgot')}>Забравена парола</button>}
      {mode === 'forgot' && <button type="button" className="link small" onClick={() => setMode('in')}>Обратно към входа</button>}
    </form>
  )
}

export function AuthGate() {
  const { gate, closeGate } = useApp()
  if (!gate) return null
  return <Sheet title="Вход" onClose={closeGate}><div className="stack"><p>{gate.why}</p><AuthForm start="up" /></div></Sheet>
}
