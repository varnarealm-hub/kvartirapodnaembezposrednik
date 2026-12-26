import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SITE_URL } from '../adres'
import { BLANKI } from './blanki'
import { contract, contractWord, dealFrom } from './contract'
import { DOCS, blankOf, docWord } from './docs'
import { word } from './word'

const text = (b: Uint8Array) => new TextDecoder().decode(b)
const from = (to: string) => SITE_URL.replace(/^https:\/\//, '') + to

describe('файлът за Word', () => {
  it('е цял zip с нужните части и пази кирилицата и особените знаци', () => {
    const b = word({ title: 'Договор & протокол', blocks: [{ p: 'Наем < 500 € за „Чайка“' }, { table: { head: ['Какво', 'Колко'], rows: [['Ключове', '2']] } }, { sign: ['Дал:', 'Взел:'] }] }, from('/dogovor'))
    const v = new DataView(b.buffer); const end = b.length - 22
    expect(v.getUint32(0, true)).toBe(0x04034b50); expect(v.getUint32(end, true)).toBe(0x06054b50)
    const parts = v.getUint16(end + 10, true); let at = v.getUint32(end + 16, true); const names: string[] = []
    for (let i = 0; i < parts; i++) { expect(v.getUint32(at, true)).toBe(0x02014b50); const n = v.getUint16(at + 28, true); names.push(text(b.slice(at + 46, at + 46 + n))); const start = v.getUint32(at + 42, true); expect(v.getUint32(start, true)).toBe(0x04034b50); at += 46 + n }
    expect(at).toBe(end); expect(names).toContain('[Content_Types].xml'); expect(names).toContain('word/document.xml')
    expect(text(b)).toContain('Договор &amp; протокол'); expect(text(b)).toContain('Наем &lt; 500 € за „Чайка“')
  })
  it('носи каквото е попълнено, а празната бланка няма чужди числа', () => {
    const d = { ...dealFrom(null), landlord: 'Мария Иванова', rent: 620, deposit: 620, from: '2027-01-15' }
    const full = JSON.stringify(contractWord(d)); expect(full).toContain('Мария Иванова'); expect(full).toContain('шестстотин и двадесет евро')
    const blank = JSON.stringify(contract({ ...dealFrom(null), blank: true })); expect(blank).not.toMatch(/500|Варна|двустаен|undefined|NaN/); expect(blank).toContain('☐')
  })
  it('всеки случай на всеки документ има своя бланка', () => {
    for (const d of DOCS) for (const [vid] of d.fields.find((f) => f.k === 'vid')?.options ?? []) { const b = blankOf(d, { vid }); expect(b, `${d.slug}: ${vid}`).toBeDefined(); expect(JSON.stringify(docWord(d, { ...b.v, prazna: '1' }))).not.toMatch(/undefined|NaN|\[object/) }
  })
})

describe('бланките за сваляне', () => {
  it('са пресни: след промяна в текстовете се пуска „npm run blanki“', () => {
    const have = readdirSync('public/blanki').sort()
    expect(have).toEqual(BLANKI.flatMap((b) => [`${b.file}.docx`, `${b.file}.pdf`]).sort())
    for (const b of BLANKI) { expect(readFileSync(`public/blanki/${b.file}.docx`).equals(Buffer.from(word(b.doc(), from(b.to)))), b.file).toBe(true); expect(existsSync(`public${b.to}.html`), b.to).toBe(true) }
  })
})
