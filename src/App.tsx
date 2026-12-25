import { BrowserRouter, MemoryRouter } from 'react-router'
import { DEMO } from './api'
import { AppRoutes } from './router'

/** Страниците са в src/router/config.tsx. Пътят на сайта идва от vite.config.ts и Readdy го търси точно като __BASE_PATH__. */
function App() {
  // в прегледа адресът на страницата не е наш, затова пътят живее в паметта
  if (DEMO) return <MemoryRouter><AppRoutes /></MemoryRouter>
  return (
    <BrowserRouter basename={__BASE_PATH__}>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
