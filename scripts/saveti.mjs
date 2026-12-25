/** Чете главите на статиите от content/saveti и прави списъка src/data/saveti.json. Вика се от gotovi.mjs и build. */
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Редът в наръчника. Каквото го няма тук, отива накрая. */
const ORDER = ['skriti-taksi-i-komisioni', 'ogled-na-kvartira', 'dogovor-za-naem-kakvo-da-ima', 'depozit-pri-naem', 'izmami-s-kvartiri', 'kak-da-razpoznam-broker', 'ot-ogled-do-dogovor', 'prava-na-naematelya', 'adresna-registratsia-pod-naem', 'predizvestie-i-prekratyavane', 'naemodatel-bez-agencia', 'danak-naem', 'naematel-ne-plashta', 'kvartira-za-studenti', 'staya-i-sakvartiranti', 'kuche-ili-kotka-pod-naem', 'taksa-vhod-i-domova-kniga', 'kvartali-na-sofia', 'kvartali-na-varna', 'kvartali-na-plovdiv']

export async function saveti(vite) {
  const { readTip } = await vite.ssrLoadModule('/src/lib/front.ts')
  const dir = 'content/saveti'
  const list = []
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.md'))) list.push(readTip(f.slice(0, -3), await readFile(join(dir, f), 'utf8')))
  const at = (s) => { const i = ORDER.indexOf(s); return i < 0 ? 999 : i }
  list.sort((a, b) => at(a.slug) - at(b.slug) || a.slug.localeCompare(b.slug))
  await writeFile('src/data/saveti.json', JSON.stringify(list, null, 1) + '\n')
  return list
}
