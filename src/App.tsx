import { useEffect, useState } from 'react'
import { BrowserRouter, MemoryRouter } from 'react-router'
import { DEMO, demo } from './api'
import { AppRoutes } from './router'

/** В прегледа адресът на страницата не е наш, затова пътят живее в паметта. Празен или с обяви, всеки път тръгва от началото. */
function Preview() {
  const [n, setN] = useState(0)
  useEffect(() => demo?.onBare(() => { scrollTo(0, 0); setN((x) => x + 1) }), [])
  return <MemoryRouter key={n}><AppRoutes /></MemoryRouter>
}

/** Страниците са в src/router/config.tsx. Пътят на сайта идва от vite.config.ts и Readdy го търси точно като __BASE_PATH__. */
function App() {
  if (DEMO) return <Preview />
  return (
    <BrowserRouter basename={__BASE_PATH__}>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
