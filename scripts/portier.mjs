// Портиерът: обикаля истинския сайт с браузър, както би го видял човек, и вдига шум, ако нещо не е наред.
// Пуска го .github/workflows/portier.yml. На ръка: SITE=https://… PLAYWRIGHT=/път/до/playwright-core/index.mjs node scripts/portier.mjs
import { appendFile, readFile } from 'node:fs/promises'

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core')
const from = async (file, re) => re.exec(await readFile(new URL('../' + file, import.meta.url), 'utf8'))?.[1]
const SITE = (process.env.SITE || await from('src/adres.ts', /'(https:[^']+)'/)).replace(/\/$/, '')
const BAZA = process.env.BAZA || await from('src/api/baza.ts', /'(https:[^']+)'/)
const KEY = process.env.BAZA_KEY || await from('src/api/baza.ts', /'(sb_publishable_[^']+)'/)
const say = (...x) => console.log(...x)

/* ───── базата ───── */
const ask = (path, init = {}) => fetch(`${BAZA}/rest/v1/${path}`, { signal: AbortSignal.timeout(15000), ...init, headers: { apikey: KEY, 'content-type': 'application/json', ...init.headers } })
const db = await ask('site?select=id').then((r) => (r.ok ? '' : `базата отговаря ${r.status}`), (e) => `базата не отговаря: ${e.message}`)
// картата на живите обяви, която чете Google
const karta = await fetch(`${BAZA}/functions/v1/karta/obyavi.txt`, { signal: AbortSignal.timeout(15000) }).then(async (r) => (!r.ok ? `картата на обявите отговаря ${r.status}` : (await r.text()).startsWith('https://') ? '' : 'картата на обявите е празна'), (e) => `картата на обявите не отговаря: ${e.message}`)

/* ───── коя версия е навън ───── */
const version = (s) => /vhod-b-[0-9a-f]+/.exec(s)?.[0]
const live = version(await fetch(`${SITE}/sw.js`, { signal: AbortSignal.timeout(15000) }).then((r) => r.text(), () => '')), here = version(await readFile(new URL('../public/sw.js', import.meta.url), 'utf8'))
const old = !!live && live !== here

/* ───── стига ли Google до картите от robots.txt: хостингът може да им е сменил адреса ───── */
const lost = []
for (const [, url] of (await fetch(`${SITE}/robots.txt`, { signal: AbortSignal.timeout(15000) }).then((r) => r.text(), () => '')).matchAll(/^site-?map:\s*(\S+)/gim)) {
  if (!(await fetch(url, { signal: AbortSignal.timeout(15000) }).then(async (r) => r.ok && /^(<\?xml|https:\/\/)/.test(await r.text()), () => false))) lost.push(url)
}

/* ───── файловете за сваляне и текстът за изкуствения интелект, щом навън е тази версия ───── */
const files = []
if (!old) for (const [f, start] of [['/blanki/dogovor-za-naem.docx', 'PK'], ['/blanki/dogovor-za-naem.pdf', '%PDF'], ['/llms.txt', '# Вход Б'], ['/llms-full.txt', '# Вход Б']]) {
  if (!(await fetch(SITE + f, { signal: AbortSignal.timeout(15000) }).then(async (r) => r.ok && (await r.text()).startsWith(start), () => false))) files.push(`${f} не се отваря`)
}

/* ───── страниците ───── */
const map = await fetch(`${SITE}/sitemap.xml`, { signal: AbortSignal.timeout(15000) }).then((r) => r.text(), () => '')
const pages = [...map.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((m) => m[1] || '/')
const drawn = new Set(pages) // само те имат готов текст, с който да сравним видяното
pages.push('/tarsi', '/pusni', '/az')
const words = (html) => (/<main[^>]*>([\s\S]*?)<\/main>/.exec(html)?.[1] ?? '').replace(/<(style|script|svg)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '').length

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : { channel: 'chrome' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'bg-BG', serviceWorkers: 'block' })
async function look(path) {
  const p = await ctx.newPage(); const bad = []
  p.on('pageerror', (e) => bad.push('грешка в кода: ' + e.message.slice(0, 120)))
  try {
    const r = await p.goto(SITE + path, { timeout: 30000 }); const ready = words(await r.text())
    await p.waitForTimeout(1200)
    const now = await p.evaluate(() => { const m = document.querySelector('main')?.cloneNode(true); m?.querySelectorAll('svg,style,script').forEach((x) => x.remove()); return m?.textContent.length ?? 0 })
    if (r.status() !== 200) bad.push('отговор ' + r.status())
    if (await p.getByText('Токът спря').count()) bad.push('„Токът спря“')
    else if (now < 40 || (drawn.has(path) && now < ready * 0.9)) bad.push(`текстът изчезва (${ready} знака, остават ${now})`)
    if (!(await p.locator('h1').count())) bad.push('няма заглавие')
  } catch (e) { bad.push(e.message.split('\n')[0].slice(0, 140)) }
  await p.close(); return bad
}
const wrong = [], queue = [...pages]
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let path; (path = queue.shift());) {
    let bad = await look(path)
    if (bad.length) { await new Promise((r) => setTimeout(r, 4000)); bad = await look(path) } // втори поглед, за да не вдигаме шум заради едно прекъсване
    if (bad.length) wrong.push(`${path} ${bad.join(', ')}`)
  }
}))
await browser.close()

/* ───── какво намери ───── */
wrong.sort()
wrong.unshift(...[db, karta, ...files].filter(Boolean))
if (pages.length < 100) wrong.unshift(`картата на сайта има само ${pages.length - 3} страници`)
const lines = [wrong.length ? `Портиерът отвори ${pages.length} страници на ${SITE}. Не са наред ${wrong.length}:` : `Портиерът отвори ${pages.length} страници на ${SITE}. Всичко е наред.`, ...wrong.slice(0, 12), ...(wrong.length > 12 ? [`и още ${wrong.length - 12}`] : []), ...(old ? ['Навън стои по-стара версия от тази в GitHub. В Readdy: Pull from GitHub, после публикувай.'] : []), ...(lost.length ? [`Google не стига до ${lost.join(' и ')}. Адресът идва от robots.txt.`] : [])]
say(lines.join('\n'))
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join('\n\n') + '\n')
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `losho=${wrong.length}\n`)

/* ───── писмо до домоуправителя, по същия път като „Контакти“ ───── */
if (wrong.length && process.env.PISMO === '1') {
  const r = await ask('rpc/write_letter', { method: 'POST', body: JSON.stringify({ p_topic: 'mistake', p_name: 'Портиерът', p_email: 'domofon@kvartiribezposrednik.com', p_body: lines.join('\n').slice(0, 1500), p_page: '/' }) }).catch((e) => ({ ok: false, status: e.message }))
  say(r.ok ? 'Писмото до домоуправителя тръгна.' : `Писмото не тръгна: ${r.status}`)
}
process.exit(wrong.length && process.env.TIHO !== '1' ? 1 : 0)
