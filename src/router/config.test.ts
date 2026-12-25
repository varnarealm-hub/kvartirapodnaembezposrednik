import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SITE_URL } from '../adres'
import { CITIES } from '../data/cities'
import { buildExamples } from '../data/examples'
import { listingUrl, queryPath } from '../lib/slug'

// Сървърът на Readdy чете адресите направо от този файл и връща 404 за всичко, което не познае в него
const paths = [...readFileSync('src/router/config.tsx', 'utf8').matchAll(/path: '([^']+)'/g)].map((m) => m[1]!).filter((p) => p !== '*')
const known = (u: string) => paths.some((p) => new RegExp(`^${p.replace(/:[a-zA-Z]+/g, '[^/]+')}$`).test(u))

describe('адресите на страниците', () => {
  it('са без съкратени части', () => { expect(paths.length).toBeGreaterThan(15); expect(paths.filter((p) => /[?*]/.test(p))).toEqual([]) })
  it('покриват градове, квартали, видове и обяви', () => {
    for (const c of CITIES) {
      expect(known(queryPath({ city: c.name }))).toBe(true)
      expect(known(queryPath({ city: c.name, districts: [c.districts[0]!.name] }))).toBe(true)
      expect(known(queryPath({ city: c.name, districts: [c.districts[0]!.name], kinds: ['two'] }))).toBe(true)
    }
    for (const l of buildExamples()) expect(known(listingUrl(l))).toBe(true)
  })
  it('в картата за Google са всички градове и само истински страници', () => {
    const map = [...readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!)
    expect(map.every((u) => u.startsWith(SITE_URL) && known(u.slice(SITE_URL.length) || '/'))).toBe(true)
    for (const c of CITIES) expect(map).toContain(`${SITE_URL}/naem/${c.slug}`)
    expect(readFileSync('public/robots.txt', 'utf8')).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
  })
})
