import { SITE_URL } from '../adres'
import { BAZA_URL } from '../api/baza'

/**
 * Правилата за браузъра (Content-Security-Policy): код върви само от нашия адрес, а данни се пращат само до нас и до нашата база.
 * Промъкне ли се чужд скрипт, браузърът не го пуска и няма къде да изнесе нищо.
 */
export const POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  // стиловете в готовите страници стоят и в самите тях
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${BAZA_URL}`,
  `connect-src 'self' ${BAZA_URL} ${BAZA_URL.replace(/^http/, 'ws')}`,
  "font-src 'self' data:", "worker-src 'self'", "manifest-src 'self'",
  "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
].join('; ')

/** Важи само на истинския адрес: прегледът в Readdy слага свои помощни скриптове и те трябва да вървят. */
export function lock(host = location.hostname) {
  if (host.replace(/^www\./, '') !== new URL(SITE_URL).hostname) return false
  const m = document.createElement('meta')
  m.httpEquiv = 'Content-Security-Policy'
  m.content = POLICY
  document.head.append(m)
  return true
}
