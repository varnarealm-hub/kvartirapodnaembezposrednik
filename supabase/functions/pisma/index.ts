// Писмата на Вход Б. Праща ги Resend. Функцията се вика от три места:
//   Supabase Auth (Hooks, Send Email): потвърждение, нова парола, смяна на имейл. Пази я подпис.
//   базата, всяка минута, ако има какво: вестите от домофона. Пази я ключ, който знае само базата.
//   пощата на човека: копчето „Отписване“ до името на подателя. Пази я подписът в адреса.
import { Webhook } from 'npm:standardwebhooks@1.0.0'
import { authLetters, html, plain, SITE, type AuthMail, type Letter } from './letters.ts'
import { newsLetters, type News } from './news.ts'

const env = (k: string) => Deno.env.get(k) ?? ''
const FROM = 'Вход Б <domofon@kvartiribezposrednik.com>'
const RESEND = env('RESEND_URL') || 'https://api.resend.com'
/** Публичният ключ на базата, същият като в сайта. Вратата я пази ключът от самата база. */
const PUB = env('PUB_KEY') || 'sb_publishable_Orh3Ew9XSPwfdYQse4IKmg_vsXoIr_r'
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const mail = (to: string, letter: Letter) => ({
  from: FROM, to: [to], subject: letter.subject, html: html(letter), text: plain(letter),
  ...(letter.stop && { headers: { 'List-Unsubscribe': `<${env('SUPABASE_URL')}/functions/v1/pisma?spri=${letter.stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }),
})

async function send(path: string, body: unknown, once: string) {
  const r = await fetch(RESEND + path, {
    method: 'POST', signal: AbortSignal.timeout(path === '/emails' ? 4000 : 12000),
    // едно и също писмо не тръгва два пъти, дори да ни повикат пак
    // и един сбъркан адрес не спира писмата на останалите
    headers: { authorization: `Bearer ${env('RESEND_API_KEY')}`, 'content-type': 'application/json', 'idempotency-key': once, 'x-batch-validation': 'permissive' },
    body: JSON.stringify(body),
  })
  const said = await r.text()
  if (!r.ok) throw new Error(`Resend ${r.status}: ${said.slice(0, 300)}`)
  if (said.includes('"errors"')) console.error('част от писмата не минаха', said.slice(0, 600))
}

async function auth(req: Request, raw: string) {
  const secret = env('SEND_EMAIL_HOOK_SECRET').replace(/^v1,whsec_/, '')
  if (!secret || !env('RESEND_API_KEY')) { console.error('липсва ключ:', !secret ? 'SEND_EMAIL_HOOK_SECRET' : 'RESEND_API_KEY'); return json({ error: { http_code: 500, message: 'Писмата още не са настроени.' } }, 500) }
  let call: { user: { email: string; new_email?: string }; email_data: AuthMail }
  try { call = new Webhook(secret).verify(raw, Object.fromEntries(req.headers)) as typeof call } catch { return json({ error: { http_code: 401, message: 'Подписът не съвпада.' } }, 401) }
  try {
    const list = authLetters(call.user, call.email_data)
    await Promise.all(list.map(({ to, letter }, i) => send('/emails', mail(to, letter), `${req.headers.get('webhook-id')}-${i}`)))
    return json({})
  } catch (e) {
    console.error(call.email_data.email_action_type, e instanceof Error ? e.message : e)
    return json({ error: { http_code: 502, message: 'Писмото не тръгна.' } }, 502)
  }
}

const db = (fn: string, args: unknown) => fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: PUB, 'content-type': 'application/json' }, body: JSON.stringify(args) })

async function news(key: string) {
  if (!env('RESEND_API_KEY')) { console.error('липсва ключ: RESEND_API_KEY'); return json({ error: 'писмата още не са настроени' }, 500) }
  const r = await db('mail_batch', { p_key: key })
  if (!r.ok) return json({ error: 'опашката не се отвори' }, 401)
  const list = newsLetters(await r.json() as News[])
  if (!list.length) return json({ sent: 0 })
  const ids = list.flatMap((x) => x.ids), acks = list.flatMap((x) => x.acks)
  try {
    await send('/emails/batch', list.map((x) => mail(x.to, x.letter)), `vesti-${ids[0] ?? 0}-${ids.length}-${ids.at(-1) ?? 0}${acks.length ? `-${acks.length}-${acks[0]}` : ''}`)
    return json({ sent: list.length })
  } catch (e) {
    console.error('вести', e instanceof Error ? e.message : e)
    await db('mail_back', { p_key: key, p_ids: ids, ...(acks.length && { p_letters: acks }) })
    return json({ error: 'писмата не тръгнаха' }, 502)
  }
}

Deno.serve(async (req) => {
  const stop = new URL(req.url).searchParams.get('spri')
  // старите пощи отварят адреса като страница: пращаме човека при копчето в сайта
  if (req.method === 'GET' && stop) return new Response(null, { status: 302, headers: { location: `${SITE}/az?spri=${encodeURIComponent(stop)}` } })
  if (req.method !== 'POST') return json({ error: 'само POST' }, 405)
  if (req.headers.has('webhook-id')) return auth(req, await req.text())
  const key = req.headers.get('x-vhod')
  if (key) return news(key)
  if (stop) return (await db('mail_stop', { p_token: stop })).ok ? json({}) : json({ error: 'непознат линк' }, 404)
  return json({ error: 'непознато повикване' }, 401)
})
