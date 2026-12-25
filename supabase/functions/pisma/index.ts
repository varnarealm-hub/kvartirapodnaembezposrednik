// Писмата на Вход Б. Праща ги Resend. Функцията се вика от две места:
//   Supabase Auth (Hooks, Send Email): потвърждение, нова парола, смяна на имейл. Пази я подпис.
//   базата, всяка минута: вестите от домофона. Пази я ключ, който знае само базата.
import { Webhook } from 'npm:standardwebhooks@1.0.0'
import { authLetters, html, plain, type AuthMail, type Letter } from './letters.ts'

const env = (k: string) => Deno.env.get(k) ?? ''
const FROM = 'Вход Б <domofon@kvartiribezposrednik.com>'
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

async function send(to: string, letter: Letter, once: string) {
  const r = await fetch(env('RESEND_URL') || 'https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(4000),
    // едно и също писмо не тръгва два пъти, дори да ни повикат пак
    headers: { authorization: `Bearer ${env('RESEND_API_KEY')}`, 'content-type': 'application/json', 'idempotency-key': once },
    body: JSON.stringify({ from: FROM, to: [to], subject: letter.subject, html: html(letter), text: plain(letter) }),
  })
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 300)}`)
}

async function auth(req: Request, raw: string) {
  const secret = env('SEND_EMAIL_HOOK_SECRET').replace(/^v1,whsec_/, '')
  if (!secret || !env('RESEND_API_KEY')) { console.error('липсва ключ:', !secret ? 'SEND_EMAIL_HOOK_SECRET' : 'RESEND_API_KEY'); return json({ error: { http_code: 500, message: 'Писмата още не са настроени.' } }, 500) }
  let call: { user: { email: string; new_email?: string }; email_data: AuthMail }
  try { call = new Webhook(secret).verify(raw, Object.fromEntries(req.headers)) as typeof call } catch { return json({ error: { http_code: 401, message: 'Подписът не съвпада.' } }, 401) }
  try {
    const list = authLetters(call.user, call.email_data)
    await Promise.all(list.map(({ to, letter }, i) => send(to, letter, `${req.headers.get('webhook-id')}-${i}`)))
    return json({})
  } catch (e) {
    console.error(call.email_data.email_action_type, e instanceof Error ? e.message : e)
    return json({ error: { http_code: 502, message: 'Писмото не тръгна.' } }, 502)
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'само POST' }, 405)
  if (req.headers.has('webhook-id')) return auth(req, await req.text())
  return json({ error: 'непознато повикване' }, 401)
})
