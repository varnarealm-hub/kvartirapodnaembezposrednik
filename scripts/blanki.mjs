/**
 * Празните бланки за сваляне: public/blanki/*.docx и *.pdf, направени от същите текстове, от които са и документите в сайта.
 * В Google за „договор за наем“ и „приемо-предавателен протокол“ хората търсят направо файла, затова ги има и като файлове.
 *
 *   npm run blanki   пуска се след промяна в src/lib/contract.ts, docs.ts или word.ts. PDF се прави с LibreOffice.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'

const OUT = 'public/blanki'
const vite = await createServer({ mode: 'production', server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { BLANKI } = await vite.ssrLoadModule('/src/lib/blanki.ts')
const { word } = await vite.ssrLoadModule('/src/lib/word.ts')
const { SITE_URL } = await vite.ssrLoadModule('/src/adres.ts')
await vite.close()

await mkdir(OUT, { recursive: true })
const stale = []
for (const b of BLANKI) {
  const bytes = Buffer.from(word(b.doc(), SITE_URL.replace(/^https:\/\//, '') + b.to)), f = join(OUT, `${b.file}.docx`)
  if (existsSync(f) && existsSync(f.replace(/docx$/, 'pdf')) && (await readFile(f)).equals(bytes)) continue
  await writeFile(f, bytes); stale.push(f)
}
const known = new Set(BLANKI.flatMap((b) => [`${b.file}.docx`, `${b.file}.pdf`]))
for (const f of await readdir(OUT)) if (!known.has(f)) await rm(join(OUT, f))
if (stale.length) {
  const home = await mkdtemp(join(tmpdir(), 'blanki-'))
  execFileSync(process.env.SOFFICE ?? 'soffice', [`-env:UserInstallation=file://${home}`, '--headless', '--convert-to', 'pdf', '--outdir', OUT, ...stale], { stdio: ['ignore', 'ignore', 'inherit'] })
  await rm(home, { recursive: true, force: true })
}
console.log(`Бланки: ${BLANKI.length}, нови ${stale.length}.`)
