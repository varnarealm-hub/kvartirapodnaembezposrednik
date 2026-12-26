import { describe, expect, it } from 'vitest'
import { mark } from './dati.mjs'

const page = (x = {}) => `<!doctype html><html><head><title>${x.title ?? 'Наеми'}</title><meta name="description" content="${x.about ?? 'Колко струва'}">${x.head ?? ''}</head><body><header>${x.top ?? ''}</header><main class="${x.look ?? 'wrap'}"><h1>Наеми във Варна</h1><svg><path d="${x.art ?? 'M0 0'}"/></svg><p>${x.text ?? 'Двустаен около 550 €'}</p><a class="btn" href="${x.to ?? '/pusni'}">Пусни</a></main></body></html>`

describe('датата на страницата', () => {
  it('не мърда от стил, рисунка, шапка или шрифт', () => {
    for (const x of [{ look: 'band' }, { art: 'M9 9' }, { top: 'Ново меню' }, { head: '<style>b{}</style>' }]) expect(mark(page(x))).toBe(mark(page()))
  })
  it('се сменя с текста, заглавието, описанието, връзките и данните за търсачките', () => {
    for (const x of [{ text: 'Двустаен около 560 €' }, { title: 'Цени' }, { about: 'Друго' }, { to: '/za-hazyai' }, { head: '<script type="application/ld+json">{}</script>' }]) expect(mark(page(x))).not.toBe(mark(page()))
  })
})
