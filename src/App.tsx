import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Outlet, createBrowserRouter, createMemoryRouter, useParams } from 'react-router'
import { DEMO } from './api'
import { FlyerPage } from './pages/Flyer'
import { Home } from './pages/Home'
import { ListingPage } from './pages/ListingPage'
import { Loading, Missing, Privacy, Terms } from './pages/Misc'
import { Search } from './pages/Search'
import { applyHead, homeHead, staticHead, type Head } from './seo'
import { AppState } from './state'
import { Shell } from './ui/Shell'

// Началото, търсенето и обявата идват веднага. Останалото се тегли, докато човекът гледа.
const later = {
  Admin: () => import('./pages/Admin').then((m) => ({ default: m.Admin })),
  ContractPage: () => import('./pages/ContractPage').then((m) => ({ default: m.ContractPage })),
  Domofon: () => import('./pages/Domofon').then((m) => ({ default: m.Domofon })),
  Favorites: () => import('./pages/Favorites').then((m) => ({ default: m.Favorites })),
  MePage: () => import('./pages/Me').then((m) => ({ default: m.MePage })),
  Publish: () => import('./pages/Publish').then((m) => ({ default: m.Publish })),
}
const Admin = lazy(later.Admin)
const ContractPage = lazy(later.ContractPage)
const Domofon = lazy(later.Domofon)
const Favorites = lazy(later.Favorites)
const MePage = lazy(later.MePage)
const Publish = lazy(later.Publish)
addEventListener('load', () => setTimeout(() => { for (const f of Object.values(later)) f().catch(() => {}) }, 1500))

const Root = () => <AppState><Shell><Suspense fallback={<div className="wrap band"><Loading /></div>}><Outlet /></Suspense></Shell></AppState>
const Short = () => { const { code } = useParams(); return <Navigate to={`/obyava/${code}`} replace /> }
/** Страница със свое заглавие, описание и картинка при споделяне */
const P = ({ h, children }: { h: Head; children: React.ReactNode }) => { useEffect(() => { applyHead(h) }, [h.path]); return children } // eslint-disable-line react-hooks/exhaustive-deps

const routes = [{
  element: <Root />,
  children: [
    { path: '/', element: <P h={homeHead()}><Home /></P> },
    { path: '/tarsi', element: <Search /> },
    { path: '/naem/:city/:a?/:b?', element: <Search /> },
    { path: '/obyava/:slug', element: <ListingPage /> },
    { path: '/o/:code', element: <Short /> },
    { path: '/pusni', element: <P h={staticHead('/pusni')}><Publish /></P> },
    { path: '/pusni/:id', element: <P h={{ ...staticHead('/pusni'), title: 'Промени обявата | Вход Б', index: false }}><Publish /></P> },
    { path: '/domofon', element: <P h={staticHead('/domofon')}><Domofon /></P> },
    { path: '/domofon/:ringId', element: <P h={staticHead('/domofon')}><Domofon /></P> },
    { path: '/lyubimi', element: <P h={staticHead('/lyubimi')}><Favorites /></P> },
    { path: '/az', element: <P h={staticHead('/az')}><MePage /></P> },
    { path: '/dogovor', element: <P h={staticHead('/dogovor')}><ContractPage /></P> },
    { path: '/afish/:code', element: <P h={{ ...staticHead('/pusni'), title: 'Афиш за блока | Вход Б', index: false }}><FlyerPage /></P> },
    { path: '/domoupravitel', element: <P h={staticHead('/domoupravitel')}><Admin /></P> },
    { path: '/usloviya', element: <P h={staticHead('/usloviya')}><Terms /></P> },
    { path: '/poveritelnost', element: <P h={staticHead('/poveritelnost')}><Privacy /></P> },
    { path: '*', element: <P h={staticHead('*')}><Missing /></P> },
  ],
}]
// в прегледа адресът на страницата не е наш, затова пътят живее в паметта
export const router = DEMO && import.meta.env.VITE_DEMO === '1' ? createMemoryRouter(routes) : createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' })

// за проверките: навигация по път, когато той живее в паметта
if (import.meta.env.DEV) (window as unknown as { __go: (u: string) => void }).__go = (u) => void router.navigate(u)
