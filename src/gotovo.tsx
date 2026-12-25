import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { AppRoutes } from './router'
import { prepare } from './router/config'

/** Рисува страницата като текст. Ползва го само scripts/gotovi.mjs, в приложението не влиза. */
export async function draw(path: string, base = '') {
  await prepare(path)
  return renderToString(<StaticRouter location={base + path} basename={base || '/'}><AppRoutes /></StaticRouter>)
}
