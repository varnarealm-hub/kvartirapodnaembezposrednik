// Кога една страница се е сменила наистина. Google гледа датата в картата само ако ѝ вярва,
// затова не е денят на качването, а денят, в който се е сменило нещо за четене.
import { createHash } from 'node:crypto'

/** Отпечатък на това, което вижда човек и търсачка: заглавие, описание, данни, връзки и текст. Стилът и рисунките не са промяна. */
export function mark(html) {
  const main = /<main[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1] ?? ''
  const all = (re, s = html) => [...s.matchAll(re)].map((m) => m[1])
  return createHash('sha256').update([
    ...all(/<title>([\s\S]*?)<\/title>/g).slice(0, 1), ...all(/<meta name="description" content="([^"]*)"/g), ...all(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
    ...all(/ href="([^"]*)"/g, main),
    main.replace(/<(style|script|svg)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  ].join('\n')).digest('hex').slice(0, 12)
}
