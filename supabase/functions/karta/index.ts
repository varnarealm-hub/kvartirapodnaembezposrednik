// Картата на живите обяви за търсачките. Сайтът е от готови файлове, а обявите идват и си отиват през деня,
// затова тяхната карта се прави тук и robots.txt я сочи. Отворена е за всички: в нея има само адреси, които и без това се виждат.
//   /karta/obyavi.xml  с дати и снимки
//   /karta/obyavi.txt  само адресите, по един на ред
//   /karta/obyavi.atom лента с новите обяви, за да ги научава Google веднага (WebSub)
import { HUB, atom, plain, xml, type Row } from './karta.ts'

const BAZA = Deno.env.get('SUPABASE_URL') ?? ''
/** Публичният ключ на базата, същият като в сайта: вижда само светещите обяви */
const PUB = Deno.env.get('PUB_KEY') || 'sb_publishable_Orh3Ew9XSPwfdYQse4IKmg_vsXoIr_r'
const PAGE = 1000, MOST = 45

async function lit(): Promise<Row[]> {
  const rows: Row[] = []
  for (let i = 0; i < MOST; i++) {
    const q = new URLSearchParams({ select: 'code,kind,city,district,confirmed_at,published_at,price,area,photos:listing_photos(path,pos)', status: 'eq.active', review: 'eq.ok', order: 'confirmed_at.desc,code', limit: String(PAGE), offset: String(i * PAGE) })
    const r = await fetch(`${BAZA}/rest/v1/listings?${q}`, { headers: { apikey: PUB }, signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error(`базата отговори ${r.status}`)
    const part = await r.json() as Row[]
    rows.push(...part)
    if (part.length < PAGE) break
  }
  return rows
}

Deno.serve(async (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } })
  try {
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
