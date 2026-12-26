// Думите и видът на писмата. Едно писмо казва едно нещо и има едно копче.
export const SITE = 'https://kvartiribezposrednik.com'
export type Letter = {
  subject: string
  title: string
  text: string[]
  /** Код за преписване, на едро */
  code?: string
  /** Цитат: каквото е написал другият човек */
  quote?: string
  /** Списък с връзки: текст и адрес */
  links?: [string, string][]
  button?: [string, string]
  small?: string
  /** Подписан ключ за „Спри тези писма“. Имат го само вестите: писмата за входа не се спират */
  stop?: string
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const F = "'Sofia Sans',Arial,sans-serif"
const row = (pad: string, font: string, color: string, inner: string) => `<tr><td style="padding:${pad};font:${font} ${F};color:${color}">${inner}</td></tr>`

const stopUrl = (t: string) => `${SITE}/az?spri=${encodeURIComponent(t)}`
const stopText = (t: string) => (t.includes('.match.') ? 'Спри писмата за нови квартири' : 'Спри тези писма')

export const html = (l: Letter) => `<!doctype html>
<html lang="bg"><head><meta charset="utf-8"><meta name="color-scheme" content="light"><title>${esc(l.subject)}</title></head><body style="margin:0;padding:0;background:#f4f0f2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f0f2"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff">
<tr><td style="background:#fba9b8;padding:22px 28px"><a href="${SITE}"><img src="${SITE}/icon-192.png" width="56" height="56" alt="Вход Б" style="display:block;border:0"></a></td></tr>
${row('30px 28px 8px', '800 30px/1.1', '#2b0e22', esc(l.title))}
${l.text.map((t) => row('6px 28px 8px', '400 17px/1.5', '#2b0e22', esc(t))).join('\n')}
${l.code ? `<tr><td style="padding:6px 28px 8px"><div style="background:#fde3e7;padding:14px 18px;font:800 34px/1.1 ${F};letter-spacing:6px;color:#2b0e22">${esc(l.code)}</div></td></tr>` : ''}
${l.quote ? `<tr><td style="padding:6px 28px 8px"><div style="background:#fde3e7;padding:14px 18px;font:400 17px/1.45 ${F};color:#2b0e22">${esc(l.quote).replace(/\n/g, '<br>')}</div></td></tr>` : ''}
${l.links ? l.links.map(([t, u]) => row('4px 28px 8px', '400 17px/1.45', '#2b0e22', `<a href="${esc(u)}" style="color:#2b0e22;font-weight:700">${esc(t)}</a>`)).join('\n') : ''}
${l.button ? `<tr><td style="padding:14px 28px 26px"><a href="${esc(l.button[1])}" style="display:inline-block;background:#ffd62e;color:#2b0e22;font:700 18px/1 ${F};text-decoration:none;padding:17px 28px;border-radius:10px;border-bottom:4px solid #dba900">${esc(l.button[0])}</a></td></tr>` : ''}
${l.small ? row('0 28px 30px', '400 14px/1.5', '#6b4f62', esc(l.small)) : ''}
</table>
<p style="max-width:520px;margin:14px auto 0;font:400 13px/1.5 ${F};color:#6b4f62">Вход Б, квартири под наем без посредник. Никога не искаме парола или пари с писмо.${l.stop ? ` <a href="${stopUrl(l.stop)}" style="color:#6b4f62">${stopText(l.stop)}</a>` : ''}</p>
</td></tr></table></body></html>`

export const plain = (l: Letter) => [l.title, '', ...l.text, ...(l.code ? ['', l.code] : []), ...(l.quote ? ['', `„${l.quote}“`] : []), ...(l.links ? ['', ...l.links.map(([t, u]) => `${t}: ${u}`)] : []), ...(l.button ? ['', `${l.button[0]}: ${l.button[1]}`] : []), ...(l.small ? ['', l.small] : []), '', 'Вход Б, квартири под наем без посредник. Никога не искаме парола или пари с писмо.', ...(l.stop ? [`${stopText(l.stop)}: ${stopUrl(l.stop)}`] : [])].join('\n')

/* ───── писмата за входа: пращат се по повикване от Supabase Auth ───── */
export type AuthMail = { token: string; token_hash: string; email_action_type: string; token_new?: string; token_hash_new?: string }
/** Линкът води на наша страница. Отваря го човек, а не скенерът на пощата, и няма нужда от чужд адрес в писмото. */
const key = (hash: string, kind: string) => `${SITE}/az?pismo=${encodeURIComponent(hash)}&za=${encodeURIComponent(kind)}`

export function authLetters(user: { email: string; new_email?: string }, d: AuthMail): { to: string; letter: Letter }[] {
  const kind = d.email_action_type
  const one = (letter: Letter, to = user.email) => [{ to, letter }]
  if (kind === 'signup' && d.token) return one({ subject: `${d.token} е кодът ти за Вход Б`, title: 'Кой е?', text: ['Някой, вероятно ти, направи профил във Вход Б с този имейл. Натисни копчето или напиши кода там, където те питаме за него.'], code: d.token, button: ['Аз съм', key(d.token_hash, kind)], small: 'Ако не си ти, не прави нищо. Без потвърждение профилът не работи.' })
  if (kind === 'signup' || kind === 'invite') return one({ subject: 'Потвърди имейла си за Вход Б', title: 'Кой е?', text: ['Някой, вероятно ти, направи профил във Вход Б с този имейл. Натисни копчето и вратата е отворена.'], button: ['Аз съм', key(d.token_hash, kind)], small: 'Ако не си ти, не прави нищо. Без потвърждение профилът не работи.' })
  if (kind === 'recovery') return one({ subject: 'Нова парола за Вход Б', title: 'Нов ключ', text: ['Поиска нова парола за профила си. Натисни копчето и я избери.'], button: ['Избери нова парола', key(d.token_hash, kind)], small: 'Ако не си го искал ти, не прави нищо. Старата парола си остава.' })
  if (kind === 'magiclink' || kind === 'email') return one({ subject: 'Вход във Вход Б', title: 'Вратата е отворена', text: ['Натисни копчето и влизаш без парола.'], button: ['Влез', key(d.token_hash, kind)], small: 'Линкът работи само веднъж.' })
  if (kind === 'reauthentication') return one({ subject: `${d.token} е кодът ти за Вход Б`, title: d.token, text: ['Напиши този код там, където те питаме за него.'], small: 'Ако не си го искал ти, смени си паролата.' })
  if (kind === 'email_change') {
    const letter = (hash: string): Letter => ({ subject: 'Потвърди новия си имейл', title: 'Сменяш имейла си', text: [`Новият ти имейл за Вход Б ще е ${user.new_email ?? user.email}. Потвърди го с копчето.`], button: ['Потвърди', key(hash, kind)], small: 'Ако не си искал смяна, не натискай нищо и си смени паролата.' })
    // имената в Supabase са наобратно: token_hash_new е за стария адрес, token_hash за новия
    return [...(d.token_hash_new ? [{ to: user.email, letter: letter(d.token_hash_new) }] : []), { to: user.new_email ?? user.email, letter: letter(d.token_hash) }]
  }
  if (kind === 'password_changed_notification') return one({ subject: 'Паролата ти за Вход Б е сменена', title: 'Паролата е сменена', text: ['Току-що профилът ти получи нова парола.'], button: ['Към профила', `${SITE}/az`], small: 'Ако не си ти, веднага поискай нова парола от „Забравена парола“ и ни пиши.' })
  // останалите известия на Supabase са за неща, които сайтът не ползва
  return []
}
