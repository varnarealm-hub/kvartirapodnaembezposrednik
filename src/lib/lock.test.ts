import { describe, expect, it } from 'vitest'
import { BAZA_URL } from '../api/baza'
import { POLICY, lock } from './lock'

describe('ключалката на браузъра', () => {
  const rule = (name: string) => POLICY.split('; ').find((x) => x.startsWith(name + ' '))
  it('чужд и вмъкнат код не тръгва', () => { expect(rule('script-src')).toBe("script-src 'self'"); expect(rule('object-src')).toBe("object-src 'none'") })
  it('данни се пращат само до нас и до базата', () => { expect(rule('connect-src')).toBe(`connect-src 'self' ${BAZA_URL} ${BAZA_URL.replace('https', 'wss')}`) })
  it('в прегледа на Readdy не пречи', () => { expect(lock('proba.readdy.site')).toBe(false); expect(lock('localhost')).toBe(false) })
})
