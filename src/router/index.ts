import { useEffect } from 'react'
import { useNavigate, useRoutes, type NavigateFunction } from 'react-router'
import routes from './config'

let ready: ((navigate: NavigateFunction) => void) | undefined
/** Readdy чака това обещание, за да знае, че страниците вече могат да се сменят */
export const navigatePromise = new Promise<NavigateFunction>((resolve) => { ready = resolve })

declare global {
  interface Window {
    /** Прегледът в Readdy сменя страниците оттук */
    REACT_APP_NAVIGATE: NavigateFunction
    /** За проверките: навигация по път, когато той живее в паметта */
    __go?: (to: string) => void
  }
}

export function AppRoutes() {
  const element = useRoutes(routes)
  const navigate = useNavigate()
  useEffect(() => {
    window.REACT_APP_NAVIGATE = navigate
    ready?.(navigate)
    if (import.meta.env.DEV) window.__go = (to) => void navigate(to)
  }, [navigate])
  return element
}
