/** Прави сайта и го слага в клона gh-pages, откъдето GitHub Pages го показва. */
import { execFileSync, execSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const remote = git('.', 'remote', 'get-url', 'origin')
const [, owner, repo] = /github\.com[/:]([^/]+)\/([^/.]+)/.exec(remote) ?? []
if (!owner) throw new Error('Не познавам хранилището: ' + remote)
const own = process.env.SITE_URL?.replace(/\/$/, '')
const site = own || `https://${owner}.github.io/${repo}`
const base = own ? '/' : `/${repo}/`

execSync('npm run build', { stdio: 'inherit', env: { ...process.env, VITE_SITE_URL: site, VITE_BASE: base } })
const dir = mkdtempSync(join(tmpdir(), 'vhod-'))
cpSync('dist', dir, { recursive: true })
rmSync(join(dir, '_redirects'), { force: true })
writeFileSync(join(dir, '.nojekyll'), '')
if (own) writeFileSync(join(dir, 'CNAME'), new URL(own).host + '\n')

git(dir, 'init', '-q', '-b', 'gh-pages')
git(dir, 'config', 'user.name', 'Вход Б'); git(dir, 'config', 'user.email', 'vhod-b@users.noreply.github.com')
git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'Сайтът')
const url = process.env.GITHUB_TOKEN ? `https://x-access-token:${process.env.GITHUB_TOKEN}@github.com/${owner}/${repo}.git` : remote
if (process.argv.includes('--suho')) console.log('Проба: нищо не е качено.', existsSync(join(dir, 'index.html')), site)
else { git(dir, 'push', '-q', '--force', url, 'gh-pages'); console.log('Качено: ' + site) }
rmSync(dir, { recursive: true, force: true })
