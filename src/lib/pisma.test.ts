import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { html, plain } from '../../supabase/functions/pisma/letters.ts'
import { WHY, newsLetters, type News } from '../../supabase/functions/pisma/news.ts'
import { FLAGS } from '../data/dict'

const home = { code: 'B7XF5T', kind: 'two', city: 'Варна', district: 'Чайка', price: 1540, area: 58 }
const news = (x: Partial<News>): News => ({ id: 1, to: 'nikol@primer.bg', stop: 'chovek.all.podpis', kind: 'ring', body: null, ring: 'r1', who: 'Мария', note: null, card: null, home, ...x })
const DIR = 'supabase/migrations/'
const kinds = new Set(readdirSync(DIR).flatMap((f) => readFileSync(DIR + f, 'utf8').split('\n')).filter((l) => /private\.(notify|tell_admins)\(/.test(l) && !/create or replace|revoke/.test(l)).flatMap((l) => [...l.slice(l.search(/(notify|tell_admins)\(/)).matchAll(/(?<!= )'([a-z_]+)'/g)].map((m) => m[1]!)))

describe('писмата', () => {
  const LAW = ['held', 'review_no', 'banned', 'unbanned']
  it('всяко известие от базата има писмо с копче и линк за спиране', () => {
    kinds.delete('left'); kinds.add('match')
    for (const k of [...LAW, 'report_yes', 'report_no']) expect(kinds.has(k), k).toBe(true)
    expect(kinds.size).toBeGreaterThan(18)
    for (const kind of kinds) {
      const [one] = newsLetters([news({ kind, body: '28.12 18:00', ...(LAW.includes(kind) && { stop: null }) })])
      expect(one, kind).toBeDefined()
      expect(one!.letter.button?.[1], kind).toMatch(/^https:\/\/kvartiribezposrednik\.com\//)
      expect(html(one!.letter) + plain(one!.letter), kind).not.toMatch(/undefined|null|NaN/)
      expect(plain(one!.letter).includes('/az?spri='), kind).toBe(!LAW.includes(kind))
    }
  })
  it('спряна обява или профил идва с причина и с начин да се възрази', () => {
    for (const kind of ['review_no', 'banned']) { const [one] = newsLetters([news({ kind, stop: null, body: 'Снимките са чужди.' })]); expect(plain(one!.letter)).toContain('„Снимките са чужди.“'); expect(plain(one!.letter)).toMatch(/взе човек[\s\S]*шест месеца[\s\S]*съд/) }
    const [held] = newsLetters([news({ kind: 'held', stop: null, body: 'hate_words,too_cheap' })])
    expect(held!.letter.text[0]).toBe('Автоматична проверка скри обявата за двустаен в Чайка, Варна: в текста има отказ заради произход или вяра, цената е под 40% от средната за града.')
    expect(Object.keys(WHY).sort()).toEqual(Object.keys(FLAGS).sort())
    for (const [k, v] of Object.entries(FLAGS)) expect(WHY[k]).toBe(v.charAt(0).toLowerCase() + v.slice(1))
  })
  it('сигналът без профил получава потвърждение, което не може да се ползва за чужди думи', () => {
    const [ack] = newsLetters([news({ id: 0, letter: 'p1', kind: 'ack', stop: null, home: null, who: null, body: '/o/abc234' })])
    expect([ack!.ids, ack!.acks, ack!.letter.text[0]]).toEqual([[], ['p1'], 'За обява ABC234. Ще го прочете човек и ще ти пишем какво сме решили.'])
    const [odd] = newsLetters([news({ id: 0, letter: 'p2', kind: 'ack', stop: null, home: null, who: null, body: 'Купи тук zla.example' })])
    expect(plain(odd!.letter)).not.toMatch(/Купи|zla/)
  })
  it('чужд линк не минава през нашата поща, а имейл и дати остават', () => {
    const [one] = newsLetters([news({ who: 'zla-stranitsa.com', note: 'Виж https://zla.example/a?b=1 и www.zla.bg, пиши на ivan@abv.bg до 28.12 в 18.30 ч., т.е. утре.', card: { work: 'shop.zla.net/x' } })])
    const all = one!.letter.subject + html(one!.letter) + plain(one!.letter)
    expect(all).not.toMatch(/zla/)
    expect(one!.letter.quote).toBe('Виж [линк] и [линк] пиши на ivan@abv.bg до 28.12 в 18.30 ч., т.е. утре.')
  })
  it('каквото пишат хората, не става код в писмото', () => {
    const [one] = newsLetters([news({ kind: 'message', who: '<b>Иво</b>', note: '<img src=x onerror=alert(1)>\nвтори ред' })])
    expect(html(one!.letter)).toContain('&lt;img src=x onerror=alert(1)&gt;<br>втори ред')
    expect(html(one!.letter)).not.toContain('<b>Иво')
  })
  it('няколко нови квартири за един човек са едно писмо', () => {
    const out = newsLetters([1, 2, 3].map((id) => news({ id, kind: 'match', body: 'Варна', to: id === 3 ? 'drug@primer.bg' : 'nikol@primer.bg' })))
    expect(out.map((x) => [x.to, x.ids, x.letter.subject])).toEqual([['nikol@primer.bg', [1, 2], 'Светнаха 2 нови квартири'], ['drug@primer.bg', [3], 'Светна нова: двустаен в Чайка, Варна, 1 540 €']])
  })
})
