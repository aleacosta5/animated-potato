import { useEffect, useState } from 'react'

export type Route =
  | { name: 'library' }
  | { name: 'history' }
  | { name: 'practice'; setId: string }
  | { name: 'not-found' }

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/'
  if (path === '/') return { name: 'library' }
  if (path === '/history') return { name: 'history' }
  const practice = /^\/practice\/([^/]+)$/.exec(path)
  if (practice) {
    try {
      return { name: 'practice', setId: decodeURIComponent(practice[1]) }
    } catch {
      return { name: 'not-found' }
    }
  }
  return { name: 'not-found' }
}

export const hrefs = {
  library: '#/',
  history: '#/history',
  practice: (setId: string) => `#/practice/${encodeURIComponent(setId)}`,
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash))
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
