import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CITIES, REST } from '../data/cities'
import { NOTES } from '../data/gradove'
import { DISTRICT_RENTS, RENTS, roomRent, twoRoom } from '../data/naemi'
import { TIPS, tipBySlug } from '../data/saveti'
import { PREDMETI } from '../art/predmeti'
import { euro2, rentTax } from './danak'
import { DOCS, docText } from './docs'
import { readTip, split } from './front'
import { blocks, plain } from './md'
import { parse } from './parse'

const DIR = 'content/saveti/'
const files = readdirSync(DIR).filter((f) => f.endsWith('.md'))

describe('наръчникът', () => {
  it('списъкът е пресен: след промяна в content/saveti се пуска „npm run gotovi“', () => {
    expect(TIPS.map((t) => t.slug).sort()).toEqual(files.map((f) => f.slice(0, -3)).sort())
    for (const t of TIPS) {
      const raw = readFileSync(`${DIR}${t.slug}.md`, 'utf8')
      expect(t).toEqual(JSON.parse(JSON.stringify(readTip(t.slug, raw))))
      expect(JSON.parse(readFileSync(`src/data/statii/${t.slug}.json`, 'utf8')).text, t.slug).toBe(split(raw).body.replace(/\r/g, '').trim())
    }
  })
  it('всяка статия има кратко, източник, картинка и живи съседи', () => {
    for (const t of TIPS) {
      expect(t.brief.length, t.slug).toBeGreaterThanOrEqual(3); expect(t.sources.length, t.slug).toBeGreaterThan(0); expect(t.art in PREDMETI, t.art).toBe(true)
      for (const r of t.related) expect(tipBySlug(r), `${t.slug}: ${r}`).toBeDefined()
      expect(t.seo.length, t.slug).toBeLessThanOrEqual(62); expect(t.description.length, t.slug).toBeLessThanOrEqual(165)
      for (const s of t.sources) expect(s.url).toMatch(/^https:\/\//)
    }
  })
  it('текстът се чете без остатъци от разметка', () => {
    for (const f of files) {
      const list = blocks(split(readFileSync(DIR + f, 'utf8')).body)
      const all = list.flatMap((b) => (b.t === 'table' ? [...b.head, ...b.rows.flat()] : Array.isArray(b.x) ? b.x : [b.x])).map(plain).join('\n')
      expect(all.match(/\*\*|\]\(|^#|\|/m), f).toBeNull()
      for (const b of list) if (b.t === 'table') for (const r of b.rows) expect(r.length, f).toBe(b.head.length)
      const ids = list.flatMap((b) => ('id' in b ? [b.id] : [])); expect(new Set(ids).size, f).toBe(ids.length)
    }
  })
})

describe('градовете', () => {
  it('всеки има свои думи и нито една не се повтаря', () => {
    const tips = CITIES.map((c) => NOTES[c.slug]!)
    expect(tips.every(Boolean)).toBe(true)
    expect(new Set(tips.map((t) => t.about)).size).toBe(CITIES.length); expect(new Set(tips.map((t) => t.tip)).size).toBe(CITIES.length)
    expect(Object.keys(NOTES).length).toBe(CITIES.length)
  })
  it('наемите са за познати градове и двустайният е разумен', () => { for (const c of Object.keys(RENTS)) { expect(CITIES.some((x) => x.name === c), c).toBe(true); expect(twoRoom(c)!).toBeGreaterThan(200); expect(RENTS[c]!.ads).toBeGreaterThanOrEqual(20) } })
  it('търсенето с думи познава и малките, без да ги бърка', () => {
    for (const c of REST.filter((x) => x.name !== 'Гоце Делчев')) expect(parse(`двустаен ${c.prep} ${c.name}`).query.city, c.name).toBe(c.name)
    expect(parse('двустаен на раковски, софия').query.city).toBe('София')
    expect(parse('двустаен с баня и врата').query.city).toBeUndefined()
    expect(parse('двустаен гоце делчев').query).toMatchObject({ city: 'София', districts: ['Гоце Делчев'] })
    expect(parse('двустаен град Гоце Делчев').query.city).toBe('Гоце Делчев')
    expect(parse('kvartira v kazanlak do 300').query).toMatchObject({ city: 'Казанлък', max: 300 })
  })
})

describe('числата в статиите', () => {
  const rows = (slug: string, h: string) => { const list = blocks(split(readFileSync(`${DIR}${slug}.md`, 'utf8')).body); const i = list.findIndex((b) => b.t === 'h2' && b.x === h); const t = list.slice(i).find((b) => b.t === 'table'); return t?.t === 'table' ? t.rows : [] }
  it('наемите по квартали са същите и на страницата на града', () => {
    for (const [city, slug] of [['София', 'kvartali-na-sofia'], ['Варна', 'kvartali-na-varna'], ['Пловдив', 'kvartali-na-plovdiv']] as const) {
      expect(rows(slug, 'Колко е двустайният')).toEqual(DISTRICT_RENTS[city]!.map(([d, two, ads, as]) => [as ?? d, `${two} €`, String(ads)]))
      for (const [d] of DISTRICT_RENTS[city]!) expect(CITIES.find((c) => c.name === city)!.districts.some((x) => x.name === d), d).toBe(true)
    }
  })
  it('стаята е тристаен, разделен на трима', () => {
    const t = rows('staya-i-sakvartiranti', 'Колко струва стая'); expect(t.length).toBe(9)
    for (const [city, three, one] of t) { expect(`${RENTS[city!]!.three} €`).toBe(three); expect(`${roomRent(city!)} €`).toBe(one) }
  })
})

describe('документите', () => {
  it('стават и празни, и попълнени, във всеки случай', () => {
    for (const d of DOCS) {
      const pick = d.fields.find((f) => f.type === 'pick' || f.type === 'many')
      const cases = pick?.type === 'many' ? [pick.options!.map(([k]) => k).join('|'), ''] : (pick?.options ?? [['', '']]).map(([k]) => k)
      for (const k of cases) {
        const v = { ...d.start, ...(pick ? { [pick.k]: k } : {}) }
        const empty = docText(d, v)
        const full = docText(d, Object.fromEntries(d.fields.map((f) => [f.k, v[f.k] ?? (f.type === 'num' ? '520' : f.type === 'date' ? '2027-02-01' : 'Иван Петров')])))
        for (const t of [empty, full]) { expect(t, d.slug).not.toMatch(/undefined|NaN|null|\[object/); expect(t, d.slug).not.toMatch(/г\.\./) }
        expect(full.length).toBeGreaterThan(200)
      }
    }
  })
})

describe('данъкът върху наема', () => {
  it('е 9%, на тримесечия, последното с декларацията', () => {
    const t = rentTax(500, 1, 12)
    expect([t.total, t.tax, t.net]).toEqual([6000, 540, 5460]); expect(t.quarters.map((q) => q.tax)).toEqual([135, 135, 135, 135]); expect(t.discount).toBe(6.75)
    expect(rentTax(1000, 1, 12).tax).toBe(1080)
  })
  it('смята и непълна година', () => { const t = rentTax(300, 3, 7); expect(t.quarters.map((q) => q.rent)).toEqual([300, 900, 300, 0]); expect(t.tax).toBe(135); expect(rentTax(300, 3, 7, true).discount).toBe(0) })
  it('пише сумите по нашему', () => { expect(euro2(1080)).toBe('1\u00a0080\u00a0€'); expect(euro2(6.75)).toBe('6,75\u00a0€') })
})
