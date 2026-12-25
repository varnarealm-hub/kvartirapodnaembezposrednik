import { describe, expect, it } from 'vitest'
import { contract, contractText, dealFrom, euroWords } from './contract'
import { m2Verdict, yearCost } from './cost'
import { dhash } from './photo'
import { matches } from './match'
import { buildExamples } from '../data/examples'
import { CITIES, PLACES } from '../data/cities'

describe('истинската цена', () => {
  it('януари е най-скъп, лятото е наем плюс летни сметки', () => {
    const c = yearCost({ price: 520, fee: 12, bills_summer: 60, bills_winter: 115 })
    expect(c.months[0]!.total).toBe(647)
    expect(c.months[6]!.total).toBe(592)
    expect(c.topAt).toBe(0)
    expect(c.low).toBe(592)
  })
  it('не измисля сметки', () => expect(yearCost({ price: 400, fee: 0, bills_summer: null, bills_winter: null }).known).toBe(false))
  it('подозрително евтино', () => expect(m2Verdict(3, 9.6).key).toBe('odd'))
})

describe('договор', () => {
  it('сумите са и с думи', () => {
    expect(euroWords(520)).toContain('петстотин и двадесет евро')
    expect(euroWords(1250)).toContain('хиляда двеста и петдесет евро')
    expect(euroWords(2000)).toContain('две хиляди евро')
    expect(euroWords(485)).toContain('четиристотин осемдесет и пет евро')
    expect(euroWords(1100)).toContain('хиляда и сто евро')
  })
  it('изчислява края на срока', () => {
    const d = { ...dealFrom(null), from: '2027-01-15', months: 12 }
    expect(contract(d).clauses[1]!.p[0]).toContain('от 15 януари 2027 г. до 14 януари 2028 г.')
  })
  it('клаузите следват избора', () => {
    const d = dealFrom(null)
    expect(contractText({ ...d, registration: true })).toContain('настоящ адрес')
    expect(contractText({ ...d, registration: false })).toContain('Не дава съгласие за адресна регистрация')
    expect(contractText({ ...d, deposit: 0 })).toContain('депозит не се дължи')
  })
})

describe('снимки', () => {
  const img = (f: (x: number, y: number) => number) => { const a = new Uint8ClampedArray(9 * 8 * 4); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const v = f(x, y); a.set([v, v, v, 255], (y * 9 + x) * 4) } return a }
  const dist = (a: bigint, b: bigint) => BigInt.asUintN(64, a ^ b).toString(2).replace(/0/g, '').length
  it('същата снимка, малко по-светла, има същия отпечатък', () => {
    const f = (x: number, y: number) => 100 + Math.sin(x * 1.7 + y) * 60 + y * 5
    expect(dist(dhash(img(f)), dhash(img((x, y) => f(x, y) * 0.9 + 12)))).toBeLessThanOrEqual(3)
    expect(dist(dhash(img(f)), dhash(img((x, y) => 100 + Math.cos(x * 2.9 - y * 2) * 70)))).toBeGreaterThan(12)
  })
})

describe('данни', () => {
  it('примерите сочат към съществуващи градове и квартали', () => {
    for (const l of buildExamples()) {
      const c = CITIES.find((x) => x.name === l.city)
      expect(c, l.city).toBeTruthy()
      expect(c!.districts.some((d) => d.name === l.district), `${l.city} ${l.district}`).toBe(true)
      expect(l.photos.length).toBeGreaterThanOrEqual(3)
    }
    const codes = buildExamples().map((l) => l.code)
    expect(new Set(codes).size).toBe(codes.length)
  })
  it('местата са в познати градове', () => { for (const p of PLACES) expect(CITIES.some((c) => c.name === p.city)).toBe(true) })
  it('филтърът пази думата си', () => {
    const l = buildExamples()[0]!
    expect(matches(l, { city: 'Варна', max: 550, pets: true })).toBe(true)
    expect(matches(l, { max: 400 })).toBe(false)
    expect(matches(l, { perks: ['garage'] })).toBe(false)
  })
})
