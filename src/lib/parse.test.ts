import { describe, expect, it } from 'vitest'
import { asCode, fromParams, parse, skeleton, toParams } from './parse'

const NOW = new Date(2026, 11, 25)
const p = (s: string, prefer?: string) => parse(s, NOW, prefer).query

describe('търсене с думи', () => {
  it('разбира цяло изречение', () => {
    expect(p('двустаен в Чайка до 500 с куче')).toEqual({ city: 'Варна', districts: ['Чайка'], kinds: ['two'], max: 500, pets: true })
  })
  it('разбира шльокавица', () => {
    expect(p('dvustaen v 4aika do 500 s ku4e')).toEqual({ city: 'Варна', districts: ['Чайка'], kinds: ['two'], max: 500, pets: true })
    expect(p('tristaen sofiq lozenec do 900 evro')).toEqual({ city: 'София', districts: ['Лозенец'], kinds: ['three'], max: 900 })
    expect(skeleton('4aika')).toBe(skeleton('Чайка'))
    expect(skeleton('chayka')).toBe(skeleton('Чайка'))
  })
  it('прощава правописни грешки', () => {
    expect(p('двустен владиславово')).toMatchObject({ city: 'Варна', districts: ['Владиславово'], kinds: ['two'] })
    expect(p('гарсонера студенски град').kinds).toEqual(['studio'])
  })
  it('цени: диапазон, около, лева, голо число', () => {
    expect(p('тристаен 700-900 евро')).toMatchObject({ min: 700, max: 900, kinds: ['three'] })
    expect(p('от 300 до 450 €')).toMatchObject({ min: 300, max: 450 })
    expect(p('до 800 лв')).toMatchObject({ max: 409 })
    expect(p('около 400')).toMatchObject({ min: 340, max: 460 })
    expect(p('стая Пловдив 250')).toMatchObject({ max: 250, city: 'Пловдив', kinds: ['room'] })
  })
  it('квадратурата не е цена', () => {
    const q = p('двустаен над 60 кв.м до 550')
    expect(q).toMatchObject({ area: 60, max: 550, kinds: ['two'] })
  })
  it('цифрите за стаи не са цена', () => {
    expect(p('2-стаен в Кършияка')).toEqual({ city: 'Пловдив', districts: ['Кършияка'], kinds: ['two'] })
    expect(p('3 стаен Лозенец')).toMatchObject({ kinds: ['three'], districts: ['Лозенец'] })
  })
  it('квартал с едно име в няколко града не си измисля град', () => {
    const q = p('двустаен Левски')
    expect(q.city).toBeUndefined()
    expect(q.districts).toEqual(['Левски'])
    expect(p('двустаен Левски', 'Варна').city).toBe('Варна')
    expect(p('двустаен Левски Варна')).toMatchObject({ city: 'Варна', districts: ['Левски'] })
  })
  it('град и квартал с общо име', () => {
    expect(p('стая в център бургас')).toMatchObject({ city: 'Бургас', districts: ['Център'] })
  })
  it('близо до място', () => {
    expect(p('стая близо до медицинския във варна')).toMatchObject({ city: 'Варна', near: 'Медицински университет', sort: 'near', kinds: ['room'] })
    expect(p('до унсс')).toMatchObject({ city: 'София', near: 'УНСС' })
  })
  it('дата и екстри', () => {
    expect(p('двустаен от 1 февруари с тераса и паркомясто')).toMatchObject({ freeBy: '2027-02-01', perks: ['terrace', 'parking'] })
    expect(p('обзаведена гарсониера веднага')).toMatchObject({ furnished: 'full', freeBy: '2026-12-25', kinds: ['studio'] })
  })
  it('казва какво не е разбрал', () => {
    expect(parse('двустаен с басейн', NOW).left).toEqual(['басейн'])
    expect(parse('търся квартира под наем без посредник', NOW)).toEqual({ query: {}, left: [] })
  })
  it('адресът на страницата пази търсенето', () => {
    const q = p('двустаен в Чайка до 500 с куче и тераса')
    expect(fromParams(toParams(q))).toEqual(q)
  })
  it('познава кода от листчето, дори на кирилица', () => {
    expect(asCode(' pra2db ')).toBe('PRA2DB')
    expect(asCode('РКМ47Х')).toBe('PKM47X')
    expect(asCode('варна')).toBeNull()
    expect(asCode('PRA2D0')).toBeNull()
  })
})
