import { describe, expect, it } from 'vitest'
import type { ListingFields } from '../api/types'
import { heard, missing, readAd } from './gotov'
import { tell } from './razkaz'

const NOW = new Date(2026, 11, 26)
const r = (s: string) => readAd(s, NOW).fields

describe('готов текст', () => {
  it('обява от друг сайт, с таблица отгоре', () => {
    const x = readAd(`Дава под наем 2-СТАЕН
град Варна, Чайка
Цена: 520 EUR
Площ: 62 кв.м
Етаж: 3-ти от 8
ТЕЦ: НЕ
Газ: НЕ
Строителство: Панел, 1985 г.
Особености: Обзаведен, Асансьор, Климатик
Допълнителна информация:
Просторен и слънчев апартамент на тиха улица, на пет минути от Морската градина. Има пералня и тераса. Депозит един наем. Без домашни любимци.
Телефон: 0888 123 456`, NOW)
    expect(x.fields).toMatchObject({ kind: 'two', city: 'Варна', district: 'Чайка', price: 520, deposit: 520, area: 62, floor: 3, floors: 8, build: 'panel', heating: 'ac', furnished: 'full', pets: 'no' })
    expect(x.fields.perks).toEqual(expect.arrayContaining(['terrace', 'elevator', 'ac', 'washer', 'quiet']))
    expect(x.fields.perks).not.toContain('garage')
    expect(x.fields.about).toBe('Просторен и слънчев апартамент на тиха улица, на пет минути от Морската градина. Има пералня и тераса. Депозит един наем. Без домашни любимци.')
  })
  it('съобщение от група, на един дъх', () => {
    const x = readAd('Дава се под наем двустаен апартамент в кв. Левски, гр. Варна, 58 кв. м., ет. 2 от 5, тухла, напълно обзаведен. Наем 480 евро, депозит 480 евро. Свободен от 1 февруари. Само за непушачи. Минимум за 1 година. ул. Подвис 14, вх. Б, ап. 9', NOW)
    expect(x.fields).toMatchObject({ kind: 'two', city: 'Варна', district: 'Левски', area: 58, floor: 2, floors: 5, build: 'brick', furnished: 'full', price: 480, deposit: 480, free_from: '2027-02-01', smoking: false, min_months: 12 })
    expect(x.address).toBe('ул. Подвис 14, вх. Б, ап. 9')
  })
  it('текст от изкуствен интелект', () => {
    expect(r('Предлагаме Ви стилен тристаен апартамент в сърцето на Лозенец, София! Имотът разполага с просторен хол 28 кв.м, две спални и обща площ от 96 кв. м. Намира се на четвърти етаж в шестетажна сграда с асансьор. Месечният наем е 950 €, а депозитът е в размер на два месечни наема. Домашните любимци са добре дошли. Подходящ за до трима души.')).toMatchObject({ kind: 'three', city: 'София', district: 'Лозенец', area: 96, floor: 4, floors: 6, price: 950, deposit: 1900, pets: 'yes', max_people: 3 })
  })
  it('градът се познава по квартала, а улицата не е град', () => {
    expect(r('Гарсониера в Кършияка, 35 квадрата, 300 евро')).toMatchObject({ city: 'Пловдив', district: 'Кършияка', kind: 'studio', area: 35, price: 300 })
    expect(r('Двустаен апартамент на бул. Христо Ботев и ул. Раковски, Пловдив, в Капана. 450 €')).toMatchObject({ city: 'Пловдив', district: 'Капана' })
    expect(r('Тристаен в Русе, ж.к. Здравец Изток, 420 EUR')).toMatchObject({ city: 'Русе', district: 'Здравец Изток' })
    expect(r('Двустаен близо до Чайка, 500 €').district).toBeUndefined()
    expect(r('Слънчев апартамент с южно изложение, запад, 500 €').district).toBeUndefined()
    expect(r('Едностаен в центъра на Варна').district).toBe('Център')
    expect(r('Едностаен на 5 минути от центъра на Варна').district).toBeUndefined()
    expect(r('ДВУСТАЕН АПАРТАМЕНТ, ВАРНА, ТРОШЕВО')).toMatchObject({ city: 'Варна', district: 'Трошево' })
    expect(r('двустаен в чайка 500 евро')).toMatchObject({ city: 'Варна', district: 'Чайка', price: 500 })
    expect(r('Къща под наем, гр. Елена, 90 кв.м')).toMatchObject({ city: 'Елена', kind: 'house' })
    expect(r('Пита се за Елена. Двустаен в Бургас, Лазур.')).toMatchObject({ city: 'Бургас', district: 'Лазур' })
  })
  it('както пишат хората: без точки, без валута, с „ЦГЧ“', () => {
    expect(r('Наем гарсониера Люлин 5 до метро Западен парк 35кв ет.9 обзаведена 380евро депозит 380 свободна веднага')).toMatchObject({ kind: 'studio', city: 'София', district: 'Люлин', area: 35, floor: 9, price: 380, deposit: 380, free_from: '2026-12-26' })
    expect(r('Русе - широк център, двустаен 70 кв, парно, 350 евро, етаж 2 от 4, тухла')).toMatchObject({ city: 'Русе', district: 'Център', area: 70, heating: 'tec', build: 'brick', price: 350 })
    expect(r('3-СТ в Бургас, ЦГЧ, ул. Александровска 25, ет. 3')).toMatchObject({ kind: 'three', district: 'Център', floor: 3 })
    expect(r('Отдавам двустаен, Левски, Варна; 68 кв.м; ет 5; 500 евро + 30 € вход')).toMatchObject({ city: 'Варна', district: 'Левски', floor: 5, price: 500, fee: 30 })
    expect(r('Двустаен, кв. Чайка, 62 кв.м').area).toBe(62)
  })
  it('пари: левове, хиляди, без валута, депозитът не е наем', () => {
    expect(r('Наем 1000 лв.').price).toBe(511)
    expect(r('Цена: 1 200 €').price).toBe(1200)
    expect(r('Цена 1.200 евро на месец').price).toBe(1200)
    expect(r('Наем: 520.00 EUR (1017.03 лв.)').price).toBe(520)
    expect(r('Депозит 400 евро, наем 450 евро')).toMatchObject({ price: 450, deposit: 400 })
    expect(r('Такса вход 12 €, депозит 500 €, 480 € на месец')).toMatchObject({ price: 480, deposit: 500 })
    expect(r('Наем 480 €, без депозит').deposit).toBe(0)
    expect(r('Наемът е 600 евро, депозит един наем')).toMatchObject({ price: 600, deposit: 600 })
    expect(r('Месечна такса за вход 15 €. Наем 480 €.').fee).toBe(15)
    expect(r('8 € на кв.м, 62 кв.м').price).toBeUndefined()
  })
  it('етажи с думи и с цифри', () => {
    expect(r('на 3-ти етаж в 8-етажен блок')).toMatchObject({ floor: 3, floors: 8 })
    expect(r('етаж 5/8')).toMatchObject({ floor: 5, floors: 8 })
    expect(r('на петия етаж от 6')).toMatchObject({ floor: 5, floors: 6 })
    expect(r('последен етаж на осеметажна кооперация')).toMatchObject({ floor: 8, floors: 8 })
    expect(r('двуетажна къща')).toMatchObject({ floors: 2 })
    expect(r('двуетажна къща').floor).toBeUndefined()
  })
  it('„няма“ и „не“ се чуват', () => {
    const x = r('Без асансьор, няма паркомясто, климатик: не. Има гараж. Не се отдава на студенти. Без адресна регистрация. Необзаведен.')
    expect(x).toMatchObject({ perks: ['garage'], students: false, registration: false, furnished: 'none' })
    expect(x.heating).toBeUndefined()
  })
  it('не си измисля и казва какво липсва', () => {
    const x = r('Давам хубав апартамент, обади се.')
    expect(Object.keys(x)).toEqual(['about'])
    expect(missing(x)).toEqual(['какво е жилището', 'кварталът', 'площта', 'етажът', 'наемът'])
    expect(readAd('', NOW)).toEqual({ fields: {}, address: null })
  })
  it('думите на посредник не се скриват', () => {
    expect(r('Агенция Мечта предлага двустаен в Чайка, комисион 50%. Цена: 500 евро').about).toContain('комисион 50%')
  })
  it('казва какво е разбрал', () => {
    expect(heard(r('Двустаен в Чайка, 62 кв.м, ет. 3 от 8, обзаведен, 520 евро, депозит 1 наем')).replace(/\u00a0/g, ' ')).toBe('двустаен, Чайка, 62 м², етаж 3 от 8, наем 520 €, депозит 520 €, обзаведено')
    // каквото сме се досетили, също се казва: „Вярно е“ важи и за него
    expect(heard(r('Двустаен в Чайка, 62 кв.м, с климатик, без адресна регистрация, 520 евро')).replace(/\u00a0/g, ' ')).toBe('двустаен, Чайка, 62 м², наем 520 €, топли се с климатик, без адресна регистрация')
  })
  it('стая в апартамент е стая', () => {
    expect(r('Самостоятелна стая в тристаен апартамент, Студентски град, София. 230 € с включени сметки.')).toMatchObject({ kind: 'room', city: 'София', district: 'Студентски град', price: 230 })
  })
})

