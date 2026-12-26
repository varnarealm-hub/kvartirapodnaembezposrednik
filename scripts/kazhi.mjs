/**
 * Казва на търсачките какво е ново, без да чакат следващата си обиколка. Пуска го „Сайт“ (site.yml) по разписание.
 * Щом светне обява, я казва веднага функцията karta. Тук минават новите и сменените страници, махнатите обяви и каквото тя е пропуснала.
 *   Bing, Yandex, Seznam и другите от indexnow.org: кои страници и обяви са нови, сменени или махнати.
 *   Google: щом се появи или изчезне обява или статия, известяваме неговия разносвач за лентите (WebSub). Той взима лентата веднага,
 *   а кога да покаже страницата, решава Google.
 * Помни какво вече е казано (PAMET), затова праща само новото.
 *
 * Ключът за IndexNow не е тайна. Стои и на сайта като /<ключ>.txt и доказва само, че питаме от името на сайта.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises'

const from = async (file, re) => re.exec(await readFile(new URL('../' + file, import.meta.url), 'utf8'))?.[1]
const SITE = (process.env.SITE || await from('src/adres.ts', /'(https:[^']+)'/)).replace(/\/$/, '')
const BAZA = process.env.BAZA || await from('src/api/baza.ts', /'(https:[^']+)'/)
const TO = process.env.KAZHI || 'https://api.indexnow.org/indexnow'
const HUB = process.env.HUB || 'https://pubsubhubbub.appspot.com/'
const PAMET = process.env.PAMET || 'kazano.json'
const KEY = (await readdir(new URL('../public/', import.meta.url))).map((f) => /^([0-9a-f]{32})\.txt$/.exec(f)?.[1]).find(Boolean)
const get = (url) => fetch(url, { signal: AbortSignal.timeout(20000) }).then(async (r) => (r.ok ? await r.text() : ''), () => '')
const read = (xml) => [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => [m[1], m[2] ?? ''])

if ((await get(`${SITE}/${KEY}.txt`)).trim() !== KEY) { console.log('Файлът с ключа още не е навън. Чака следващото публикуване.'); process.exit(0) }
const pages = read(await get(`${SITE}/karta.xml`)), homes = read(await get(`${BAZA}/functions/v1/karta/obyavi.xml`))
// счупена карта не значи, че всички страници са изчезнали
if (pages.length < 50 || !homes.length) { console.log(`Картите не са цели (${pages.length} страници, ${homes.length} обяви). Не казвам нищо.`); process.exit(0) }
const now = Object.fromEntries([...homes, ...pages].filter(([u]) => u.startsWith(SITE)))
const was = await readFile(PAMET, 'utf8').then(JSON.parse, () => ({}))
const send = (url, body, type) => fetch(url, { method: 'POST', headers: { 'content-type': type }, body, signal: AbortSignal.timeout(20000) }).catch((e) => ({ ok: false, status: e.message }))

/* ───── Bing и другите ───── */
const before = was.pages ?? {}
const news = [...Object.keys(now).filter((u) => before[u] !== now[u]), ...Object.keys(before).filter((u) => !(u in now))].slice(0, 10000)
if (!news.length) console.log('Bing: няма нищо ново за казване.')
else {
  const r = await send(TO, JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: news }), 'application/json; charset=utf-8')
  if (r.ok) was.pages = now
  console.log(r.ok ? `Bing: казах за ${news.length} адреса.` : `Bing: не приеха (${r.status}). Пробвам пак следващия път.`)
}

/* ───── Google: по една лента за обявите и за статиите ───── */
const FEEDS = { obyavi: [`${BAZA}/functions/v1/karta/obyavi.atom`, '/obyava/'], statii: [`${SITE}/rss.xml`, '/saveti/'] }
was.feeds ??= {}
for (const [name, [feed, part]] of Object.entries(FEEDS)) {
  const mark = Object.entries(now).filter(([u]) => u.includes(part)).map((x) => x.join(' ')).sort().join('\n')
  if ((was.feeds[name] ?? '') === mark) { console.log(`Google, ${name}: няма нищо ново.`); continue }
  const r = await send(HUB, new URLSearchParams({ 'hub.mode': 'publish', 'hub.url': feed }), 'application/x-www-form-urlencoded')
  if (r.ok) was.feeds[name] = mark
  console.log(r.ok ? `Google, ${name}: известих, че има нещо ново.` : `Google, ${name}: не приеха (${r.status}). Пробвам пак следващия път.`)
}
await writeFile(PAMET, JSON.stringify(was))
