/**
 * След „vite build“ прави готова страница за всеки адрес, който хората споделят или намират в Google:
 * заглавие, описание, картинка, данни за търсачките и първи текст, преди да зареди останалото.
 * Живите обяви се теглят от базата. Ако тя не отговори, сайтът пак се прави, само без тях.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createServer } from 'vite'

const OUT = 'dist'
const vite = await createServer({ mode: 'production', server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const seo = await vite.ssrLoadModule('/src/seo.ts')
const { CITIES } = await vite.ssrLoadModule('/src/data/cities.ts')
const { KIND_KEYS } = await vite.ssrLoadModule('/src/data/dict.ts')
const { listingUrl, queryPath } = await vite.ssrLoadModule('/src/lib/slug.ts')
const { listingName, eurText } = await vite.ssrLoadModule('/src/lib/prerender.ts')
const env = vite.config.env
const SITE = seo.site()
const BASE = (env.VITE_BASE || '/').replace(/\/$/, '')

const template = await readFile(join(OUT, 'index.html'), 'utf8')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const a = (path, text) => `<li><a class="chip" href="${BASE}${esc(path)}">${esc(text)}</a></li>`
const first = (h1, lead, links = [], extra = '') => `<main class="wrap band stack"><h1 class="h2">${esc(h1)}</h1><p class="lead">${esc(lead)}</p>${extra}${links.length ? `<ul class="row">${links.join('')}</ul>` : ''}</main>`

async function page(head, body) {
  const html = template
    .replace(/<title>[\s\S]*?<\/title>\s*/, '').replace(/<meta name="description"[^>]*>\s*/, '')
    .replace('<!--meta-->', () => seo.headHtml(head))
    .replace('<div id="app"></div>', () => `<div id="app">${body}</div>`)
  const file = join(OUT, head.path === '/' ? 'index.html' : `${head.path.slice(1)}.html`)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, html)
}

/* ───── живите обяви ───── */
let live = []
try {
  if (!env.VITE_SUPABASE_URL) throw new Error('няма адрес на базата')
  const q = new URLSearchParams({ select: 'id,code,kind,city,district,title,about,area,floor,floors,price,deposit,furnished,free_from,status,review,created_at,published_at,confirmed_at,photos:listing_photos(path,pos)', status: 'eq.active', review: 'eq.ok', order: 'confirmed_at.desc', limit: '3000' })
  const r = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/listings?${q}`, { headers: { apikey: env.VITE_SUPABASE_KEY }, signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw new Error(`отговор ${r.status}`)
  live = (await r.json()).map((l) => ({ ...l, photos: l.photos.sort((x, y) => x.pos - y.pos).map((p) => ({ ...p, url: `${env.VITE_SUPABASE_URL}/storage/v1/object/public/photos/${p.path}` })) }))
} catch (e) { console.warn(`Обявите не се заредиха (${e.message}). Правя сайта без тях.`) }

/* ───── страниците ───── */
const map = []
const add = async (head, body, lastmod) => { await page(head, body); if (head.index) map.push({ path: head.path, lastmod }) }
const cityLinks = CITIES.map((c) => a(`/naem/${c.slug}`, `Квартири ${c.prep} ${c.name}`))

const home = seo.homeHead()
await add(home, first('Квартира направо от хазяина', home.description, cityLinks))
for (const path of Object.keys(seo.STATIC)) { const h = seo.staticHead(path); await add(h, first(h.title.replace(' | Вход Б', ''), h.description, path === '/tarsi' ? cityLinks : [])) }

for (const c of CITIES) {
  const here = live.filter((l) => l.city === c.name)
  const combos = [{ city: c.name }]
  for (const k of KIND_KEYS) if (here.some((l) => l.kind === k)) combos.push({ city: c.name, kinds: [k] })
  for (const d of c.districts) if (here.some((l) => l.district === d.name)) combos.push({ city: c.name, districts: [d.name] })
  for (const q of combos) {
    const list = here.filter((l) => (!q.kinds || q.kinds.includes(l.kind)) && (!q.districts || q.districts.includes(l.district)))
    const h = seo.listHead(q, list.length || undefined)
    const links = [...list.slice(0, 40).map((l) => a(listingUrl(l), `${listingName(l)}, ${eurText(l.price)}`)), ...(q.kinds || q.districts ? [a(`/naem/${c.slug}`, `Всички ${c.prep} ${c.name}`)] : c.districts.map((d) => a(queryPath({ city: c.name, districts: [d.name] }), d.name)))]
    await add(h, first(seo.listName(q), h.description, links), list[0]?.confirmed_at?.slice(0, 10))
  }
}
for (const l of live) {
  const h = seo.listingHead(l)
  const img = l.photos[0] ? `<img src="${esc(l.photos[0].url)}" alt="${esc(h.alt)}" style="max-height:70vh;border-radius:4px">` : ''
  await add(h, first(`${listingName(l)}, ${eurText(l.price)}`, h.description, [], `${img}${l.about ? `<p>${esc(l.about)}</p>` : ''}`), l.confirmed_at.slice(0, 10))
}

// непознат адрес: GitHub Pages връща този файл, а сайтът сам решава какво да покаже
const lost = seo.staticHead('/404')
await page(lost, '')

/* ───── за търсачките ───── */
const today = new Date().toISOString().slice(0, 10)
if (/^https?:/.test(SITE)) {
  await writeFile(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${map.map((m) => `<url><loc>${esc(seo.absolute(m.path === '/' ? '/' : m.path))}</loc><lastmod>${m.lastmod ?? today}</lastmod></url>`).join('\n')}\n</urlset>\n`)
}
await writeFile(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: ${BASE}/domofon\nDisallow: ${BASE}/az\nDisallow: ${BASE}/domoupravitel\n${/^https?:/.test(SITE) ? `\nSitemap: ${SITE}/sitemap.xml\n` : ''}`)

// новата версия на сайта изчиства старата от телефона
const names = (await readdir(join(OUT, 'assets'))).sort().join('|')
const sw = join(OUT, 'sw.js')
await writeFile(sw, (await readFile(sw, 'utf8')).replace('__V__', createHash('sha256').update(names).digest('hex').slice(0, 10)))
await vite.close()
console.log(`Готови страници: ${map.length} за търсачките, ${live.length} живи обяви.`)
if (!/^https?:/.test(SITE)) console.log('Няма VITE_SITE_URL, затова пропуснах картата на сайта и пълните адреси на картинките.')