describe('напиши го вместо мен', () => {
  const base: ListingFields = { kind: 'two', city: 'Варна', district: 'Чайка', title: null, about: null, area: 62, floor: 3, floors: 8, build: 'brick', price: 520, deposit: 520, fee: 0, bills_summer: null, bills_winter: null, heating: 'ac', furnished: 'full', perks: ['terrace', 'elevator', 'washer', 'ac', 'south', 'quiet'], pets: 'ask', smoking: false, students: true, registration: true, max_people: null, min_months: 12, free_from: '2026-12-26' }
  it('казва само каквото е попълнено', () => {
    expect(tell(base)).toBe('Двустаен апартамент в Чайка, 62 м², на третия етаж от 8. Дава се обзаведен, с климатик, пералня и тераса. Гледа на юг, а улицата е тиха. Сградата е тухлена и има асансьор.')
    expect(tell({ ...base, kind: 'house', district: 'Виница', build: 'house', floor: null, floors: 2, area: 120, furnished: 'none', perks: ['garage', 'storage'], heating: 'wood' })).toBe('Къща във Виница, 120 м². Дава се без мебели. Има гараж и мазе. Топли се с дърва или пелети.')
    expect(tell({ ...base, kind: 'room', district: 'Център', area: 18, floor: 14, floors: 16, build: null, perks: [], heating: null, furnished: 'part' })).toBe('Стая в центъра, 18 м², на 14-ия етаж от 16. Дава се частично обзаведена.')
  })
  it('не остарява: без цена и дата, и сам се чете обратно', () => {
    const s = tell(base)
    expect(s).not.toMatch(/520|€|декември/)
    expect(readAd(s, NOW).fields).toMatchObject({ kind: 'two', city: 'Варна', district: 'Чайка', area: 62, floor: 3, floors: 8, build: 'brick', heating: 'ac', furnished: 'full' })
  })
})
