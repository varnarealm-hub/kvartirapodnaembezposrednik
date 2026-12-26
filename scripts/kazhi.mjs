/**
 * Казва на Bing, Yandex, Seznam и другите от indexnow.org кои страници и обяви са нови, сменени или махнати, за да не чакат
 * следващата си обиколка. Google не участва в това: за него са karta.xml и Search Console.
 * Върви след Портиера. Помни какво вече е казано (PAMET), затова праща само новото.
 *
 * Ключът не е тайна. Стои и на сайта като /<ключ>.txt и доказва само, че питаме от името на сайта.
 */
import { readFile, readdir, writeFile } from 'node:fs/promises'

const from = async (file, re) => re.exec(await readFile(new URL('../' + file, import.meta.url), 'utf8'))?.[1]
const SITE = (process.env.SITE || await from('src/adres.ts', /'(https:[^']+)'/)).replace(/\/$/, '')
const BAZA = process.env.BAZA || await from('src/api/baza.ts', /'(https:[^']+)'/)
const TO = process.env.KAZHI || 'https://api.indexnow.org/indexnow'
const PAMET = process.env.PAMET || 'kazano.json'
const KEY = (await readdir(new URL('../public/', import.meta.url))).map((f) => /^([0-9a-f]{32})\.txt$/.exec(f)?.[1]).find(Boolean)
const get = (url) => fetch(url, { signal: AbortSignal.timeout(20000) }).then(async (r) => (r.ok ? await r.text() : ''), () => '')
const read = (xml) => [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => [m[1], m[2] ?? ''])

if ((await get(`${SITE}/${KEY}.txt`)).trim() !== KEY) { console.log('Файлът с ключа още не е навън. Чака следващото публикуване.'); process.exit(0) }
const pages = read(await get(`${SITE}/karta.xml`)), homes = read(await get(`${BAZA}/functions/v1/karta/obyavi.xml`))
// счупена карта не значи, че всички страници са изчезнали
if (pages.length < 50 || !homes.length) { console.log(`Картите не са цели (${pages.length} страници, ${homes.length} обяви). Не казвам нищо.`); process.exit(0) }
const now = Object.fromEntries([...homes, ...pages].filter(([u]) => u.startsWith(SITE)))
const before = await readFile(PAMET, 'utf8').then(JSON.parse, () => ({}))
const news = [...Object.keys(now).filter((u) => before[u] !== now[u]), ...Object.keys(before).filter((u) => !(u in now))].slice(0, 10000)
if (!news.length) { console.log('Няма нищо ново за казване.'); process.exit(0) }
const r = await fetch(TO, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: news }), signal: AbortSignal.timeout(20000) }).catch((e) => ({ ok: false, status: e.message }))
if (r.ok) await writeFile(PAMET, JSON.stringify(now))
console.log(r.ok ? `Казах на Bing и другите за ${news.length} адреса.` : `Не приеха: ${r.status}. Пробвам пак при следващата обиколка.`)
