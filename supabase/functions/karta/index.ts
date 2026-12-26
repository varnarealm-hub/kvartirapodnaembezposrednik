// Картата на живите обяви за търсачките. Сайтът е от готови файлове, а обявите идват и си отиват през деня,
// затова тяхната карта се прави тук и robots.txt я сочи. Отворена е за всички: в нея има само адреси, които и без това се виждат.
//   /karta/obyavi.xml  с дати и снимки
//   /karta/obyavi.txt  само адресите, по един на ред
//   /karta/obyavi.atom лента с новите обяви, за да ги научава Google веднага (WebSub)
//   POST /karta/nova   сайтът вика тук, щом някой пусне обява. Има ли наистина нова, решаваме по базата и казваме на Google и Bing.
import { HUB, KEY, NEWS, SITE, atom, news, plain, xml, type Row } from './karta.ts'

const BAZA = Deno.env.get('SUPABASE_URL') ?? ''
/** Публичният ключ на базата, същият като в сайта: вижда само светещите обяви */
const PUB = Deno.env.get('PUB_KEY') || 'sb_publishable_Orh3Ew9XSPwfdYQse4IKmg_vsXoIr_r'
const PAGE = 1000, MOST = 45

async function lit(since?: number): Promise<Row[]> {
  const rows: Row[] = []
  for (let i = 0; i < MOST; i++) {
    const q = new URLSearchParams({ select: 'code,kind,city,district,confirmed_at,published_at,price,area,photos:listing_photos(path,pos)', status: 'eq.active', review: 'eq.ok', order: 'confirmed_at.desc,code', limit: String(PAGE), offset: String(i * PAGE) })
    if (since) q.set('confirmed_at', `gt.${new Date(since).toISOString()}`)
    const r = await fetch(`${BAZA}/rest/v1/listings?${q}`, { headers: { apikey: PUB }, signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error(`базата отговори ${r.status}`)
    const part = await r.json() as Row[]
    rows.push(...part)
    if (part.length < PAGE) break
  }
  return rows
}

/** Какво вече сме казали. Помни се само докато функцията е будна, затова нищо не зависи от него: най-много да кажем едно и също два пъти. */
const told = new Map<string, number>()
const say = async (who: string, url: string, body: string, type: string) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': type }, body, signal: AbortSignal.timeout(10000) }).catch((e) => ({ ok: false, status: String(e) }))
  if (!r.ok) console.error(`${who} не прие новината`, r.status)
  return r.ok
}
async function nova() {
  const urls = news(await lit(Date.now() - NEWS), told, Date.now())
  if (!urls.length) return { novi: 0 }
  const [google, bing] = await Promise.all([
    say('Google', Deno.env.get('HUB_URL') || HUB, new URLSearchParams({ 'hub.mode': 'publish', 'hub.url': `${BAZA}/functions/v1/karta/obyavi.atom` }).toString(), 'application/x-www-form-urlencoded'),
    say('Bing', Deno.env.get('INDEXNOW_URL') || 'https://api.indexnow.org/indexnow', JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls }), 'application/json; charset=utf-8'),
  ])
  return { novi: urls.filter((u) => u.includes('/obyava/')).length, google, bing }
}

Deno.serve(async (req) => {
  if (!['GET', 'HEAD', 'POST'].includes(req.method)) return new Response(null, { status: 405, headers: { allow: 'GET, HEAD, POST' } })
  try {
    if (req.method === 'POST') return Response.json(await nova())
    const as = /\.(txt|atom)$/.exec(new URL(req.url).pathname)?.[1] ?? 'xml', rows = await lit(), self = `${BAZA}/functions/v1/karta/obyavi.atom`
    const body = as === 'txt' ? plain(rows) : as === 'atom' ? atom(rows, self) : xml(rows, `${BAZA}/storage/v1/object/public/photos`)
    const type = { txt: 'text/plain', atom: 'application/atom+xml', xml: 'text/xml' }[as]
    return new Response(req.method === 'HEAD' ? null : body, { headers: { 'content-type': `${type}; charset=utf-8`, 'cache-control': `public, max-age=${as === 'atom' ? 60 : 3600}`, ...(as === 'atom' ? { link: `<${HUB}>; rel="hub", <${self}>; rel="self"` } : {}) } })
  } catch (e) {
    // „опитай по-късно“, а не празна карта: иначе търсачката би решила, че обявите ги няма
    console.error('картата не се направи', e)
    return new Response('Опитай след малко.', { status: 503, headers: { 'retry-after': '600', 'content-type': 'text/plain; charset=utf-8' } })
  }
})
