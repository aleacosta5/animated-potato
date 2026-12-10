import { useEffect, useState } from 'react'

export type Route =
  | { name: 'library' }
  | { name: 'history' }
  | { name: 'practice'; setId: string }
  | { name: 'writing' }
  | { name: 'writing-task'; taskId: string }
  | { name: 'not-found' }

function decodeId(encoded: string): string | undefined {
  try {
    return decodeURIComponent(encoded)
  } catch {
    return undefined
  }
}

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/'
  if (path === '/') return { name: 'library' }
  if (path === '/history') return { name: 'history' }
  if (path === '/writing') return { name: 'writing' }
  const practice = /^\/practice\/([^/]+)$/.exec(path)
  if (practice) {
    const setId = decodeId(practice[1])
    return setId === undefined ? { name: 'not-found' } : { name: 'practice', setId }
  }
  const writing = /^\/writing\/([^/]+)$/.exec(path)
  if (writing) {
    const taskId = decodeId(writing[1])
    return taskId === undefined ? { name: 'not-found' } : { name: 'writing-task', taskId }
  }
  return { name: 'not-found' }
}

export const hrefs = {
  library: '#/',
  history: '#/history',
  practice: (setId: string) => `#/practice/${encodeURIComponent(setId)}`,
  writing: '#/writing',
  writingTask: (taskId: string) => `#/writing/${encodeURIComponent(taskId)}`,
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
