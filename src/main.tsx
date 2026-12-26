import './index.css'
// Редът има значение: стойностите, основата, отделните части. Шрифтовете (styles/fonts.css) стоят направо в страницата, слага ги npm run gotovi.
import './styles/tokens.css'
import './styles/base.css'
import './styles/app.css'
import './styles/pages.css'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App'
import { lock } from './lib/lock'
import { listen, remember } from './lib/typed'
import { prepare } from './router/config'

if (import.meta.env.PROD && import.meta.env.VITE_DEMO !== '1') lock()

// Страницата идва готова. Приложението я поема чак когато всичко за нея е тук, и оставя нарисуваното на място.
const el = document.getElementById('app')!
const base = __BASE_PATH__ === '/' ? '' : __BASE_PATH__
const path = import.meta.env.VITE_DEMO === '1' ? '/' : location.pathname.slice(base.length).replace(/\/$/, '') || '/'
const heard = listen(el)
const start = () => {
  const pressed = heard()
  if (!el.firstElementChild || el.dataset.put !== path) return createRoot(el).render(<App />)
  const give = remember(el, pressed)
  hydrateRoot(el, <App />, { onRecoverableError: (e) => console.warn('повторно рисуване:', e) })
  give()
}
// Не дойде ли някое парче, готовата страница остава както е: чете се и връзките ѝ работят
prepare(path).then(start, () => { if (el.dataset.put !== path) start() })

if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.VITE_DEMO !== '1')
  addEventListener('load', () => { navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {}) })
