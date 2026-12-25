/**
 * Чете статиите от content/saveti и прави от тях src/data/saveti.json (списъка) и src/data/statii (текстовете).
 * Сайтът чете само src: Readdy не взима други папки и статиите оставаха празни. Вика се от gotovi.mjs и build.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Редът в наръчника. Каквото го няма тук, отива накрая. */
const ORDER = ['skriti-taksi-i-komisioni', 'ogled-na-kvartira', 'dogovor-za-naem-kakvo-da-ima', 'depozit-pri-naem', 'izmami-s-kvartiri', 'kak-da-razpoznam-broker', 'ot-ogled-do-dogovor', 'prava-na-naematelya', 'adresna-registratsia-pod-naem', 'predizvestie-i-prekratyavane', 'naemodatel-bez-agencia', 'danak-naem', 'naematel-ne-plashta', 'kvartira-za-studenti', 'staya-i-sakvartiranti', 'kuche-ili-kotka-pod-naem', 'taksa-vhod-i-domova-kniga', 'kvartali-na-sofia', 'kvartali-na-varna', 'kvartali-na-plovdiv']

export async function saveti(vite) {
  const { readTip, split } = await vite.ssrLoadModule('/src/lib/front.ts')
  const dir = 'content/saveti', out = 'src/data/statii'
  const list = []
  await mkdir(out, { recursive: true })
  const md = (await readdir(dir)).filter((x) => x.endsWith('.md'))
  for (const f of await readdir(out)) if (!md.includes(f.replace(/\.json$/, '.md'))) await rm(join(out, f))
  for (const f of md) {
    const raw = await readFile(join(dir, f), 'utf8'); const slug = f.slice(0, -3)
    list.push(readTip(slug, raw))
    await writeFile(join(out, `${slug}.json`), JSON.stringify({ text: split(raw).body.replace(/\r/g, '').trim() }) + '\n')
  }
  const at = (s) => { const i = ORDER.indexOf(s); return i < 0 ? 999 : i }
  list.sort((a, b) => at(a.slug) - at(b.slug) || a.slug.localeCompare(b.slug))
  await writeFile('src/data/saveti.json', JSON.stringify(list, null, 1) + '\n')
  return list
}
