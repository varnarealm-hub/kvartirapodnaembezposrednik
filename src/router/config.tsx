import { Suspense, useEffect, type ReactNode } from 'react'
import { Navigate, Outlet, type RouteObject, useLocation, useParams } from 'react-router'
import { tipBody, tipBySlug } from '../data/saveti'
import { keep, later } from '../lib/ready'
import { queryFromPath, queryPath } from '../lib/slug'
import { Home } from '../pages/Home'
import { ListingPage } from '../pages/ListingPage'
import { Loading, Missing } from '../pages/Misc'
import { CityGuide, Search } from '../pages/Search'
import { applyHead, homeHead, staticHead, type Head } from '../seo'
import { AppState } from '../state'
import { Shell } from '../ui/Shell'

// Началото, търсенето и обявата идват веднага. Останалото се тегли, когато потрябва.
const Admin = later(() => import('../pages/Admin').then((m) => m.Admin))
const ContractPage = later(() => import('../pages/ContractPage').then((m) => m.ContractPage))
const Domofon = later(() => import('../pages/Domofon').then((m) => m.Domofon))
const Favorites = later(() => import('../pages/Favorites').then((m) => m.Favorites))
const MePage = later(() => import('../pages/Me').then((m) => m.MePage))
const Publish = later(() => import('../pages/Publish').then((m) => m.Publish))
const FlyerPage = later(() => import('../pages/Flyer').then((m) => m.FlyerPage))
const Places = later(() => import('../pages/Places').then((m) => m.Places))
const GuideIndex = later(() => import('../pages/Guide').then((m) => m.GuideIndex))
const TipPage = later(() => import('../pages/Guide').then((m) => m.TipPage))
const DocsIndex = later(() => import('../pages/Docs').then((m) => m.DocsIndex))
const DocPage = later(() => import('../pages/Docs').then((m) => m.DocPage))
const TaxCalc = later(() => import('../pages/Calc').then((m) => m.TaxCalc))
const RentCalc = later(() => import('../pages/Calc').then((m) => m.RentCalc))
const Rents = later(() => import('../pages/Calc').then((m) => m.Rents))
const HowPage = later(() => import('../pages/About').then((m) => m.HowPage))
const OwnersPage = later(() => import('../pages/About').then((m) => m.OwnersPage))
const FaqPage = later(() => import('../pages/About').then((m) => m.FaqPage))
const AboutPage = later(() => import('../pages/About').then((m) => m.AboutPage))
const ContactPage = later(() => import('../pages/About').then((m) => m.ContactPage))
const LegalIndex = later(() => import('../pages/About').then((m) => m.LegalIndex))
const RulesPage = later(() => import('../pages/About').then((m) => m.RulesPage))
const CookiesPage = later(() => import('../pages/About').then((m) => m.CookiesPage))
const AccessPage = later(() => import('../pages/About').then((m) => m.AccessPage))
const TermsPage = later(() => import('../pages/About').then((m) => m.TermsPage))
const PrivacyPage = later(() => import('../pages/About').then((m) => m.PrivacyPage))

/** Какво трябва да е заредено, за да се нарисува страницата наведнъж */
const NEED: [RegExp, () => Promise<unknown>][] = [
  [/^\/kvartiri-bez-posrednik\/?$/, Places.load], [/^\/kvartiri-bez-posrednik\/.+/, CityGuide.load],
  [/^\/saveti\/?$/, GuideIndex.load], [/^\/saveti\/([^/]+)\/?$/, TipPage.load],
  [/^\/dokumenti\/?$/, DocsIndex.load], [/^\/dokumenti\/.+/, DocPage.load], [/^\/dogovor\/?$/, ContractPage.load],
  [/^\/kalkulatori\/danak-naem\/?$/, TaxCalc.load], [/^\/kalkulatori\/naem\/?$/, RentCalc.load], [/^\/naemi\/?$/, Rents.load],
  [/^\/kak-raboti\/?$/, HowPage.load], [/^\/za-hazyai\/?$/, OwnersPage.load], [/^\/faq\/?$/, FaqPage.load], [/^\/za-nas\/?$/, AboutPage.load], [/^\/kontakti\/?$/, ContactPage.load],
  [/^\/pravna-informaciya\/?$/, LegalIndex.load], [/^\/pravila-za-sadarzhanie\/?$/, RulesPage.load], [/^\/biskvitki\/?$/, CookiesPage.load], [/^\/dostapnost\/?$/, AccessPage.load],
  [/^\/obshi-usloviya\/?$/, TermsPage.load], [/^\/politika-za-poveritelnost\/?$/, PrivacyPage.load],
  [/^\/pusni/, Publish.load], [/^\/afish/, FlyerPage.load], [/^\/domofon/, Domofon.load], [/^\/lyubimi/, Favorites.load], [/^\/az/, MePage.load], [/^\/domoupravitel/, Admin.load],
]
export async function prepare(path: string) {
  const tip = /^\/saveti\/([^/]+)\/?$/.exec(path)?.[1]
  await Promise.all([...NEED.filter(([re]) => re.test(path)).map(([, f]) => f()), ...(tip && tipBySlug(tip) ? [keep('tip:' + tip, () => tipBody(tip))] : [])])
}

