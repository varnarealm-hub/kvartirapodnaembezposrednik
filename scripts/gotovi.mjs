/**
 * Готовите страници: целият текст е вътре, още преди да зареди приложението. Така ги четат Google,
 * Viber, Facebook и хората с бавен интернет.
 *
 *   npm run gotovi      пише ги в public и в index.html. Качват се с кода и работят на всеки хостинг,
 *                       който само прави „vite build“, например Readdy.
 *   след npm run build  прави същото в dist, но с адресите на билда, и добавя по страница за всяка жива обява.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { build, createServer } from 'vite'
import { mark } from './dati.mjs'
import { saveti } from './saveti.mjs'

const DIST = process.argv.includes('dist')
const OUT = DIST ? 'dist' : 'public'

// каквото компонентите питат браузъра, докато се рисуват
globalThis.document ??= { documentElement: { dataset: { theme: 'light' } } }
globalThis.location ??= { hash: '', search: '', pathname: '/' }
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} })

const vite = await createServer({ mode: 'production', server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const load = (p) => vite.ssrLoadModule(p)
const tips = await saveti(vite)
const seo = await load('/src/seo.ts')
const { draw } = await load('/src/gotovo.tsx')
const { CITIES, BIG, OLD_SLUG } = await load('/src/data/cities.ts')
const { KIND_KEYS } = await load('/src/data/dict.ts')
const { DOCS } = await load('/src/lib/docs.ts')
const { PLACE, cityPath, listingUrl } = await load('/src/lib/slug.ts')
const { ready } = await load('/src/api/source.ts')
const { matches } = await load('/src/lib/match.ts')
const { listingName, eurText } = await load('/src/lib/prerender.ts')
const { BAZA_URL, BAZA_KEY } = await load('/src/api/baza.ts')
const { SITE_URL: SITE } = await load('/src/adres.ts')
const BASE = DIST ? vite.config.base.replace(/\/$/, '') : ''
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/* ───── какво влиза в <head> ───── */
const index = await readFile('index.html', 'utf8')
/** Новата версия на сайта изчиства старата от телефона */
async function helper(names) { await writeFile(join(OUT, 'sw.js'), (await readFile('scripts/sw.js', 'utf8')).replace('__V__', createHash('sha256').update([...names].sort().join('|')).digest('hex').slice(0, 10))) }
const THEME = /<script id="lampa">[\s\S]*?<\/script>/.exec(index)[0]
// Шрифтовете стоят в самата страница, а не в стила. Иначе, щом приложението смени стила със своя, буквите се теглят наново и редовете подскачат.
const letters = (await readFile('src/styles/fonts.css', 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').trim()
const SHRIFT = (base) => `<style id="shrift">\n${letters.replaceAll("url('/shrift/", `url('${base}shrift/`)}\n</style>`
let assets
if (DIST) {
  const built = await readFile('dist/index.html', 'utf8')
  assets = { css: /<link rel="stylesheet"[^>]*>/.exec(built)[0], js: [...built.matchAll(/<(?:script type="module"|link rel="modulepreload")[^>]*>(?:<\/script>)?/g)].map((m) => m[0]).join('\n') }
} else {
  // стилът е същият, който прави билдът, само че на постоянен адрес
  const out = await build({ logLevel: 'error', build: { write: false } })
  const files = (Array.isArray(out) ? out : [out]).flatMap((x) => x.output)
  const css = files.find((x) => x.fileName.endsWith('.css'))
  await helper(files.map((x) => x.fileName))
  await writeFile('public/stil.css', css.source)
  const v = createHash('sha256').update(css.source).digest('hex').slice(0, 8)
  assets = { css: `<link rel="stylesheet" href="/stil.css?v=${v}" id="stil">`, js: '<script src="/pusk.js" defer></script>' }
}
const shell = (head, body) => `<!doctype html>
<html lang="bg">
<head>
<meta charset="utf-8">
${seo.headHtml(head)}
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fba9b8">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="${BASE}/favicon.ico" sizes="32x32">
<link rel="icon" href="${BASE}/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${BASE}/icon-180.png">
<link rel="manifest" href="${BASE}/manifest.webmanifest">
<link rel="alternate" type="application/rss+xml" title="Наръчникът на Вход Б" href="${BASE}/rss.xml">
<meta name="format-detection" content="telephone=no">
<link rel="preload" as="font" type="font/woff2" href="${BASE}/shrift/sofia-sans-extra-condensed-cyrillic-wght-normal.woff2" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="${BASE}/shrift/sofia-sans-cyrillic-wght-normal.woff2" crossorigin>
${SHRIFT(BASE + '/')}
${assets.css}
${THEME}
</head>
<body>
<div id="app"${body ? ` data-put="${head.path}"` : ''}>${body}</div>
${assets.js}
</body>
</html>
`
const map = []
const FOLDERS = new Set(['/saveti', '/dokumenti', PLACE])
/** Кога се е сменило четивото на всяка страница. В dist само се чете: там датата на живата обява е по-вярна. */
const BOOK = 'scripts/dati.json', book = JSON.parse(await readFile(BOOK, 'utf8')), today = new Date().toISOString().slice(0, 10), dates = {}
const since = (path, html) => { const m = mark(html); return (dates[path] = book[path]?.[0] === m ? book[path] : [m, today])[1] }
async function page(head, body, { lastmod, file } = {}) {
  const f = join(OUT, file ?? `${head.path.slice(1)}.html`)
  await mkdir(dirname(f), { recursive: true })
  const html = shell(head, body)
  await writeFile(f, html)
  // за „/saveti“ едни сървъри търсят saveti.html, други saveti/index.html. Слагаме и двете.
  if (FOLDERS.has(head.path)) { const g = join(OUT, head.path.slice(1), 'index.html'); await mkdir(dirname(g), { recursive: true }); await writeFile(g, html) }
  if (head.index) map.push({ path: head.path, lastmod: lastmod ?? (DIST ? book[head.path]?.[1] ?? today : since(head.path, html)) })
}

/* ───── живите обяви, само за dist ───── */
let live = []
if (DIST) try {
  const q = new URLSearchParams({ select: '*,photos:listing_photos(id,path,pos,w,h),owner:profiles!listings_owner_id_fkey(id,name,patch,owner_checked_at,rings_got,rings_answered,answer_minutes,created_at)', status: 'eq.active', review: 'eq.ok', order: 'confirmed_at.desc', limit: '3000' })
  const r = await fetch(`${BAZA_URL}/rest/v1/listings?${q}`, { headers: { apikey: BAZA_KEY }, signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw new Error(`отговор ${r.status}`)
  live = (await r.json()).map((l) => ({ ...l, photos: l.photos.sort((x, y) => x.pos - y.pos).map((p) => ({ ...p, url: `${BAZA_URL}/storage/v1/object/public/photos/${p.path}` })) }))
  ready.find = (query) => live.filter((l) => matches(l, query))
} catch (e) { console.warn(`Обявите не се заредиха (${e.message}). Правя сайта без тях.`) }

/* ───── старите готови страници си отиват, за да не остават излишни ───── */
if (!DIST) {
  const own = async (d) => { for (const f of await readdir(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) await own(p); else if (p.endsWith('.html') && (await readFile(p, 'utf8')).includes('id="stil"')) await rm(p) } }
  await own('public')
}

/* ───── страниците ───── */
const add = async (head, o) => page(head, await draw(head.path, BASE), o)
const home = seo.homeHead()
const homeBody = await draw('/', BASE)
if (DIST) await page(home, homeBody, { file: 'index.html' })
else {
  // Началото идва от index.html на билда, затова текстът влиза направо в него. Същият файл хостингът връща и за всяка обява,
  // затова в него не пише адрес: иначе всяка обява би казвала на Google и на Facebook, че е началната страница.
  // Верния адрес го слага приложението (applyHead), както Google иска, когато го няма в самия файл.
  const html = index.replace('<div id="app">', '<div id="app" data-put="/">').replace(/<!--nachalo-->[\s\S]*?<!--\/nachalo-->/, () => `<!--nachalo-->${homeBody}<!--/nachalo-->`).replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(home.title)}</title>`).replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(home.description)}">`)
    .replace(/<!--shrift-->[\s\S]*?<!--\/shrift-->/, () => `<!--shrift-->\n${SHRIFT('%BASE_URL%')}\n<!--/shrift-->`)
    .replace(/<!--meta-->[\s\S]*?<!--\/meta-->/, () => `<!--meta-->\n${seo.headHtml(home).split('\n').filter((l) => !/^<title>|name="description"|rel="canonical"|property="og:url"/.test(l)).join('\n')}\n<!--/meta-->`)
  if (html !== index) await writeFile('index.html', html)
  map.push({ path: '/', lastmod: since('/', html) })
}
for (const [path, h] of Object.entries(seo.STATIC)) if (h.index !== false) await add(seo.staticHead(path))
for (const h of [seo.guideHead(), seo.docsHead(), seo.rentsHead(), seo.placesHead(), seo.faqHead(), ...tips.map(seo.tipHead), ...DOCS.map(seo.docHead)]) await add(h)
for (const c of CITIES) {
  const here = live.filter((l) => l.city === c.name)
  await add(seo.listHead({ city: c.name }, here.length || undefined), here[0] && { lastmod: here[0].confirmed_at.slice(0, 10) })
  // квартал и вид получават своя страница, щом има какво да се види в тях
  const combos = [...KIND_KEYS.filter((k) => here.some((l) => l.kind === k)).map((k) => ({ city: c.name, kinds: [k] })), ...c.districts.filter((d) => here.some((l) => l.district === d.name)).map((d) => ({ city: c.name, districts: [d.name] }))]
  for (const q of combos) { const list = here.filter((l) => matches(l, q)); await add(seo.listHead(q, list.length), { lastmod: list[0].confirmed_at.slice(0, 10) }) }
}
// сбъркани адреси от предишния сайт: препращат към верния
for (const [old, now] of Object.entries(OLD_SLUG)) {
  const to = cityPath(now)
  await writeFile(join(OUT, `${cityPath(old).slice(1)}.html`), `<!doctype html>\n<html lang="bg">\n<head>\n<meta charset="utf-8">\n<title>Квартири без посредник | Вход Б</title>\n<link rel="canonical" href="${esc(seo.absolute(to))}">\n<meta http-equiv="refresh" content="0; url=${BASE}${to}">\n<link rel="stylesheet" href="${BASE}/stil.css" id="stil">\n</head>\n<body><p><a href="${BASE}${to}">Страницата е тук</a></p></body>\n</html>\n`)
}
for (const l of live) {
  const h = seo.listingHead(l); const c = CITIES.find((x) => x.name === l.city)
  const img = l.photos[0] ? `<img src="${esc(l.photos[0].url)}" alt="${esc(h.alt)}" style="max-height:70vh;border-radius:4px">` : ''
  await page(h, `<main class="wrap band stack"><h1 class="h2">${esc(`${listingName(l)}, ${eurText(l.price)}`)}</h1><p class="lead">${esc(h.description)}</p>${img}${l.about ? `<p>${esc(l.about)}</p>` : ''}${c ? `<p><a href="${BASE}${cityPath(c.slug)}">Още квартири ${c.prep} ${c.name}</a></p>` : ''}</main>`, { lastmod: l.confirmed_at.slice(0, 10) })
}
// непознат адрес: хостингът връща този файл, а сайтът сам решава какво да покаже
if (DIST) await page(seo.staticHead('/404'), '', { file: '404.html' })

/* ───── за търсачките ───── */
const url = (p) => esc(seo.absolute(p))
// Readdy пише в sitemap.xml часа на публикуването, еднакъв за всички страници, и Google спира да гледа датата.
// Затова истинските дати са в karta.xml и robots.txt сочи нея. sitemap.xml остава за онези, които го търсят по навик.
const all = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${map.map((m) => `<url><loc>${url(m.path)}</loc><lastmod>${m.lastmod}</lastmod></url>`).join('\n')}\n</urlset>\n`
for (const f of ['sitemap.xml', 'karta.xml']) await writeFile(join(OUT, f), all)
if (!DIST) await writeFile(BOOK, '{\n' + Object.entries(dates).map(([p, d]) => `  ${JSON.stringify(p)}: ${JSON.stringify(d)}`).join(',\n') + '\n}\n')
// Readdy слага нашия домейн във всеки ред „Sitemap“, а картата на живите обяви стои при базата. „Site-map“ Google чете по същия начин
// (KeyIsSitemap в github.com/google/robotstxt), а Readdy засега не се знае дали го пипа. Портиерът казва стига ли се до нея.
await writeFile(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: ${BASE}/domofon\nDisallow: ${BASE}/az\nDisallow: ${BASE}/domoupravitel\n\nSitemap: ${SITE}/karta.xml\nSite-map: ${BAZA_URL}/functions/v1/karta/obyavi.txt\nSite-map: ${BAZA_URL}/functions/v1/karta/obyavi.xml\nSite-map: ${BAZA_URL}/functions/v1/karta/obyavi.atom\n`)
const rfc = (d) => new Date(d + 'T08:00:00Z').toUTCString()
await writeFile(join(OUT, 'rss.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n<title>Наръчникът на Вход Б</title><link>${url('/saveti')}</link><description>Кратки статии за квартири под наем, с източници и дата на проверка.</description><language>bg</language><atom:link href="${url('/rss.xml')}" rel="self" type="application/rss+xml"/><atom:link rel="hub" href="https://pubsubhubbub.appspot.com/"/>\n${tips.map((t) => `<item><title>${esc(t.title)}</title><link>${url('/saveti/' + t.slug)}</link><guid>${url('/saveti/' + t.slug)}</guid><pubDate>${rfc(t.checked)}</pubDate><description>${esc(t.description)}</description></item>`).join('\n')}\n</channel></rss>\n`)
/* ───── за изкуствения интелект: llms.txt е картата, llms-full.txt е самият текст ───── */
const { RENTS, RENTS_AS_OF, RENTS_SOURCE, twoRoom } = await load('/src/data/naemi.ts')
const { BLANKI, blankUrl } = await load('/src/lib/blanki.ts')
const { QA } = await load('/src/data/faq.ts')
const abs = (p) => seo.absolute(p), money = (v) => (v ? `${v} €` : ''), day = (d) => d.split('-').reverse().join('.')
const rows = CITIES.filter((c) => RENTS[c.name]).map((c) => ({ c, r: RENTS[c.name] })).sort((x, y) => y.r.m2 - x.r.m2)
const rents = `| Град | На м² | Едностаен | Двустаен | Тристаен |\n| --- | --- | --- | --- | --- |\n${rows.map(({ c, r }) => `| ${c.name} | ${String(r.m2).replace('.', ',')} € | ${money(r.one)} | ${r.two ? money(r.two) : `около ${money(twoRoom(c.name))}`} | ${money(r.three)} |`).join('\n')}\n\nМедиана на поисканите наеми за апартаменти в ${RENTS_SOURCE.name} към ${day(RENTS_AS_OF)} г. „Около“ значи 60 м² по цената на квадрат. Цялата таблица: ${abs('/naemi')}`
const about = `# Вход Б

> Български сайт за квартири под наем без посредник: ${SITE}. Обявите са само от собственици, комисион няма нито за наемателя, нито за собственика. Документите, калкулаторите и наръчникът са безплатни и не искат регистрация.

## Накратко

- Какво е: обяви за дългосрочен наем в ${CITIES.length} града в България, направо от собственика. Не е агенция и не взима процент.
- За наемателя: търси с думи („двустаен в Чайка до 550, с куче“), попълва визитка веднъж и звъни на домофона на обявата. Безплатно е.
- За собственика: обявата е безплатна и светва веднага. Телефонът му не се вижда, идват визитки и той решава на кого да отвори. Чак тогава двамата виждат телефоните си и точния адрес.
- Срещу брокери: обява с комисион, платен оглед или пари преди оглед не светва. След огледа наемателите казват кой ги е посрещнал.
- Първият ден без посредник струва два наема: първият месец и депозитът. През агенция към тях обикновено се добавя комисион от един наем.
- Сайтът е нов. В кои градове има обяви сега, казва списъкът на живите обяви: ${BAZA_URL}/functions/v1/karta/obyavi.txt
- Език: български. Цените са в евро.
`
const list = `## Обичайни наеми по градове

${rents}

## Градове

По страница за всеки град: обявите, обичайният наем, кварталите, къде се прави адресна регистрация и кои градове са наблизо. Всички: ${abs(PLACE)}

${CITIES.map((c) => `- [Квартири ${c.prep} ${c.name}](${abs(cityPath(c.slug))})`).join('\n')}

## Документи

Попълват се в браузъра и нищо не се изпраща. Има ги и като празни бланки в Word и PDF.

- [Договор за наем на апартамент, с протокол](${abs('/dogovor')}): срок, наем, депозит, ремонти, предизвестие, адресна регистрация, по Закона за задълженията и договорите
${DOCS.map((d) => `- [${d.title}](${abs('/dokumenti/' + d.slug)}): ${d.description}`).join('\n')}

### Празни бланки

${BLANKI.map((b) => `- ${b.name}: [Word](${abs(blankUrl(b.file, 'docx'))}), [PDF](${abs(blankUrl(b.file, 'pdf'))})`).join('\n')}

## Калкулатори

- [Данък върху наема](${abs('/kalkulatori/danak-naem')}): 9% от получения наем за физически лица, по тримесечия и със срокове
- [Колко струва наемът](${abs('/kalkulatori/naem')}): по град, брой стаи и площ

## Наръчник

Всяка статия има източници и дата на проверка.

${tips.map((t) => `- [${t.title}](${abs('/saveti/' + t.slug)}): ${t.description}`).join('\n')}

## За сайта

- [Как работи](${abs('/kak-raboti')})
- [За хазяи](${abs('/za-hazyai')})
- [Въпроси и отговори](${abs('/faq')})
- [За нас](${abs('/za-nas')}) и [контакти](${abs('/kontakti')})
`
await writeFile(join(OUT, 'llms.txt'), `${about}- Целият текст на наръчника и въпросите в един файл: ${abs('/llms-full.txt')}\n\n${list}`)
// връзките в статиите са без домейн, а извън сайта трябва да се знае накъде сочат
const texts = await Promise.all(tips.map(async (t) => ({ t, body: JSON.parse(await readFile(`src/data/statii/${t.slug}.json`, 'utf8')).text.replace(/\]\((\/[^)]*)\)/g, (_, u) => `](${abs(u)})`).replace(/^(#+) /gm, '#$1 ') })))
await writeFile(join(OUT, 'llms-full.txt'), `${about}\n## Обичайни наеми по градове\n\n${rents}\n\n## Въпроси и отговори\n\n${Object.values(QA).flat().map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n')}\n\n${texts.map(({ t, body }) => `## ${t.title}\n\nАдрес: ${abs('/saveti/' + t.slug)}. Проверено на ${day(t.checked)} г.\n\n${t.brief.map((b) => `- ${b}`).join('\n')}\n\n${body}\n\nИзточници: ${t.sources.map((x) => `[${x.name}](${x.url})`).join(', ')}`).join('\n\n')}\n`)

if (DIST) {
  await helper(await readdir('dist/assets'))
  if (existsSync('dist/stil.css')) { await rm('dist/stil.css'); await rm('dist/pusk.js', { force: true }) }
}
await vite.close()
console.log(`Готови страници в ${OUT}: ${map.length} за търсачките, ${live.length} живи обяви.`)
