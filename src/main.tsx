import '@fontsource-variable/sofia-sans/index.css'
import '@fontsource-variable/sofia-sans-extra-condensed/index.css'
import '@fontsource-variable/caveat/index.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/app.css'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { router } from './App'

createRoot(document.getElementById('app')!).render(<RouterProvider router={router} />)

if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.VITE_DEMO !== '1')
  addEventListener('load', () => { navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {}) })
