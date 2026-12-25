import { useEffect } from 'react'

/**
 * Signals Playwright prerender when primary page data is ready for SEO snapshot.
 *
 * @param {boolean} ready Whether the page has enough content to snapshot.
 */
export function usePrerenderReady(ready) {
  useEffect(() => {
    if (!ready || typeof document === 'undefined') return undefined
    document.documentElement.setAttribute('data-prerender-ready', 'true')
    return () => {
      document.documentElement.removeAttribute('data-prerender-ready')
    }
  }, [ready])
}