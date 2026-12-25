import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Прегледът е един файл с измислени обяви: без икони, без манифест, с описание за търсене */
const preview: Plugin = {
  name: 'pregled',
  transformIndexHtml: (html) => html
    .replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>\s*/g, '')
    .replace(/<!--meta-->[\s\S]*?<!--\/meta-->\s*/, '')
    .replace(', viewport-fit=cover', '')
    .replace('</title>', '</title>\n<meta name="claude:search" content="Преглед на Вход Б, сайт за квартири под наем без посредник в България, с измислени обяви. Човек търси с думи, звъни на домофона на собственика, чат, огледи, пуска обява, прави договор и афиш. Шарена фасада на блок със светнали прозорци, розово, патладжан и жълто. Може да се гледа като наемател, собственик или домоуправител.">'),
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const demo = mode === 'demo'
  // Readdy подава пътя на сайта в BASE_PATH, GitHub Pages в VITE_BASE. Без тях сайтът стои в корена на домейна.
  const base = (process.env.BASE_PATH || env.VITE_BASE || '/').replace(/\/*$/, '/')
  return {
    define: { __BASE_PATH__: JSON.stringify(base.replace(/\/$/, '') || '/') },
    plugins: [react(), ...(demo ? [preview] : [])],
    base: demo ? './' : base,
    build: { outDir: demo ? 'dist-demo' : 'dist', target: 'es2022', assetsInlineLimit: 0, cssCodeSplit: false, chunkSizeWarningLimit: 900 },
    publicDir: demo ? false : 'public',
  }
})
