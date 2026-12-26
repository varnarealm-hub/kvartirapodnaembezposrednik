import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** В прегледа няма папка public: шрифтовете влизат в билда, а стилът ги търси до себе си */
const demoFonts: Plugin = {
  name: 'shriftove', enforce: 'post',
  generateBundle(_, bundle) {
    for (const f of readdirSync('public/shrift')) if (f.endsWith('.woff2')) this.emitFile({ type: 'asset', fileName: `shrift/${f}`, source: readFileSync(`public/shrift/${f}`) })
    for (const a of Object.values(bundle)) if (a.type === 'asset' && a.fileName.endsWith('.css')) a.source = String(a.source).replace(/url\((['"]?)\/shrift\//g, 'url($1../shrift/')
  },
}

/** Прегледът е един файл с измислени обяви: без икони, без манифест, с описание за търсене */
const preview: Plugin = {
  name: 'pregled',
  transformIndexHtml: (html) => html
    .replace(/<link rel="(icon|apple-touch-icon|manifest|alternate|preload)"[^>]*>\s*/g, '')
    .replace(/<!--nachalo-->[\s\S]*?<!--\/nachalo-->/, '')
    .replace(/<!--meta-->[\s\S]*?<!--\/meta-->\s*/, '')
    .replace(/<!--samo-na-zhivo-->[\s\S]*?<!--\/samo-na-zhivo-->\s*/g, '')
    .replace(', viewport-fit=cover', '')
    .replace('</title>', '</title>\n<meta name="claude:search" content="Преглед на новия вид на Вход Б, сайт за квартири под наем без посредник в България. Тръгва празен, какъвто е сайтът в първия ден, а от лентата най-горе се пълни с измислени обяви и се гледа като наемател, собственик или домоуправител. Човек търси с думи, звъни на домофона на собственика, пише си с него, пуска обява, прави договор и афиш. Тиха розова фасада на блок, баба на прозореца и едно жълто копче за търсене.">'),
}

/** Трите реда за Readdy в src/index.css не значат нищо за нас */
const bezTailwind: Plugin = {
  name: 'bez-tailwind', enforce: 'pre',
  transform: (code, id) => (/\/src\/index\.css(\?|$)/.test(id) ? { code: code.replace(/@tailwind[^;]*;/g, ''), map: null } : undefined),
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const demo = mode === 'demo'
  // Readdy подава пътя на сайта в BASE_PATH, GitHub Pages в VITE_BASE. Без тях сайтът стои в корена на домейна.
  const base = (process.env.BASE_PATH || env.VITE_BASE || '/').replace(/\/*$/, '/')
  return {
    define: { __BASE_PATH__: JSON.stringify(base.replace(/\/$/, '') || '/') },
    plugins: [bezTailwind, react(), ...(demo ? [demoFonts, preview] : [])],
    base: demo ? './' : base,
    build: { outDir: demo ? 'dist-demo' : 'dist', target: 'es2022', assetsInlineLimit: 0, cssCodeSplit: false, chunkSizeWarningLimit: 900 },
    publicDir: demo ? false : 'public',
  }
})
