import { describe, expect, it } from 'vitest'
import { CITIES } from '../data/cities'
import { KIND_KEYS } from '../data/dict'
import { buildExamples } from '../data/examples'
import { homeHead, headHtml, listHead, listingHead } from '../seo'
import { KIND_SLUG, codeFrom, listingSlug, queryFromPath, queryPath, slug } from './slug'

describe('адреси', () => {
  it('транслитерира по закона', () => {
    expect(['Чайка', 'София', 'Младост 1', 'Св. Константин и Елена', 'Кършияка', 'Щъркелово гнездо', 'Гръцка махала'].map(slug))
      .toEqual(['chayka', 'sofia', 'mladost-1', 'sv-konstantin-i-elena', 'karshiyaka', 'shtarkelovo-gnezdo', 'gratska-mahala'])
  })
  it('градовете ползват същото правило', () => { for (const c of CITIES) expect(c.slug, c.name).toBe(slug(c.name)) })
  it('няма два квартала с еднакъв адрес, нито квартал с адрес на вид жилище', () => {
    for (const c of CITIES) { const s = [...c.districts.map((d) => slug(d.name)), ...KIND_KEYS.map((k) => KIND_SLUG[k])]; expect(new Set(s).size, c.name).toBe(s.length); expect(s.every((x) => /^[a-z0-9-]+$/.test(x))).toBe(true) }
  })
  it('отива и се връща', () => {
    for (const c of CITIES) for (const d of c.districts) for (const k of KIND_KEYS) {
      const q = { city: c.name, districts: [d.name], kinds: [k] }
      const [, , city, a, b] = queryPath(q).split('/')
      expect(queryFromPath(city!, a, b)).toEqual(q)
    }
    expect(queryPath({ city: 'Варна' })).toBe('/kvartiri-bez-posrednik/varna')
    expect(queryPath({ city: 'Варна', kinds: ['two'], sort: 'new' })).toBe('/kvartiri-bez-posrednik/varna/dvustaen')
    expect(queryPath({ city: 'Варна', max: 500 })).toBe('/tarsi?grad=%D0%92%D0%B0%D1%80%D0%BD%D0%B0&do=500')
    expect(queryPath({})).toBe('/tarsi')
    expect(queryFromPath('varna', 'nyama-takav')).toBeNull()
    expect(queryFromPath('tokio')).toBeNull()
  })
  it('обявата се намира по кода накрая', () => {
    const l = buildExamples()[0]!
    expect(listingSlug(l)).toBe('dvustaen-chayka-varna-pra2db')
    expect(codeFrom(listingSlug(l))).toBe(l.code)
    expect(codeFrom('PRA2DB')).toBe('PRA2DB')
  })
})

describe('как изглеждаме отвън', () => {
  it('има заглавие, описание и картинка', () => {
    const h = listHead({ city: 'Варна', districts: ['Чайка'], kinds: ['two'] }, 3)
    expect(h.title).toBe('Двустайни апартаменти под наем в Чайка, Варна от собственик | Вход Б')
    expect(h.image).toBe('/og/varna.png')
    expect(h.index).toBe(true)
    expect(listHead({ city: 'Варна', districts: ['Чайка'] }, 0).index).toBe(false)
    expect(listHead({ city: 'Варна', max: 400 }, 5).index).toBe(false)
    for (const x of [homeHead(), h]) { expect(x.title.length).toBeLessThan(75); expect(x.description.length).toBeLessThan(230) }
  })
  it('примерните обяви не влизат в търсачките', () => { expect(listingHead(buildExamples()[0]!).index).toBe(false) })
  it('чужд текст не чупи страницата', () => {
    const l = { ...buildExamples()[0]!, example: false, title: '"><script>alert(1)</script>', about: '</script><b>' }
    const html = headHtml(listingHead(l))
    expect(html).not.toContain('<script>alert')
    expect(html).not.toContain('</script><b>')
  })
})
