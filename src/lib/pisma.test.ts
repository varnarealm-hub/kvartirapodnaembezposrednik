import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { authLetters, html, plain } from '../../supabase/functions/pisma/letters.ts'
import { ASKED, FIELD, SIGNAL, WHY, newsLetters, type News } from '../../supabase/functions/pisma/news.ts'
import { ASK, FIX, FLAGS, REASONS } from '../data/dict'
import { logWhy, undoLabel } from '../desk/words'
import { keepWay, takeWay } from './natam'

const home = { code: 'B7XF5T', kind: 'two', city: 'Варна', district: 'Чайка', price: 1540, area: 58 }
const news = (x: Partial<News>): News => ({ id: 1, to: 'nikol@primer.bg', stop: 'chovek.all.podpis', kind: 'ring', body: null, ring: 'r1', who: 'Мария', note: null, card: null, home, ...x })
const DIR = 'supabase/migrations/'
/** Аргументите на едно повикване, разделени само по външните запетаи */
const args = (s: string) => { const out = ['']; let deep = 0; for (const c of s) { if (c === ')' && !deep) break; if (c === ',' && !deep) { out.push(''); continue } deep += c === '(' ? 1 : c === ')' ? -1 : 0; out[out.length - 1] += c } return out }
/** Видът е вторият аргумент на private.notify и първият на private.tell_admins и private.alert */
const kinds = new Set(readdirSync(DIR).flatMap((f) => readFileSync(DIR + f, 'utf8').split('\n')).filter((l) => !/create or replace|revoke/.test(l))
  .flatMap((l) => [...l.matchAll(/private\.(notify|tell_admins|alert)\(/g)].flatMap((m) => [...(args(l.slice(m.index + m[0].length))[m[1] === 'notify' ? 1 : 0] ?? '').matchAll(/(?<!= )'([a-z_]+)'/g)].map((x) => x[1]!))))

describe('писмата при съмнение', () => {
  const key = 'a.b.20270125.c'
  it('казва коя е обявата, чия е, защо и се решава с едно копче', () => {
    const [one] = newsLetters([news({ kind: 'doubt', stop: null, who: 'Злати', note: 'Агенция Мечта предлага. Виж www.mechta.bg', body: 'broker_words: агенция, agency_name: Топ Имоти, ООД, photo_twin', key })])
    expect(one!.letter.subject.replace(/\u00a0/g, ' ')).toBe('Съмнение: двустаен в Чайка, 1 540 €')
    expect(one!.letter.text[0]).toContain('Пусна я Злати. Обявата свети, нищо не е спряно.')
    expect(one!.letter.text[1]).toBe('Какво прави впечатление: в текста има дума като от агенция: „агенция“; името на профила прилича на фирма: „Топ Имоти, ООД“; снимка се повтаря в обява на друг човек.')
    expect(one!.letter.quote).toBe('Агенция Мечта предлага. Виж [линк]'); expect(one!.letter.button![1]).toBe(`https://kvartiribezposrednik.com/domoupravitel?klyuch=${key}`); expect(plain(one!.letter)).not.toContain('spri=')
  })
  it('сигнал, спряна обява и съмнение за човек', () => {
    const [r] = newsLetters([news({ kind: 'report', stop: null, body: 'broker: Вдигна ми агенция.', key })]); expect(r!.letter.text.join(' ')).toContain('Причината: това е брокер или агенция.'); expect(r!.letter.quote).toBe('Вдигна ми агенция.'); expect(r!.letter.button![1]).toContain('klyuch=')
    const [bare] = newsLetters([news({ kind: 'report', stop: null, body: 'scam' })]); expect(bare!.letter.quote).toBeUndefined(); expect(bare!.letter.button![1]).toContain('vid=asked')
    const [s] = newsLetters([news({ kind: 'auto_stop', stop: null, body: '3 различни хора сигнализираха.', key })]); expect(s!.letter.title).toBe('Сайтът спря обява'); expect(s!.letter.small).toContain('връщаш')
    const [m] = newsLetters([news({ kind: 'doubt_man', stop: null, home: null, body: 'u-1;Борис;rang_broker' })]); expect(m!.letter.text[0]).toBe('Собственик каза, че му звъни като брокер. Става дума за Борис, а звънецът вече е прибран.'); expect(m!.letter.button![1]).toContain('chovek=u-1')
    const [b] = newsLetters([news({ kind: 'doubt_man', stop: null, home: null, body: 'u-1;Борис;banned: 2 души казаха, че е посредник; провери.' })]); expect(b!.letter.subject).toBe('Сайтът спря профила на Борис'); expect(b!.letter.quote).toBe('2 души казаха, че е посредник; провери.')
    expect(Object.keys(SIGNAL).sort()).toEqual(Object.keys(REASONS).sort())
  })
})

describe('писмото за входа', () => {
  it('носи и копче, и код за преписване', () => {
    const [one] = authLetters({ email: 'ani@primer.bg' }, { token: '482913', token_hash: 'pkce_abc', email_action_type: 'signup' })
    expect(one!.letter.subject).toBe('482913 е кодът ти за Вход Б')
    expect(html(one!.letter)).toContain('>482913</div>'); expect(html(one!.letter)).toContain('/az?pismo=pkce_abc&amp;za=signup')
    expect(plain(one!.letter)).toContain('\n482913\n'); expect(plain(one!.letter)).toContain('/az?pismo=pkce_abc&za=signup')
    // в другите писма за входа код няма: там сайтът не пита за него
    for (const k of ['recovery', 'magiclink', 'email_change']) expect(html(authLetters({ email: 'a@b.bg' }, { token: '482913', token_hash: 'x', email_action_type: k })[0]!.letter), k).not.toContain('482913')
  })
  it('човекът се връща, докъдето е стигнал, и само на наша страница', () => {
    const box = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) })
    keepWay('/obyava/x?zvan=1'); expect(takeWay()).toBe('/obyava/x?zvan=1'); expect(takeWay()).toBeNull()
    keepWay('//chuzhd.bg'); expect(takeWay()).toBeNull(); keepWay('https://chuzhd.bg'); expect(takeWay()).toBeNull()
    keepWay('/pusni'); expect(takeWay(Date.now() + 3 * 86400000)).toBeNull(); box.set('vhodb-natam', '{'); expect(takeWay()).toBeNull()
    vi.unstubAllGlobals()
  })
})

