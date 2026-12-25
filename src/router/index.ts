import { useEffect } from 'react'
import { useNavigate, useRoutes, type NavigateFunction } from 'react-router'
import routes from './config'

let navigateResolver: ((navigate: NavigateFunction) => void) | undefined

declare global {
  interface Window {
    REACT_APP_NAVIGATE: NavigateFunction
    /** Само за проверките в DEVELOPER */
    __go?: (to: string) => void
  }
}

export const navigatePromise = new Promise<NavigateFunction>((resolve) => {
  navigateResolver = resolve
})

export function AppRoutes() {
  const element = useRoutes(routes)
  const navigate = useNavigate()
  useEffect(() => {
    window.REACT_APP_NAVIGATE = navigate
    navigateResolver?.(navigate)
    if (import.meta.env.DEV) window.__go = (to: string) => void navigate(to)
  }, [navigate])
  return element
}