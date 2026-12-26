import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SITE_URL } from '../adres'
import { CITIES, OLD_SLUG } from '../data/cities'
import { buildExamples } from '../data/examples'
import { TIPS } from '../data/saveti'
import { DOCS } from '../lib/docs'
import { listingUrl, queryPath } from '../lib/slug'

// Сървърът на Readdy чете адресите направо от този файл и връща 404 за всичко, което не познае в него
const source = readFileSync('src/router/config.tsx', 'utf8')
const paths = [...source.matchAll(/path: '([^']+)'/g)].map((m) => m[1]!).filter((p) => p !== '*')
const known = (u: string) => paths.some((p) => new RegExp(`^${p.replace(/:[a-zA-Z]+/g, '[^/]+')}$`).test(u))
const map = [...readFileSync('public/karta.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!)
const pages = map.map((u) => u.slice(SITE_URL.length) || '/')
const html = (p: string) => readFileSync(p === '/' ? 'index.html' : `public${p}.html`, 'utf8')

describe('адресите на страниците', () => {
  it('са без съкратени части', () => { expect(paths.length).toBeGreaterThan(40); expect(paths.filter((p) => /[?*]/.test(p))).toEqual([]) })
  it('покриват градове, квартали, видове и обяви', () => {
    for (const c of CITIES) {
      expect(known(queryPath({ city: c.name }))).toBe(true)
      expect(known(queryPath({ city: c.name, districts: [c.districts[0]!.name] }))).toBe(true)
      expect(known(queryPath({ city: c.name, districts: [c.districts[0]!.name], kinds: ['two'] }))).toBe(true)
    }
    for (const l of buildExamples()) expect(known(listingUrl(l))).toBe(true)
  })
  it('адресите отпреди нас още водят някъде: Google ги помни', () => {
    const OLD = ['/kvartiri-bez-posrednik', '/saveti', '/saveti/skriti-taksi-i-komisioni', '/saveti/naemodatel-bez-agencia', '/saveti/kvartira-za-studenti', '/saveti/ot-ogled-do-dogovor', '/saveti/kak-da-razpoznam-broker', '/faq', '/kak-raboti', '/kontakti', '/biskvitki', '/dostapnost', '/obshi-usloviya', '/politika-za-poveritelnost', '/pravila-za-sadarzhanie', '/pravna-informaciya']
    const TOWNS = 'bozhurishte devnya varna ruse sevlievo bankya bansko novi-iskar veliko-tarnovo berkovitsa burgas plovdiv targovishte beloslav gabrovo haskovo rakovski pernik shumen smolyan sofia stara-zagora tryavna apriltsi blagoevgrad botevgrad dobrich dolna-mitropolia dragoman dryanovo elena godech kardzhali koprivshtitsa kostinbrod nesebar pleven pomorie pravets razgrad silistra sliven sveti-vlas svilengrad svishtov svoge troyan varshets vidin vratsa yambol'.split(' ').map((t) => `/kvartiri-bez-posrednik/${t}`)
    for (const u of [...OLD, ...TOWNS]) expect(pages, u).toContain(u)
    expect(known('/tarsene')).toBe(true)
    for (const [old, now] of Object.entries(OLD_SLUG)) expect(html(`/kvartiri-bez-posrednik/${old}`)).toContain(`url=/kvartiri-bez-posrednik/${now}`)
  })
})

describe('каквото Readdy търси', () => {
  const read = (p: string) => readFileSync(p, 'utf8')
  it('навигацията, пътят и трите реда са си на мястото', () => {
    expect(read('src/router/index.ts')).toContain('export const navigatePromise')
    expect(read('src/App.tsx')).toContain('<BrowserRouter basename={__BASE_PATH__}>')
    const css = read('src/index.css')
    for (const l of ['base', 'components', 'utilities']) expect(css).toContain(`@tailwind ${l};`)
  })
  it('сайтът се прави само от src и public: другите папки Readdy не взима', () => {
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${d}/${f.name}`) : [`${d}/${f.name}`]))
    for (const f of walk('src').filter((x) => /\.tsx?$/.test(x) && !x.includes('.test.'))) {
      const s = read(f); const depth = f.split('/').length - 2
      for (const m of s.matchAll(/(?:from|import|glob(?:<[^>]*>)?)\s*\(?\s*['"]([^'"]+)['"]/g)) { const p = m[1]!; expect(p.startsWith('/') && !p.startsWith('/src'), `${f}: ${p}`).toBe(false); expect((p.match(/\.\.\//g) ?? []).length, `${f}: ${p}`).toBeLessThanOrEqual(depth) }
    }
  })
  it('нашите стилове влизат след неговите', () => {
    expect(read('src/index.css')).not.toMatch(/^@import/m)
    const main = read('src/main.tsx')
    for (const f of ['tokens', 'base', 'app', 'pages']) expect(main.indexOf(`./styles/${f}.css`)).toBeGreaterThan(main.indexOf("import './index.css'"))
    // а ако все пак дойдат след нашите, „body“ отпред пази заглавията и връзките
    const base = read('src/styles/base.css')
    for (const t of ['h1', 'h2', 'h3', 'a']) expect(base).toMatch(new RegExp(`body ${t}[ ,{]`))
  })
  it('буквите стоят в самата страница и смяната на стила не ги тегли наново', () => {
    expect(read('src/main.tsx')).not.toContain("import './styles/fonts.css'")
    for (const f of ['index.html', 'public/saveti.html', 'public/dogovor.html']) expect(read(f)).toMatch(/<style id="shrift">[^<]*Sofia Sans Extra Condensed Variable/)
    // широчина в „ch“ се мени, щом пристигне истинският шрифт, и редовете подскачат
    for (const f of ['base', 'app', 'pages']) expect(read(`src/styles/${f}.css`)).not.toMatch(/[\d.]ch\b/)
  })
})

describe('готовите страници', () => {
  it('картата за Google има всички градове, статии и документи и само познати адреси', () => {
    expect(map.every((u) => u.startsWith(SITE_URL))).toBe(true)
    expect(pages.filter((p) => !known(p))).toEqual([])
    for (const u of [...CITIES.map((c) => queryPath({ city: c.name })), ...TIPS.map((t) => `/saveti/${t.slug}`), ...DOCS.map((d) => `/dokumenti/${d.slug}`)]) expect(pages, u).toContain(u)
    expect(new Set(pages).size).toBe(pages.length)
    const robots = readFileSync('public/robots.txt', 'utf8')
    expect(robots).toContain(`Sitemap: ${SITE_URL}/karta.xml`); for (const as of ['txt', 'xml', 'atom']) expect(robots).toMatch(new RegExp(`^Site-map: https://[a-z]+\\.supabase\\.co/functions/v1/karta/obyavi\\.${as}$`, 'm'))
    // Readdy презаписва датите в sitemap.xml, затова адресите трябва да са същите, а на датите вярваме само в karta.xml
    expect(readFileSync('public/sitemap.xml', 'utf8')).toBe(readFileSync('public/karta.xml', 'utf8'))
  })
  it('всяка е налице, с едно главно заглавие, свое описание и своя картинка', () => {
    const titles = new Map<string, string>(); const texts = new Map<string, string>()
    for (const p of pages) {
      const s = html(p)
      expect(s.match(/<h1[ >]/g)?.length, p).toBe(1)
      const title = /<title>([^<]+)<\/title>/.exec(s)![1]!; const text = /<meta name="description" content="([^"]+)"/.exec(s)![1]!
      expect(titles.get(title), `${p} и ${titles.get(title)}: еднакво заглавие`).toBeUndefined(); titles.set(title, p)
      expect(texts.get(text), `${p} и ${texts.get(text)}: еднакво описание`).toBeUndefined(); texts.set(text, p)
      // началната страница е и файлът, който хостингът връща за всяка обява: пише ли в нея адрес, всяка обява ще казва, че е тя
      if (p === '/') expect(s).not.toMatch(/rel="canonical"|property="og:url"/)
      else expect(s, p).toContain(`<link rel="canonical" href="${SITE_URL}${p}">`)
      const img = /<meta property="og:image" content="([^"]+)"/.exec(s)![1]!.slice(SITE_URL.length)
      expect(existsSync('public' + img), `${p}: ${img}`).toBe(true)
    }
  })
  it('заглавията и описанията се събират в Google, а подзаглавията не прескачат', () => {
    for (const p of pages) {
      const s = html(p); const un = (x: string) => x.replace(/&amp;/g, '&').replace(/&quot;/g, '"')
      const title = un(/<title>([^<]+)<\/title>/.exec(s)![1]!); const text = un(/<meta name="description" content="([^"]+)"/.exec(s)![1]!)
      expect(title.length, `${p}: ${title}`).toBeLessThanOrEqual(60)
      expect(text.length, `${p}: ${text}`).toBeLessThanOrEqual(160); expect(text.length, `${p}: ${text}`).toBeGreaterThanOrEqual(50)
      const levels = [...(/<main[^>]*>([\s\S]*)<\/main>/.exec(s)![1]!).matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]))
      levels.forEach((n, i) => expect(n - (levels[i - 1] ?? 0), `${p}: подзаглавие ${n} след ${levels[i - 1] ?? 0}`).toBeLessThanOrEqual(1))
    }
  })
  it('не пращат Google в празни страници: сочат само към картата, към файлове и към няколко работни адреса', () => {
    const own = new Set([...pages, '/tarsi', '/lyubimi', '/domofon', '/az']); const extra = new Set<string>()
    for (const p of pages) for (const m of html(p).matchAll(/<a [^>]*href="(\/[^"#?]*)/g)) { const u = m[1]!.replace(/(.)\/$/, '$1'); if (!own.has(u) && !/\.(docx|pdf|png|xml|txt)$/.test(u)) extra.add(u) }
    expect([...extra]).toEqual([])
  })
  it('ключът за Bing е във файл със същото име', () => {
    const keys = readdirSync('public').filter((f) => /^[0-9a-f]{32}\.txt$/.test(f))
    expect(keys.length).toBe(1); expect(readFileSync(`public/${keys[0]}`, 'utf8')).toBe(keys[0]!.slice(0, 32))
  })
  it('llms.txt сочи само към истински адреси, а пълният текст има всяка статия', () => {
    const list = readFileSync('public/llms.txt', 'utf8'), full = readFileSync('public/llms-full.txt', 'utf8')
    for (const m of list.matchAll(/\]\((https:[^)]+)\)/g)) { const u = m[1]!.slice(SITE_URL.length); expect(m[1], u).toContain(SITE_URL); expect(pages.includes(u) || existsSync('public' + u), u).toBe(true) }
    for (const t of TIPS) expect(full, t.slug).toContain(`## ${t.title}`)
    for (const c of CITIES) expect(list, c.name).toContain(`/${c.slug})`)
  })
  it('връзките в тях водят до страници, които ги има', () => {
    const files = new Set(readdirSync('public').map((f) => '/' + f))
    const lost = new Set<string>()
    for (const p of pages) for (const m of html(p).matchAll(/<a [^>]*href="(\/[^"#?]*)/g)) { const u = m[1]!.replace(/(.)\/$/, '$1'); if (!known(u) && !files.has(u) && !existsSync('public' + u)) lost.add(`${p} → ${u}`) }
    expect([...lost]).toEqual([])
  })
  it('няма дълги тирета, стрелки и празни обещания', () => {
    for (const p of pages) { const t = html(p).replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' '); expect(t.match(/—|→|най-добрият сайт|№1 в/g), p).toBeNull() }
  })
})
