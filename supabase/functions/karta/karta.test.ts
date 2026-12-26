import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CITIES } from '../../../src/data/cities'
import { KIND_KEYS } from '../../../src/data/dict'
import { cityPath, listingUrl as siteUrl } from '../../../src/lib/slug'
import { HUB, KEY, SITE, atom, cityUrl, listingUrl, news, plain, xml, type Row } from './karta'

const row = (x: Partial<Row>): Row => ({ code: 'PRA2DB', kind: 'two', city: 'Варна', district: 'Чайка', confirmed_at: '2026-12-26T10:00:00+00:00', photos: [], ...x })

/** Всеки отворен таг се затваря, и то в правилния ред */
const closes = (s: string) => {
  const open: string[] = []
  for (const [, end, tag] of s.replace(/<\?.*?\?>/, '').matchAll(/<(\/?)([\w:]+)[^>]*>/g)) if (!end) open.push(tag!); else if (open.pop() !== tag) return false
  return !open.length
}

describe('картата на живите обяви', () => {
  it('пише същите адреси като сайта, за всеки град, квартал и вид', () => {
    for (const c of CITIES) {
      expect(cityUrl(c.name)).toBe(SITE + cityPath(c.slug))
      for (const d of c.districts) for (const kind of KIND_KEYS) expect(listingUrl({ code: 'PRA2DB', kind, city: c.name, district: d.name })).toBe(SITE + siteUrl({ code: 'PRA2DB', kind, city: c.name, district: d.name }))
    }
    // кварталът се пише на ръка: всичко странно излиза от адреса
    for (const district of ['ж.к. „Люлин 7“', 'Sunny Day 3 & <b>', 'Ъгъла', '—']) expect(listingUrl(row({ district }))).toBe(SITE + siteUrl({ code: 'PRA2DB', kind: 'two', city: 'Варна', district }))
  })
  it('без обяви не е празна', () => {
    expect(xml([], 'https://x/photos').match(/<loc>/g)).toHaveLength(1)
    expect(plain([])).toBe(`${SITE}/kvartiri-bez-posrednik\n`)
  })
  it('градът се опреснява с най-новата обява, а корицата е първата снимка', () => {
    const s = xml([row({ photos: [{ path: 'a/2.jpg', pos: 1 }, { path: 'a/1.jpg', pos: 0 }] }), row({ code: 'OLD111', confirmed_at: '2026-12-01T10:00:00+00:00', photos: null })], 'https://x/photos')
    expect(s).toContain('/kvartiri-bez-posrednik/varna</loc><lastmod>2026-12-26</lastmod>')
    expect(s).toContain('/obyava/dvustaen-chayka-varna-pra2db</loc><lastmod>2026-12-26</lastmod><image:image><image:loc>https://x/photos/a/1.jpg</image:loc></image:image>')
    expect(s).toContain('/obyava/dvustaen-chayka-varna-old111</loc><lastmod>2026-12-01</lastmod></url>')
    expect(closes(s)).toBe(true)
  })
  it('без XML остават само адресите, по един на ред', () => {
    expect(plain([row({}), row({ city: 'София', district: 'Лозенец', kind: 'studio', code: 'SOF111' })])).toBe(['/kvartiri-bez-posrednik', '/kvartiri-bez-posrednik/varna', '/kvartiri-bez-posrednik/sofia', '/obyava/dvustaen-chayka-varna-pra2db', '/obyava/ednostaen-lozenets-sofia-sof111'].map((p) => SITE + p + '\n').join(''))
  })
  it('лентата казва кой известява, първо е най-новата обява, а странните знаци не я чупят', () => {
    const self = 'https://x/functions/v1/karta/obyavi.atom'
    const s = atom([row({ published_at: '2026-12-20T08:00:00+00:00', price: 550, area: 62 }), row({ code: 'NEW111', district: 'Бриз & <b>', published_at: '2026-12-26T09:30:15.123+00:00' })], self)
    expect(s).toContain(`<link rel="hub" href="${HUB}"/>`); expect(s).toContain(`<link rel="self" type="application/atom+xml" href="${self}"/>`)
    expect(s.indexOf('new111')).toBeLessThan(s.indexOf('pra2db')); expect(s).toContain('<title>Двустаен в Чайка, Варна, 550 € на месец</title>'); expect(s).toContain('<published>2026-12-26T09:30:15Z</published>')
    expect(s).not.toMatch(/<b>|undefined|Invalid/); expect(closes(s.replace(/<[^>]+\/>/g, ''))).toBe(true)
    expect(atom([], self)).toContain('<updated>'); expect(closes(atom([], self).replace(/<[^>]+\/>/g, ''))).toBe(true)
  })
  it('щом светне обява, казва нея, града и списъка, и то веднъж', () => {
    const now = Date.parse('2026-12-26T10:05:00Z'), told = new Map<string, number>()
    const rows = [row({}), row({ code: 'OLD111', confirmed_at: '2026-12-26T09:00:00+00:00' })]
    expect(news(rows, told, now)).toEqual(['/obyava/dvustaen-chayka-varna-pra2db', '/kvartiri-bez-posrednik/varna', '/kvartiri-bez-posrednik'].map((p) => SITE + p))
    expect(news(rows, told, now + 60000)).toEqual([])
    expect(news([...rows, row({ code: 'NEW222', city: 'София', district: 'Лозенец', confirmed_at: '2026-12-26T10:06:00+00:00' })], told, now + 60000)[0]).toBe(`${SITE}/obyava/dvustaen-lozenets-sofia-new222`)
    expect(news([], told, now)).toEqual([])
    news([], told, now + 3600000); expect(told.size).toBe(0)
  })
  it('ключът за IndexNow е същият, който стои на сайта', () => { expect(readFileSync(new URL(`../../../public/${KEY}.txt`, import.meta.url), 'utf8').trim()).toBe(KEY) })
})
