import { useEffect, useState } from 'react'

export type Route =
  | { name: 'library' }
  | { name: 'history' }
  | { name: 'history-attempt'; attemptId: string }
  | { name: 'practice'; setId: string }
  | { name: 'writing' }
  | { name: 'writing-task'; taskId: string }
  | { name: 'speaking' }
  | { name: 'speaking-topic'; topicId: string }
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
  const historyAttempt = /^\/history\/([^/]+)$/.exec(path)
  if (historyAttempt) {
    const attemptId = decodeId(historyAttempt[1])
    return attemptId === undefined ? { name: 'not-found' } : { name: 'history-attempt', attemptId }
  }
  if (path === '/writing') return { name: 'writing' }
  if (path === '/speaking') return { name: 'speaking' }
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
  const speaking = /^\/speaking\/([^/]+)$/.exec(path)
  if (speaking) {
    const topicId = decodeId(speaking[1])
    return topicId === undefined ? { name: 'not-found' } : { name: 'speaking-topic', topicId }
  }
  return { name: 'not-found' }
}

export const hrefs = {
  library: '#/',
  history: '#/history',
  historyAttempt: (attemptId: string) => `#/history/${encodeURIComponent(attemptId)}`,
  practice: (setId: string) => `#/practice/${encodeURIComponent(setId)}`,
  writing: '#/writing',
  writingTask: (taskId: string) => `#/writing/${encodeURIComponent(taskId)}`,
  speaking: '#/speaking',
  speakingTopic: (topicId: string) => `#/speaking/${encodeURIComponent(topicId)}`,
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