describe('писмата', () => {
  // решенията по закон и писмата до домоуправителя нямат копче за отписване
  const LAW = ['held', 'review_no', 'removed', 'banned', 'unbanned', 'digest', 'doubt', 'doubt_man', 'auto_stop', 'report', 'letter', 'proof', 'hold']
  it('всяко известие от базата има писмо с копче и линк за спиране', () => {
    // тези две ги пише направо заявка, а не private.notify
    kinds.delete('left'); for (const k of ['match', 'how_was', 'digest']) kinds.add(k)
    for (const k of [...LAW, 'report_yes', 'report_no', 'edited']) expect(kinds.has(k), k).toBe(true)
    expect(kinds.size).toBeGreaterThan(22)
    for (const kind of kinds) {
      const [one] = newsLetters([news({ kind, body: '28.12 18:00', ...(LAW.includes(kind) && { stop: null }) })])
      expect(one, kind).toBeDefined()
      expect(one!.letter.button?.[1], kind).toMatch(/^https:\/\/kvartiribezposrednik\.com\//)
      expect(html(one!.letter) + plain(one!.letter), kind).not.toMatch(/undefined|null|NaN/)
      expect(plain(one!.letter).includes('/az?spri='), kind).toBe(!LAW.includes(kind))
    }
  })
  it('спряна обява или профил идва с причина и с начин да се възрази', () => {
    for (const kind of ['review_no', 'banned']) for (const auto of [true, false]) { const [one] = newsLetters([news({ kind, auto, stop: null, body: 'Снимките са чужди.' })]); expect(plain(one!.letter)).toContain('„Снимките са чужди.“'); expect(plain(one!.letter)).toMatch(auto ? /взе програма[\s\S]*шест месеца[\s\S]*съд/ : /взе човек[\s\S]*шест месеца[\s\S]*съд/) }
    const [held] = newsLetters([news({ kind: 'held', stop: null, body: 'hate_words,photo_twin' })])
    expect(held!.letter.text[0]).toBe('Автоматична проверка скри обявата за двустаен в Чайка, Варна: в текста има отказ заради произход или вяра, снимка се повтаря в обява на друг човек.')
    expect(Object.keys(WHY).sort()).toEqual(Object.keys(FLAGS).sort())
    for (const [k, v] of Object.entries(FLAGS)) expect(WHY[k]).toBe(v.charAt(0).toLowerCase() + v.slice(1))
  })
  it('седмичният отчет е няколко изречения, без празни числа', () => {
    const [w] = newsLetters([news({ kind: 'digest', stop: null, home: null, who: null, ring: null, body: '{"people":12,"all":340,"new":5,"live":41,"rings":88,"open":61,"seen":23,"rented":4,"refused":3,"stopped":1,"banned":1,"letters":2}' })])
    expect(w!.letter.text).toEqual(['Нови хора: 12. Общо: 340.', 'Нови обяви: 5. Светят сега: 41. Отдадени тази седмица: 4.', 'Звънения: 88. Отворени врати: 61. Огледи: 23.', 'Сайтът сам не пусна 3\u00a0обяви, свали 1\u00a0обява и спря 1\u00a0профил. Причините са в дневника и всичко може да се върне.', 'От теб се чака отговор на 2\u00a0писма.'])
    const [quiet] = newsLetters([news({ kind: 'digest', stop: null, home: null, body: null })])
    expect(plain(quiet!.letter)).toMatch(/не е спирал нищо[\s\S]*не се чака нищо/)
  })
  it('автоматиката говори с едни и същи думи навсякъде', () => {
    // каквото спира обява в базата, има обяснение как се оправя
    const sql = readFileSync(DIR + '20261226140000_avtopilot.sql', 'utf8')
    const judged = [...sql.slice(sql.indexOf('function private.judge('), sql.indexOf('function private.inspect(')).matchAll(/'\{"([a-z_]+)": ""\}'|jsonb_build_object\('([a-z_]+)'/g)].map((m) => m[1] ?? m[2]!)
    expect(judged.length).toBeGreaterThan(10)
    for (const k of judged) { expect(FLAGS[k], k).toBeDefined(); if (!['too_cheap', 'same_address', 'copy_text', 'reported'].includes(k)) expect(FIX[k] ?? ASK[k], k).toBeDefined() }
    // за едно и също нещо питат базата, сайтът и писмото, и нищо не е и въпрос, и отказ
    const asks = [.../in \(('broker_words'[^)]*)\)/.exec(sql)![1]!.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]!)
    expect(Object.keys(ASK).sort()).toEqual([...asks].sort()); expect([...ASKED].sort()).toEqual([...asks].sort())
    for (const k of asks) expect(FIX[k], k).toBeUndefined()
    const [q] = newsLetters([news({ kind: 'held', stop: null, body: 'agency_name' })]); expect(q!.letter.title).toBe('Жилището твое ли е?')
    expect(logWhy({ what: 'refused', note: 'agency_name: Топ Имоти, ООД, fee_words: комисион 50%, photo_twin' })).toBe('Името на профила прилича на фирма: „Топ Имоти, ООД“. В текста се иска комисион или платен оглед: „комисион 50%“. Снимка се повтаря в обява на друг човек.')
    expect(logWhy({ what: 'paused', note: 'said_rented' })).toBe('Няколко души казаха, че вече е отдадена.')
    expect(logWhy({ what: 'person', note: 'checked: true, max_live: 7, max_year: по правилото' })).toBe('проверен собственик: да, обяви наведнъж: 7, жилища за година: по правилото')
    expect(logWhy({ what: 'rules', note: 'cheap: 0.3, mail: week' })).toBe('ниска цена: под 30%, писма до мен: веднъж седмично')
    for (const k of ['title', 'price', 'free_from']) expect(logWhy({ what: 'edited', note: k })).toBe(FIELD[k])
    const home = { code: 'B7XF5T', kind: 'two', city: 'Варна', district: 'Чайка', price: 500, status: 'draft', review: 'ok' } as const
    expect([undoLabel({ what: 'refused', undone_at: null, home, user_id: 'x' }), undoLabel({ what: 'banned', undone_at: null, home: null, user_id: 'x' }), undoLabel({ what: 'stopped', undone_at: '2026-12-26', home, user_id: 'x' }), undoLabel({ what: 'stopped', undone_at: null, home: null, user_id: 'x' }), undoLabel({ what: 'refused', undone_at: null, home: { ...home, status: 'active' }, user_id: 'x' })]).toEqual(['Пусни я', 'Върни профила', null, null, null])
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
