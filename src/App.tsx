import { BrowserRouter, MemoryRouter } from 'react-router'
import { DEMO } from './api'
import { AppRoutes } from './router'

/** Средата подава __BASE_PATH__ при публикуване, а при местно пускане пътят идва от Vite */
const fallback: string = typeof __BASE_PATH__ === 'undefined' ? import.meta.env.BASE_URL.replace(/\/$/, '') || '/' : __BASE_PATH__
const globals = globalThis as unknown as { __BASE_PATH__?: string }
globals.__BASE_PATH__ ??= fallback

// в прегледа адресът на страницата не е наш, затова пътят живее в паметта
const memory = DEMO && import.meta.env.VITE_DEMO === '1'

function App() {
  if (memory) return <MemoryRouter><AppRoutes /></MemoryRouter>
  return (
    <BrowserRouter basename={__BASE_PATH__}>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App