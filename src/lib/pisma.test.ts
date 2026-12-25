import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { html, plain } from '../../supabase/functions/pisma/letters.ts'
import { newsLetters, type News } from '../../supabase/functions/pisma/news.ts'

const home = { code: 'B7XF5T', kind: 'two', city: 'Варна', district: 'Чайка', price: 1540, area: 58 }
const news = (x: Partial<News>): News => ({ id: 1, to: 'nikol@primer.bg', stop: 'chovek.all.podpis', kind: 'ring', body: null, ring: 'r1', who: 'Мария', note: null, card: null, home, ...x })
const DIR = 'supabase/migrations/'
const kinds = new Set(readdirSync(DIR).flatMap((f) => readFileSync(DIR + f, 'utf8').split('\n')).filter((l) => /private\.(notify|tell_admins)\(/.test(l) && !/create or replace|revoke/.test(l)).flatMap((l) => [...l.slice(l.search(/(notify|tell_admins)\(/)).matchAll(/(?<!= )'([a-z_]+)'/g)].map((m) => m[1]!)))

describe('писмата', () => {
  it('всяко известие от базата има писмо с копче и линк за спиране', () => {
    kinds.delete('left'); kinds.add('match')
    expect(kinds.size).toBeGreaterThan(18)
    for (const kind of kinds) {
      const [one] = newsLetters([news({ kind, body: '28.12 18:00' })])
      expect(one, kind).toBeDefined()
      expect(one!.letter.button?.[1], kind).toMatch(/^https:\/\/kvartiribezposrednik\.com\//)
      expect(html(one!.letter) + plain(one!.letter), kind).not.toMatch(/undefined|null|NaN/)
      expect(plain(one!.letter), kind).toContain('/az?spri=')
    }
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