const Root = () => <AppState><Shell><Suspense fallback={<div className="wrap band"><Loading /></div>}><Outlet /></Suspense></Shell></AppState>
const Short = () => { const { code } = useParams(); return <Navigate to={`/obyava/${code}`} replace /> }
/** Старите адреси на градовете водят към новите */
const OldPlace = () => { const { pathname, search } = useLocation(); return <Navigate to={pathname.replace(/^\/naem/, '/kvartiri-bez-posrednik') + search} replace /> }
/** Старата търсачка: /tarsene?grad=ruse&kvartal=charodeyka */
const OldSearch = () => {
  const p = new URLSearchParams(useLocation().search)
  const [city, district] = [p.get('grad') ?? '', p.get('kvartal') ?? '']
  const q = queryFromPath(city, district || undefined) ?? queryFromPath(city)
  return <Navigate to={q ? queryPath(q) : '/tarsi'} replace />
}
/** Страница със свое заглавие, описание и картинка при споделяне */
const P = ({ h, children }: { h: Head; children: ReactNode }) => { useEffect(() => { applyHead(h) }, [h.path]); return <>{children}</> } // eslint-disable-line react-hooks/exhaustive-deps

const routes: RouteObject[] = [{
  element: <Root />,
  children: [
    { path: '/', element: <P h={homeHead()}><Home /></P> },
    { path: '/tarsi', element: <Search /> },
    { path: '/tarsene', element: <OldSearch /> },
    { path: '/kvartiri-bez-posrednik', element: <Places /> },
    // отделни адреси, защото Readdy не познава съкратения запис „:a?“ и връща за него 404
    { path: '/kvartiri-bez-posrednik/:city', element: <Search /> },
    { path: '/kvartiri-bez-posrednik/:city/:a', element: <Search /> },
    { path: '/kvartiri-bez-posrednik/:city/:a/:b', element: <Search /> },
    { path: '/naem/:city', element: <OldPlace /> },
    { path: '/naem/:city/:a', element: <OldPlace /> },
    { path: '/naem/:city/:a/:b', element: <OldPlace /> },
    { path: '/obyava/:slug', element: <ListingPage /> },
    { path: '/o/:code', element: <Short /> },
    { path: '/pusni', element: <P h={staticHead('/pusni')}><Publish /></P> },
    { path: '/pusni/:id', element: <P h={{ ...staticHead('/pusni'), title: 'Промени обявата | Вход Б', index: false }}><Publish /></P> },
    { path: '/domofon', element: <P h={staticHead('/domofon')}><Domofon /></P> },
    { path: '/domofon/:ringId', element: <P h={staticHead('/domofon')}><Domofon /></P> },
    { path: '/lyubimi', element: <P h={staticHead('/lyubimi')}><Favorites /></P> },
    { path: '/az', element: <P h={staticHead('/az')}><MePage /></P> },
    { path: '/afish/:code', element: <P h={{ ...staticHead('/pusni'), title: 'Афиш за блока | Вход Б', index: false }}><FlyerPage /></P> },
    { path: '/domoupravitel', element: <P h={staticHead('/domoupravitel')}><Admin /></P> },
    { path: '/saveti', element: <GuideIndex /> },
    { path: '/saveti/:slug', element: <TipPage /> },
    { path: '/dogovor', element: <P h={staticHead('/dogovor')}><ContractPage /></P> },
    { path: '/dokumenti', element: <DocsIndex /> },
    { path: '/dokumenti/:slug', element: <DocPage /> },
    { path: '/kalkulatori', element: <Navigate to="/dokumenti" replace /> },
    { path: '/kalkulatori/danak-naem', element: <TaxCalc /> },
    { path: '/kalkulatori/naem', element: <RentCalc /> },
    { path: '/naemi', element: <Rents /> },
    { path: '/kak-raboti', element: <HowPage /> },
    { path: '/za-hazyai', element: <OwnersPage /> },
    { path: '/faq', element: <FaqPage /> },
    { path: '/za-nas', element: <AboutPage /> },
    { path: '/kontakti', element: <ContactPage /> },
    { path: '/pravna-informaciya', element: <LegalIndex /> },
    { path: '/pravila-za-sadarzhanie', element: <RulesPage /> },
    { path: '/biskvitki', element: <CookiesPage /> },
    { path: '/dostapnost', element: <AccessPage /> },
    { path: '/obshi-usloviya', element: <TermsPage /> },
    { path: '/politika-za-poveritelnost', element: <PrivacyPage /> },
    { path: '/usloviya', element: <Navigate to="/obshi-usloviya" replace /> },
    { path: '/poveritelnost', element: <Navigate to="/politika-za-poveritelnost" replace /> },
    { path: '/index.html', element: <Navigate to="/" replace /> },
    { path: '*', element: <P h={staticHead('*')}><Missing /></P> },
  ],
}]

export default routes
