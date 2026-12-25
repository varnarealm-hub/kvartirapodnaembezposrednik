/**
 * Обичайните наеми по градове: медианата на обявите за апартаменти в alo.bg.
 * Показваме само градове с поне 20 обяви, иначе числото подскача от една-две.
 * Щом съберем достатъчно свои обяви, минаваме на наши числа.
 */
export const RENTS_AS_OF = '2026-12-25'
export const RENTS_SOURCE = { name: 'alo.bg', url: 'https://www.alo.bg/sredni_ceni/imoti-naemi/apartamenti/' }
export type Rent = { m2: number; ads: number; one?: number; two?: number; three?: number }
export const RENTS: Record<string, Rent> = {
  София: { m2: 9.5, ads: 2952, one: 450, two: 600, three: 820 },
  Пловдив: { m2: 7.4, ads: 2881, one: 300, two: 500, three: 650 },
  Варна: { m2: 8.9, ads: 1842, one: 380, two: 550, three: 700 },
  Бургас: { m2: 8, ads: 1590, one: 350, two: 500, three: 700 },
  'Стара Загора': { m2: 5.8, ads: 371, one: 290, two: 370, three: 500 },
  'Велико Търново': { m2: 6, ads: 321 },
  Русе: { m2: 6.5, ads: 258, one: 275, two: 380, three: 500 },
  Благоевград: { m2: 5.9, ads: 184 },
  Сливен: { m2: 5.3, ads: 165, one: 250, two: 345, three: 480 },
  Шумен: { m2: 5.7, ads: 157, one: 275, two: 350, three: 450 },
  Несебър: { m2: 6.3, ads: 150 },
  Хасково: { m2: 4.5, ads: 139 },
  Поморие: { m2: 6.5, ads: 119 },
  Кърджали: { m2: 4.3, ads: 110 },
  'Свети Влас': { m2: 6.3, ads: 103 },
  Ямбол: { m2: 5.3, ads: 101 },
  Плевен: { m2: 6, ads: 96, one: 300, two: 380, three: 525 },
  Банско: { m2: 7.9, ads: 60 },
  Добрич: { m2: 5, ads: 38, one: 250, two: 325 },
  Сандански: { m2: 6.4, ads: 33 },
  Перник: { m2: 6.1, ads: 29 },
  Видин: { m2: 5.2, ads: 28 },
  Созопол: { m2: 6.8, ads: 27 },
  Търговище: { m2: 5, ads: 26 },
  Пазарджик: { m2: 5.6, ads: 22 },
  Балчик: { m2: 6.6, ads: 21 },
}
/** Двустаен: по обявите, а където няма отделно число, 60 м² по средната цена, закръглено до 10 € */
export const twoRoom = (city: string) => { const r = RENTS[city]; return r ? r.two ?? Math.round((r.m2 * 60) / 10) * 10 : undefined }
